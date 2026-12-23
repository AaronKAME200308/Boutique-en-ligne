from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..schemas import Montant, Nom, Strict
from ..securite import permission

router = APIRouter(tags=["gestion"])


class Fournisseur(Strict):
    nom: Nom
    telephone: str | None = Field(None, max_length=30)
    email: str | None = Field(None, max_length=200)
    adresse: str | None = Field(None, max_length=500)


class LigneAchat(Strict):
    stock_id: int
    quantite: int = Field(gt=0, le=100_000)
    cout_unitaire: Montant


class Achat(Strict):
    fournisseur_id: int
    lignes: list[LigneAchat] = Field(min_length=1, max_length=200)


class Reception(Strict):
    quantite: int = Field(gt=0, le=100_000)


class Facture(Strict):
    numero: Nom
    total: Montant
    echeance: date | None = None


class Versement(Strict):
    montant_paye: Montant = Field(gt=0)


class Depense(Strict):
    categorie: Nom
    montant_depense: Montant
    date_depense: date
    description: str | None = Field(None, max_length=1000)


def inserer(c, table, champs):
    # table et colonnes viennent uniquement du code et des modèles, jamais du client
    cols = ", ".join(champs)
    vals = ", ".join(f":{k}" for k in champs)
    return un(c, f"insert into {table} ({cols}) values ({vals}) returning *", **champs)


def creer(table, champs, uid):
    with engine.begin() as c:
        r = inserer(c, table, champs)
        auditer(c, uid, f"{table}.creer", r["id"])
    return r


@router.get("/fournisseurs")
def fournisseurs(uid=Depends(permission("achats", "consulter"))):
    return lire("select * from fournisseur order by nom")


@router.post("/fournisseurs", status_code=201)
def creer_fournisseur(x: Fournisseur, uid=Depends(permission("achats", "creer"))):
    return creer("fournisseur", x.model_dump(), uid)


@router.get("/achats")
def achats(uid=Depends(permission("achats", "consulter"))):
    return lire("""select a.*, f.nom as fournisseur, (select json_agg(l) from ligne_commande_achat l
        where l.commande_achat_id = a.id) as lignes from commande_achat a
        join fournisseur f on f.id = a.fournisseur_id order by a.id desc limit 100""")


@router.post("/achats", status_code=201)
def commander(x: Achat, uid=Depends(permission("achats", "creer"))):
    with engine.begin() as c:
        a = inserer(c, "commande_achat", {"fournisseur_id": x.fournisseur_id, "statut": "envoyee"})
        for ligne in x.lignes:
            inserer(c, "ligne_commande_achat", {"commande_achat_id": a["id"], **ligne.model_dump()})
        auditer(c, uid, "achat.creer", a["id"])
    return a


@router.post("/achats/lignes/{id}/reception", status_code=201)
def recevoir(id: int, x: Reception, uid=Depends(permission("stock", "modifier"))):
    with engine.begin() as c:
        ligne = un(c, "select * from ligne_commande_achat where id = :i for update", i=id)
        recu = un(c, """select coalesce(sum(quantite), 0) as n from reception_achat
            where ligne_achat_id = :i""", i=id)["n"]
        if recu + x.quantite > ligne["quantite"]:
            raise HTTPException(409, "Quantité supérieure à la commande")
        r = inserer(c, "reception_achat", {"ligne_achat_id": id, "quantite": x.quantite})
        p = {"s": ligne["stock_id"], "q": x.quantite, "r": f"achat:{ligne['commande_achat_id']}",
             "u": uid, "a": ligne["commande_achat_id"]}
        c.execute(text("update stock set quantite_physique = quantite_physique + :q where id = :s"), p)
        c.execute(text("""insert into mouvement_stock (stock_id, type, quantite, reference, acteur_id)
            values (:s, 'entree', :q, :r, :u)"""), p)
        c.execute(text("""update commande_achat set statut = case when exists (
            select 1 from ligne_commande_achat l where l.commande_achat_id = :a and l.quantite >
              (select coalesce(sum(quantite), 0) from reception_achat where ligne_achat_id = l.id))
            then 'partielle' else 'recue' end where id = :a"""), p)
        auditer(c, uid, "achat.reception", id, x.model_dump())
    return r


