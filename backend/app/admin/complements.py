import json
from datetime import date
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..schemas import Montant, Nom, Strict
from ..securite import permission
from .utilisateurs import interdit_si_non_super

router = APIRouter(tags=["compléments"])


class Taxe(Strict):
    nom: Nom
    taux: float = Field(ge=0, le=100)
    debut: date
    fin: date | None = None
    article_id: int | None = None
    categorie_id: int | None = None  # aucun des deux = toute la boutique


class Page(Strict):
    titre: Nom
    contenu: str = Field(max_length=50_000)  # texte brut : ne pas l'injecter en HTML
    publiee: bool = False


class Banniere(Strict):
    chemin_image: Nom
    lien: str | None = Field(None, pattern=r"^(https://|/)", max_length=500)
    active: bool = True
    ordre: int = 0


class Parametre(Strict):
    valeur: Any
    public: bool = False


class Programme(Strict):
    fcfa_par_point: int = Field(gt=0)
    valeur_point: Montant
    validite_jours: int | None = Field(None, gt=0)
    actif: bool


class Role(Strict):
    nom: str = Field(pattern=r"^[a-z_]{3,40}$")


class Droit(Strict):
    module: Literal["catalogue", "stock", "commandes", "paiements", "utilisateurs", "livraison",
                    "sav", "contenu", "promotions", "achats", "finance", "documents", "parametres"]
    action: Literal["consulter", "creer", "modifier", "valider", "annuler", "exporter", "administrer"]


class Message(Strict):
    utilisateur_id: UUID
    titre: Nom
    message: str = Field(min_length=1, max_length=2000)


def executer(uid, operation, reference, sql, **p):
    with engine.begin() as c:
        r = un(c, sql, **p)
        auditer(c, uid, operation, reference)
    return r


# ---------- Taxes (ajoutées au prix : prix saisis hors taxes) ----------
@router.post("/taxes", status_code=201)
def creer_taxe(x: Taxe, uid=Depends(permission("parametres", "creer"))):
    with engine.begin() as c:
        t = un(c, "insert into taxe (nom, taux, debut, fin) values (:nom, :taux, :debut, :fin) returning *",
               **x.model_dump(include={"nom", "taux", "debut", "fin"}))
        c.execute(text("insert into regle_taxe (taxe_id, article_id, categorie_id) values (:t, :a, :c)"),
                  {"t": t["id"], "a": x.article_id, "c": x.categorie_id})
        auditer(c, uid, "taxe.creer", t["id"])
    return t


def appliquer_taxes(c, commande):
    """À appeler après les promotions, dans la transaction de la commande."""
    c.execute(text("""update ligne_commande l set taxe = round((l.prix_unitaire * l.quantite - l.remise)
        * coalesce((select sum(t.taux) from taxe t
            where current_date >= t.debut and (t.fin is null or current_date <= t.fin)
              and exists (select 1 from regle_taxe r where r.taxe_id = t.id and not r.exoneration
                and (r.article_id is null or r.article_id = l.article_id)
                and (r.categorie_id is null or exists (select 1 from article_categorie ac
                     where ac.article_id = l.article_id and ac.categorie_id = r.categorie_id)))), 0) / 100)
        where l.commande_id = :c"""), {"c": commande["id"]})
    return un(c, """update commande set taxes = (select sum(taxe) from ligne_commande where commande_id = :c),
        total = sous_total - remise + frais_livraison
            + (select sum(taxe) from ligne_commande where commande_id = :c)
        where id = :c returning *""", c=commande["id"])


# ---------- Documents et fidélité ----------
@router.post("/commandes/{id}/facture", status_code=201)
def facturer(id: int, uid=Depends(permission("documents", "creer"))):
    with engine.begin() as c:
        cmd = un(c, "select * from commande where id = :i and statut_paiement = 'paye' for update", i=id)
        deja = c.execute(text("select * from facture where commande_id = :i"), {"i": id}).mappings().first()
        if deja:
            return dict(deja)
        lignes = c.execute(text("""select designation, quantite, prix_unitaire, remise, taxe
            from ligne_commande where commande_id = :i"""), {"i": id}).mappings().all()
        copie = {"commande": cmd, "lignes": [dict(l) for l in lignes]}
        f = un(c, "insert into facture (commande_id, instantane) values (:i, cast(:j as jsonb)) returning *",
               i=id, j=json.dumps(copie, default=str))
        # Points de fidélité : attribués une seule fois, à la facturation
        c.execute(text("""insert into mouvement_point (client_id, commande_id, points, type, expire_le)
            select :u, :i, :m / fcfa_par_point, 'gain', current_date + validite_jours
            from programme_fidelite where actif and :m >= fcfa_par_point order by id desc limit 1"""),
            {"u": cmd["client_id"], "i": id, "m": cmd["total"]})
        auditer(c, uid, "facture.creer", f["id"])
    return f


