import json
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import text
from ..admin.commandes import historiser, solder_reservations
from ..db import engine, lire, un
from ..schemas import Strict, Nom
from .commun import client_actif

router = APIRouter(prefix="/moi", tags=["commandes client"])


class NouvelleCommande(Strict):
    mode_reception: Literal["livraison", "retrait"]
    adresse_id: int | None = None
    zone_id: int | None = None
    cle_idempotence: UUID


class Paiement(Strict):
    methode: Literal["mtn_momo", "orange_money"]
    montant_paye: int = Field(ge=1, le=1_000_000_000)
    numero_payeur: str = Field(pattern=r"^\+?[0-9 ]{8,20}$")
    reference: str = Field(min_length=4, max_length=100)
    cle_idempotence: UUID


class LigneSAV(Strict):
    ligne_commande_id: int
    quantite: int = Field(ge=1, le=100)


class SAV(Strict):
    type: Literal["annulation", "retour", "echange", "remboursement"]
    motif: Nom
    lignes: list[LigneSAV] = Field(min_length=1, max_length=50)


class Avis(Strict):
    ligne_commande_id: int
    note: int = Field(ge=1, le=5)
    commentaire: str | None = Field(None, max_length=2000)


def ma_commande(c, id, uid):
    # Filtre sur le propriétaire : empêche de consulter la commande d'autrui
    return un(c, "select * from commande where id = :i and client_id = :u for update", i=id, u=uid)


@router.get("/commandes")
def mes_commandes(uid=Depends(client_actif)):
    return lire("""select id, statut, statut_paiement, total, cree_le from commande
        where client_id = :u order by cree_le desc limit 50""", u=uid)


@router.get("/commandes/{id}")
def detail(id: int, uid=Depends(client_actif)):
    with engine.begin() as c:
        cmd = ma_commande(c, id, uid)
        cmd["lignes"] = [dict(r) for r in c.execute(text("""select id, designation, quantite,
            prix_unitaire from ligne_commande where commande_id = :i"""), {"i": id}).mappings()]
    return cmd


@router.post("/commandes", status_code=201)
def commander(x: NouvelleCommande, uid=Depends(client_actif)):
    with engine.begin() as c:
        deja = c.execute(text("""select * from commande where client_id = :u
            and cle_idempotence = :k"""), {"u": uid, "k": x.cle_idempotence}).mappings().first()
        if deja:
            return dict(deja)
        panier = un(c, "select id from panier where utilisateur_id = :u for update", u=uid)["id"]
        lignes = c.execute(text("""select l.article_id, l.variante_id, l.quantite, a.nom,
            coalesce(v.prix_vente, a.prix_vente) as prix, coalesce(v.prix_achat, a.prix_achat) as cout,
            a.statut, coalesce(v.disponible, true) as dispo from ligne_panier l
            join article a on a.id = l.article_id
            left join variante_article v on v.id = l.variante_id
            where l.panier_id = :p order by l.article_id, l.variante_id"""), {"p": panier}).mappings().all()
        if not lignes:
            raise HTTPException(409, "Panier vide")
        if any(l["statut"] != "publie" or not l["dispo"] for l in lignes):
            raise HTTPException(409, "Un article n'est plus disponible")
        sous_total = sum(l["prix"] * l["quantite"] for l in lignes)
        frais, adresse = 0, None
        if x.mode_reception == "livraison":
            if not x.adresse_id or not x.zone_id:
                raise HTTPException(422, "Adresse et zone obligatoires")
            adresse = un(c, """select libelle, destinataire, telephone, region, ville, quartier,
                complement from adresse where id = :i and utilisateur_id = :u""", i=x.adresse_id, u=uid)
            t = un(c, """select t.* from tarif_livraison t join zone_livraison z on z.id = t.zone_id
                where z.id = :z and z.active limit 1""", z=x.zone_id)
            seuil = t["gratuit_a_partir_de"]
            frais = 0 if seuil is not None and sous_total >= seuil else t["montant_frais"]
        cmd = un(c, """insert into commande (client_id, mode_reception, adresse_instantane,
            sous_total, frais_livraison, total, cle_idempotence)
            values (:u, :m, cast(:a as jsonb), :s, :f, :t, :k) returning *""",
            u=uid, m=x.mode_reception, a=json.dumps(adresse) if adresse else None,
            s=sous_total, f=frais, t=sous_total + frais, k=x.cle_idempotence)
        for l in lignes:
            stock = c.execute(text("""update stock set quantite_reservee = quantite_reservee + :q
                where article_id = :a and variante_id is not distinct from :v
                  and quantite_physique - quantite_reservee >= :q returning id"""),
                {"q": l["quantite"], "a": l["article_id"], "v": l["variante_id"]}).first()
            if not stock:
                raise HTTPException(409, f"Stock insuffisant : {l['nom']}")
            lc = un(c, """insert into ligne_commande (commande_id, article_id, variante_id, designation,
                quantite, prix_unitaire, cout_unitaire) values (:c, :a, :v, :d, :q, :p, :k)
                returning id""", c=cmd["id"], a=l["article_id"], v=l["variante_id"], d=l["nom"],
                q=l["quantite"], p=l["prix"], k=l["cout"])["id"]
            p = {"s": stock[0], "l": lc, "q": l["quantite"], "r": f"commande:{cmd['id']}", "u": uid}
            c.execute(text("""insert into reservation_stock (stock_id, ligne_commande_id, quantite, expire_le)
                values (:s, :l, :q, now() + interval '24 hours')"""), p)
            c.execute(text("""insert into mouvement_stock (stock_id, type, quantite, reference, acteur_id)
                values (:s, 'reservation', :q, :r, :u)"""), p)
        if x.mode_reception == "livraison":
            c.execute(text("insert into livraison (commande_id, zone_id) values (:c, :z)"),
                      {"c": cmd["id"], "z": x.zone_id})
        c.execute(text("delete from ligne_panier where panier_id = :p"), {"p": panier})
        historiser(c, cmd["id"], "commande", None, "en_attente", uid)
    return cmd


