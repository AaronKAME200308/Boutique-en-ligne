from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..schemas import Montant, Strict
from ..securite import permission
from .commandes import historiser, solder_reservations

router = APIRouter(tags=["sav"])


class Decision(Strict):
    statut: Literal["info_demandee", "acceptee", "refusee", "cloturee"]
    commentaire: str | None = Field(None, max_length=2000)


class Inspection(Strict):
    resultat: Literal["remis_en_stock", "rebut"]


class Remboursement(Strict):
    paiement_id: int
    montant_rembourse: Montant = Field(gt=0)
    cle_idempotence: UUID


class Moderation(Strict):
    statut: Literal["publie", "masque"]


@router.get("/sav")
def lister(uid=Depends(permission("sav", "consulter"))):
    return lire("select * from demande_sav order by id desc limit 100")


@router.get("/sav/{id}")
def detail(id: int, uid=Depends(permission("sav", "consulter"))):
    with engine.connect() as c:
        d = un(c, "select * from demande_sav where id = :i", i=id)
    return d | {
        "lignes": lire("""select l.id, l.quantite, l.inspection, lc.designation, lc.prix_unitaire
            from ligne_demande_sav l join ligne_commande lc on lc.id = l.ligne_commande_id
            where l.demande_id = :i""", i=id),
        "paiements": lire("""select id, methode, montant_paye from paiement
            where commande_id = :c and statut = 'confirme'""", c=d["commande_id"]),
        "historique": lire("select * from historique_sav where demande_id = :i order by id", i=id),
    }


@router.post("/sav/{id}/decision", status_code=204)
def decider(id: int, x: Decision, uid=Depends(permission("sav", "valider"))):
    permis = {"ouverte": {"info_demandee", "acceptee", "refusee"},
              "info_demandee": {"acceptee", "refusee"},
              "acceptee": {"cloturee"}, "refusee": {"cloturee"}}
    with engine.begin() as c:
        cid = un(c, "select commande_id from demande_sav where id = :i", i=id)["commande_id"]
        cmd = un(c, "select * from commande where id = :i for update", i=cid)
        d = un(c, "select * from demande_sav where id = :i for update", i=id)
        if x.statut not in permis.get(d["statut"], set()):
            raise HTTPException(409, "Transition interdite")
        c.execute(text("update demande_sav set statut = :s where id = :i"), {"s": x.statut, "i": id})
        if x.statut == "acceptee" and d["type"] == "annulation" and cmd["statut"] != "annulee":
            solder_reservations(c, cid, uid, sortie=False)
            c.execute(text("update commande set statut = 'annulee' where id = :i"), {"i": cid})
            historiser(c, cid, "commande", cmd["statut"], "annulee", uid)
        c.execute(text("""insert into historique_sav (demande_id, decision, commentaire, acteur_id)
            values (:i, :s, :m, :u)"""), {"i": id, "s": x.statut, "m": x.commentaire, "u": uid})
        auditer(c, uid, "sav.decision", id, x.model_dump())


@router.post("/sav/lignes/{id}/inspection", status_code=204)
def inspecter(id: int, x: Inspection, uid=Depends(permission("stock", "modifier"))):
    with engine.begin() as c:
        l = un(c, """select l.quantite, l.inspection, d.statut, d.type, lc.article_id, lc.variante_id,
            lc.commande_id from ligne_demande_sav l
            join demande_sav d on d.id = l.demande_id
            join ligne_commande lc on lc.id = l.ligne_commande_id
            where l.id = :i for update of l""", i=id)
        sorti = c.execute(text("""select 1 from reservation_stock r
            join ligne_commande lc on lc.id = r.ligne_commande_id
            join ligne_demande_sav l on l.ligne_commande_id = lc.id
            where l.id = :i and r.statut = 'consommee'"""), {"i": id}).first()
        if l["inspection"] or l["statut"] != "acceptee" or l["type"] == "remboursement" or not sorti:
            raise HTTPException(409, "Inspection impossible")
        c.execute(text("update ligne_demande_sav set inspection = :r where id = :i"),
                  {"r": x.resultat, "i": id})
        if x.resultat == "remis_en_stock":
            s = un(c, """update stock set quantite_physique = quantite_physique + :q
                where article_id = :a and variante_id is not distinct from :v returning id""",
                   q=l["quantite"], a=l["article_id"], v=l["variante_id"])
            c.execute(text("""insert into mouvement_stock (stock_id, type, quantite, reference, acteur_id)
                values (:s, 'retour', :q, :r, :u)"""),
                {"s": s["id"], "q": l["quantite"], "r": f"commande:{l['commande_id']}", "u": uid})
        auditer(c, uid, "sav.inspection", id, x.model_dump())


@router.post("/sav/{id}/remboursements", status_code=201)
def rembourser(id: int, x: Remboursement, uid=Depends(permission("paiements", "valider"))):
    """Enregistre un remboursement. Le transfert Mobile Money reste à faire manuellement."""
    with engine.begin() as c:
        d = un(c, "select * from demande_sav where id = :i", i=id)
        cmd = un(c, "select * from commande where id = :i for update", i=d["commande_id"])
        p = un(c, """select * from paiement where id = :p and commande_id = :c
            and statut = 'confirme' for update""", p=x.paiement_id, c=cmd["id"])
        if d["statut"] != "acceptee":
            raise HTTPException(409, "La demande doit être acceptée")
        deja = un(c, """select coalesce(sum(montant_rembourse), 0) as t from remboursement
            where paiement_id = :p""", p=p["id"])["t"]
        if deja + x.montant_rembourse > p["montant_paye"]:
            raise HTTPException(409, "Montant supérieur à l'encaissement")
        r = un(c, """insert into remboursement (paiement_id, demande_id, montant_rembourse, cle_idempotence)
            values (:paiement_id, :d, :montant_rembourse, :cle_idempotence) returning *""",
               d=id, **x.model_dump())
        reste = un(c, """select
            (select coalesce(sum(montant_paye), 0) from paiement
              where commande_id = :c and statut = 'confirme')
          - (select coalesce(sum(r.montant_rembourse), 0) from remboursement r
              join paiement p on p.id = r.paiement_id where p.commande_id = :c) as n""", c=cmd["id"])["n"]
        etat = "rembourse" if reste <= 0 else "rembourse_partiel"
        c.execute(text("update commande set statut_paiement = :s where id = :i"),
                  {"s": etat, "i": cmd["id"]})
        historiser(c, cmd["id"], "paiement", cmd["statut_paiement"], etat, uid)
        auditer(c, uid, "remboursement.creer", r["id"], x.model_dump())
    return r


@router.get("/avis")
def avis_en_attente(uid=Depends(permission("contenu", "consulter"))):
    return lire("select * from avis where statut = 'en_attente' order by id limit 100")


@router.patch("/avis/{id}", status_code=204)
def moderer(id: int, x: Moderation, uid=Depends(permission("contenu", "valider"))):
    with engine.begin() as c:
        un(c, "update avis set statut = :s where id = :i returning id", s=x.statut, i=id)
        auditer(c, uid, "avis.moderer", id, x.model_dump())
