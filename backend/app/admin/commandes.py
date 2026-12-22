from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from ..db import auditer, engine, lire, un
from ..schemas import Decision, Statut
from ..securite import permission

router = APIRouter(tags=["commandes et paiements"])
TRANSITIONS = {"en_attente": {"annulee"}, "confirmee": {"en_preparation", "annulee"},
               "en_preparation": {"terminee", "annulee"}}


def solder_reservations(c, commande_id, uid, sortie: bool):
    """Consomme (sortie) ou libère les réservations actives, une seule fois."""
    lignes = c.execute(text("""select r.id, r.stock_id, r.quantite from reservation_stock r
        join ligne_commande l on l.id = r.ligne_commande_id
        where l.commande_id = :c and r.statut = 'active'
        order by r.stock_id for update of r"""), {"c": commande_id}).mappings().all()
    for r in lignes:
        p = {"s": r["stock_id"], "q": r["quantite"], "i": r["id"], "u": uid,
             "c": f"commande:{commande_id}", "e": "consommee" if sortie else "liberee",
             "t": "sortie" if sortie else "liberation", "p": r["quantite"] if sortie else 0}
        c.execute(text("""update stock set quantite_reservee = quantite_reservee - :q,
            quantite_physique = quantite_physique - :p where id = :s"""), p)
        c.execute(text("update reservation_stock set statut = :e where id = :i"), p)
        c.execute(text("""insert into mouvement_stock (stock_id, type, quantite, reference, acteur_id)
            values (:s, :t, :q, :c, :u)"""), p)


def historiser(c, commande_id, genre, ancien, nouveau, uid):
    c.execute(text("""insert into historique_commande (commande_id, type_statut, ancien, nouveau, acteur_id)
        values (:c, :g, :a, :n, :u)"""),
        {"c": commande_id, "g": genre, "a": ancien, "n": nouveau, "u": uid})


@router.get("/commandes")
def lister(page: int = Query(1, ge=1, le=10_000), uid=Depends(permission("commandes", "consulter"))):
    return lire("select * from commande order by cree_le desc limit 20 offset :o", o=(page - 1) * 20)


@router.patch("/commandes/{id}/statut")
def changer_statut(id: int, x: Statut, uid=Depends(permission("commandes", "modifier"))):
    with engine.begin() as c:
        cmd = un(c, "select * from commande where id = :i for update", i=id)
        if x.statut not in TRANSITIONS.get(cmd["statut"], set()):
            raise HTTPException(409, "Transition interdite")
        if x.statut == "annulee":
            paye = c.execute(text("""select 1 from paiement where commande_id = :i
                and statut = 'confirme' limit 1"""), {"i": id}).first()
            if paye:
                raise HTTPException(409, "Commande encaissée : traiter le remboursement d'abord")
            solder_reservations(c, id, uid, sortie=False)
        if x.statut == "terminee":
            if cmd["statut_paiement"] != "paye":
                raise HTTPException(409, "Commande non payée")
            solder_reservations(c, id, uid, sortie=True)
        r = un(c, "update commande set statut = :s where id = :i returning *", s=x.statut, i=id)
        historiser(c, id, "commande", cmd["statut"], x.statut, uid)
        auditer(c, uid, "commande.statut", id, x.model_dump())
    return r


@router.get("/paiements/a-verifier")
def a_verifier(uid=Depends(permission("paiements", "consulter"))):
    return lire("select * from paiement where statut = 'en_attente' order by cree_le limit 100")


@router.post("/paiements/{id}/decision")
def decider(id: int, x: Decision, uid=Depends(permission("paiements", "valider"))):
    with engine.begin() as c:
        cid = un(c, "select commande_id from paiement where id = :i", i=id)["commande_id"]
        cmd = un(c, "select * from commande where id = :i for update", i=cid)
        p = un(c, "select * from paiement where id = :i for update", i=id)
        if p["statut"] != "en_attente":
            raise HTTPException(409, "Paiement déjà traité")
        if x.decision == "confirme" and cmd["statut"] in ("annulee", "expiree"):
            raise HTTPException(409, "Commande annulée ou expirée")
        un(c, """update paiement set statut = :s, verifie_par = :u, verifie_le = now()
            where id = :i returning id""", s=x.decision, u=uid, i=id)
        total = un(c, """select coalesce(sum(montant_paye), 0) as t from paiement
            where commande_id = :i and statut = 'confirme'""", i=cid)["t"]
        if x.decision == "confirme" and total >= cmd["total"] and cmd["statut_paiement"] != "paye":
            un(c, """update commande set statut_paiement = 'paye',
                statut = case when statut = 'en_attente' then 'confirmee' else statut end
                where id = :i returning id""", i=cid)
            solder_reservations(c, cid, uid, sortie=True)
            historiser(c, cid, "paiement", cmd["statut_paiement"], "paye", uid)
        auditer(c, uid, "paiement.decision", id, x.model_dump())
    return {"paiement": id, "statut": x.decision}