@router.post("/commandes/{id}/annuler", status_code=204)
def annuler(id: int, uid=Depends(client_actif)):
    with engine.begin() as c:
        cmd = ma_commande(c, id, uid)
        paiement = c.execute(text("""select 1 from paiement where commande_id = :i
            and statut <> 'rejete' limit 1"""), {"i": id}).first()
        if cmd["statut"] != "en_attente" or paiement:
            raise HTTPException(409, "Annulation impossible, faites une demande SAV")
        solder_reservations(c, id, uid, sortie=False)
        c.execute(text("update commande set statut = 'annulee' where id = :i"), {"i": id})
        historiser(c, id, "commande", "en_attente", "annulee", uid)


@router.post("/commandes/{id}/paiements", status_code=201)
def declarer_paiement(id: int, x: Paiement, uid=Depends(client_actif)):
    with engine.begin() as c:
        cmd = ma_commande(c, id, uid)
        if cmd["statut"] != "en_attente" or cmd["statut_paiement"] == "paye":
            raise HTTPException(409, "Paiement non attendu")
        r = un(c, """insert into paiement (commande_id, methode, montant_paye, numero_payeur,
            reference, cle_idempotence) values (:i, :methode, :montant_paye, :numero_payeur,
            :reference, :cle_idempotence) returning id, statut""", i=id, **x.model_dump())
        c.execute(text("update commande set statut_paiement = 'a_verifier' where id = :i"), {"i": id})
    return r


@router.post("/commandes/{id}/reception", status_code=204)
def confirmer_reception(id: int, uid=Depends(client_actif)):
    with engine.begin() as c:
        cmd = ma_commande(c, id, uid)
        remise = c.execute(text("""select 1 from confirmation_reception where commande_id = :i
            and role_auteur = 'livreur'"""), {"i": id}).first()
        if not remise and cmd["statut"] != "terminee":
            raise HTTPException(409, "Commande pas encore remise")
        c.execute(text("""insert into confirmation_reception (commande_id, auteur_id, role_auteur)
            values (:i, :u, 'client') on conflict do nothing"""), {"i": id, "u": uid})


@router.post("/commandes/{id}/sav", status_code=201)
def demander_sav(id: int, x: SAV, uid=Depends(client_actif)):
    with engine.begin() as c:
        ma_commande(c, id, uid)
        d = un(c, """insert into demande_sav (commande_id, type, motif)
            values (:i, :t, :m) returning id, statut""", i=id, t=x.type, m=x.motif)
        for l in x.lignes:
            reste = un(c, """select lc.quantite - coalesce((select sum(ld.quantite)
                from ligne_demande_sav ld join demande_sav ds on ds.id = ld.demande_id
                where ld.ligne_commande_id = lc.id and ds.statut <> 'refusee'), 0) as n
                from ligne_commande lc where lc.id = :l and lc.commande_id = :i""",
                l=l.ligne_commande_id, i=id)["n"]
            if l.quantite > reste:
                raise HTTPException(409, "Quantité excessive")
            c.execute(text("""insert into ligne_demande_sav (demande_id, ligne_commande_id, quantite)
                values (:d, :l, :q)"""), {"d": d["id"], "l": l.ligne_commande_id, "q": l.quantite})
    return d


@router.post("/avis", status_code=201)
def publier_avis(x: Avis, uid=Depends(client_actif)):
    with engine.begin() as c:
        article = un(c, """select l.article_id from ligne_commande l
            join commande c on c.id = l.commande_id
            where l.id = :l and c.client_id = :u and c.statut = 'terminee'""",
            l=x.ligne_commande_id, u=uid)["article_id"]
        return un(c, """insert into avis (client_id, article_id, ligne_commande_id, note, commentaire)
            values (:u, :a, :ligne_commande_id, :note, :commentaire) returning id, statut""",
            u=uid, a=article, **x.model_dump())