@router.post("/achats/{id}/factures", status_code=201)
def facturer(id: int, x: Facture, uid=Depends(permission("finance", "creer"))):
    return creer("facture_fournisseur", {"commande_achat_id": id, **x.model_dump()}, uid)


@router.get("/factures-fournisseurs")
def factures(uid=Depends(permission("finance", "consulter"))):
    return lire("""select f.*, f.total - coalesce((select sum(montant_paye) from paiement_fournisseur p
        where p.facture_id = f.id), 0) as solde from facture_fournisseur f
        order by f.echeance nulls last limit 200""")


@router.post("/factures-fournisseurs/{id}/paiements", status_code=201)
def payer(id: int, x: Versement, uid=Depends(permission("finance", "valider"))):
    with engine.begin() as c:
        total = un(c, "select total from facture_fournisseur where id = :i for update", i=id)["total"]
        deja = un(c, """select coalesce(sum(montant_paye), 0) as n from paiement_fournisseur
            where facture_id = :i""", i=id)["n"]
        if deja + x.montant_paye > total:
            raise HTTPException(409, "Montant supérieur au solde")
        r = inserer(c, "paiement_fournisseur", {"facture_id": id, **x.model_dump()})
        auditer(c, uid, "fournisseur.payer", r["id"], x.model_dump())
    return r


@router.get("/depenses")
def depenses(uid=Depends(permission("finance", "consulter"))):
    return lire("select * from depense order by date_depense desc, id desc limit 200")


@router.post("/depenses", status_code=201)
def ajouter_depense(x: Depense, uid=Depends(permission("finance", "creer"))):
    return creer("depense", x.model_dump(), uid)


@router.get("/finances")
def finances(debut: date, fin: date, uid=Depends(permission("finance", "consulter"))):
    """Indicateurs de gestion (pas une comptabilité certifiée). Dates en heure du Cameroun."""
    if fin < debut:
        raise HTTPException(422, "Période invalide")
    r = lire("""
        with ventes as (
            select * from commande where statut <> 'annulee'
              and statut_paiement in ('paye', 'rembourse_partiel', 'rembourse')
              and (cree_le at time zone 'Africa/Douala')::date between :d and :f)
        select
          (select coalesce(sum(sous_total), 0) from ventes) as ventes_brutes,
          (select coalesce(sum(remise), 0) from ventes) as reductions,
          (select coalesce(sum(l.cout_unitaire * l.quantite), 0) from ligne_commande l
             join ventes v on v.id = l.commande_id) as cout_marchandises,
          (select coalesce(sum(montant_depense), 0) from depense
             where date_depense between :d and :f) as depenses,
          (select coalesce(sum(montant_paye), 0) from paiement where statut = 'confirme'
             and (verifie_le at time zone 'Africa/Douala')::date between :d and :f) as encaissements,
          (select coalesce(sum(r.montant_rembourse), 0) from remboursement r
             join paiement p on p.id = r.paiement_id join commande c on c.id = p.commande_id
             where c.statut <> 'annulee'
               and (r.cree_le at time zone 'Africa/Douala')::date between :d and :f) as remboursements,
          (select coalesce(sum(total), 0) from facture_fournisseur)
            - (select coalesce(sum(montant_paye), 0) from paiement_fournisseur) as dettes_fournisseurs
        """, d=debut, f=fin)[0]
    r = {k: int(v) for k, v in r.items()}
    r["ventes_nettes"] = r["ventes_brutes"] - r["reductions"]
    r["marge_brute"] = r["ventes_nettes"] - r["cout_marchandises"]
    r["resultat_gestion"] = r["marge_brute"] - r["depenses"] - r["remboursements"]
    return r