@router.post("/paiements/{id}/recu", status_code=201)
def recu(id: int, uid=Depends(permission("documents", "creer"))):
    return executer(uid, "recu.creer", id, """insert into recu_paiement (paiement_id)
        select id from paiement where id = :i and statut = 'confirme' returning *""", i=id)


@router.post("/factures/{id}/avoirs/{montant}", status_code=201)
def avoir(id: int, montant: int, uid=Depends(permission("documents", "valider"))):
    with engine.begin() as c:
        f = un(c, "select instantane from facture where id = :i for update", i=id)
        deja = un(c, "select coalesce(sum(montant_avoir), 0) as n from avoir where facture_id = :i", i=id)["n"]
        if montant <= 0 or deja + montant > f["instantane"]["commande"]["total"]:
            raise HTTPException(409, "Montant d'avoir invalide")
        r = un(c, "insert into avoir (facture_id, montant_avoir) values (:i, :m) returning *", i=id, m=montant)
        auditer(c, uid, "avoir.creer", r["id"])
    return r


@router.put("/fidelite")
def programme(x: Programme, uid=Depends(permission("parametres", "modifier"))):
    with engine.begin() as c:
        c.execute(text("update programme_fidelite set actif = false"))
        r = un(c, """insert into programme_fidelite (fcfa_par_point, valeur_point, validite_jours, actif)
            values (:fcfa_par_point, :valeur_point, :validite_jours, :actif) returning *""", **x.model_dump())
        auditer(c, uid, "fidelite.definir", r["id"])
    return r


# ---------- Contenu et paramètres ----------
@router.put("/pages/{slug}")
def page(slug: str, x: Page, uid=Depends(permission("contenu", "modifier"))):
    return executer(uid, "page.enregistrer", slug, """insert into page_contenu (slug, titre, contenu, publiee)
        values (:slug, :titre, :contenu, :publiee) on conflict (slug) do update set titre = excluded.titre,
        contenu = excluded.contenu, publiee = excluded.publiee returning *""", slug=slug, **x.model_dump())


@router.post("/bannieres", status_code=201)
def banniere(x: Banniere, uid=Depends(permission("contenu", "creer"))):
    return executer(uid, "banniere.creer", x.chemin_image, """insert into banniere
        (chemin_image, lien, active, ordre) values (:chemin_image, :lien, :active, :ordre) returning *""",
        **x.model_dump())


@router.put("/parametres/{cle}")
def parametre(cle: str, x: Parametre, uid=Depends(permission("parametres", "modifier"))):
    return executer(uid, "parametre.definir", cle, """insert into parametre_boutique (cle, valeur, public)
        values (:c, cast(:v as jsonb), :p) on conflict (cle) do update
        set valeur = excluded.valeur, public = excluded.public returning *""",
        c=cle, v=json.dumps(x.valeur), p=x.public)


# ---------- Rôles des employés (super admin uniquement) ----------
@router.post("/roles", status_code=201)
def creer_role(x: Role, uid=Depends(permission("utilisateurs", "administrer"))):
    with engine.begin() as c:
        interdit_si_non_super(c, uid, x.nom)
        r = un(c, "insert into role (nom) values (:n) returning *", n=x.nom)
        auditer(c, uid, "role.creer", r["id"])
    return r


@router.put("/roles/{nom}/permissions", status_code=204)
def permissions(nom: str, droits: list[Droit], uid=Depends(permission("utilisateurs", "administrer"))):
    with engine.begin() as c:
        interdit_si_non_super(c, uid, nom)
        role = un(c, "select id from role where nom = :n for update", n=nom)["id"]
        c.execute(text("delete from role_permission where role_id = :r"), {"r": role})
        for d in droits:
            p = d.model_dump()
            c.execute(text("insert into permission (module, action) values (:module, :action) "
                           "on conflict do nothing"), p)
            c.execute(text("""insert into role_permission select :r, id from permission
                where module = :module and action = :action on conflict do nothing"""), {"r": role, **p})
        auditer(c, uid, "role.permissions", role, [d.model_dump() for d in droits])


@router.post("/notifications", status_code=201)
def notifier(x: Message, uid=Depends(permission("contenu", "creer"))):
    return executer(uid, "notification.envoyer", x.utilisateur_id, """insert into notification
        (utilisateur_id, titre, message) values (:utilisateur_id, :titre, :message) returning *""",
        **x.model_dump())


@router.get("/audit")
def audit(uid=Depends(permission("parametres", "consulter"))):
    return lire("select * from journal_audit order by id desc limit 200")
