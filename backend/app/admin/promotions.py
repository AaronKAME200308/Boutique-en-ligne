from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..schemas import Montant, Nom, Strict
from ..securite import permission

router = APIRouter(tags=["promotions"])


class Cible(Strict):
    article_id: int | None = None
    variante_id: int | None = None
    categorie_id: int | None = None


class Promotion(Strict):
    nom: Nom
    type_reduction: Literal["pourcentage", "montant"]
    valeur: Montant
    debut: datetime
    fin: datetime
    active: bool = False
    cumulable: bool = False
    priorite: int = Field(0, ge=0, le=1000)
    plafond: Montant | None = None
    limite_utilisations: int | None = Field(None, gt=0)
    toute_boutique: bool = False
    cibles: list[Cible] = Field(default_factory=list, max_length=200)


class Code(Strict):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{3,50}$")
    limite_totale: int | None = Field(None, gt=0)
    limite_par_client: int | None = Field(None, gt=0)
    minimum_commande: Montant = 0
    clients: list[UUID] = Field(default_factory=list, max_length=500)  # vide = public


class Activation(Strict):
    active: bool


@router.get("/promotions")
def lister(uid=Depends(permission("promotions", "consulter"))):
    return lire("select * from promotion order by id desc limit 100")


@router.post("/promotions", status_code=201)
def creer(x: Promotion, uid=Depends(permission("promotions", "creer"))):
    with engine.begin() as c:
        r = un(c, """insert into promotion (nom, type_reduction, valeur, debut, fin, active, cumulable,
            priorite, plafond, limite_utilisations, toute_boutique) values (:nom, :type_reduction,
            :valeur, :debut, :fin, :active, :cumulable, :priorite, :plafond, :limite_utilisations,
            :toute_boutique) returning *""", **x.model_dump(exclude={"cibles"}))
        for cible in x.cibles:
            c.execute(text("""insert into cible_promotion (promotion_id, article_id, variante_id,
                categorie_id) values (:p, :article_id, :variante_id, :categorie_id)"""),
                {"p": r["id"], **cible.model_dump()})
        auditer(c, uid, "promotion.creer", r["id"])
    return r


@router.patch("/promotions/{id}", status_code=204)
def activer(id: int, x: Activation, uid=Depends(permission("promotions", "modifier"))):
    with engine.begin() as c:
        un(c, "update promotion set active = :a where id = :i returning id", a=x.active, i=id)
        auditer(c, uid, "promotion.activer", id, x.model_dump())


@router.post("/promotions/{id}/codes", status_code=201)
def creer_code(id: int, x: Code, uid=Depends(permission("promotions", "creer"))):
    with engine.begin() as c:
        r = un(c, """insert into code_promotionnel (promotion_id, code, public, limite_totale,
            limite_par_client, minimum_commande) values (:p, :c, :pub, :t, :pc, :m) returning *""",
            p=id, c=x.code.upper(), pub=not x.clients, t=x.limite_totale,
            pc=x.limite_par_client, m=x.minimum_commande)
        for client in x.clients:
            c.execute(text("insert into code_client values (:c, :u) on conflict do nothing"),
                      {"c": r["id"], "u": client})
        auditer(c, uid, "code.creer", r["id"])
    return r


# ---------- Calcul, appelé dans la transaction de la commande ----------

def _verifier_code(c, uid, code, sous_total):
    k = c.execute(text("select * from code_promotionnel where code = :c for update"),
                  {"c": code.strip().upper()}).mappings().first()
    refus = HTTPException(409, "Code promo invalide ou épuisé")
    if not k or sous_total < k["minimum_commande"]:
        raise refus
    if not k["public"] and not c.execute(text("""select 1 from code_client
            where code_id = :k and utilisateur_id = :u"""), {"k": k["id"], "u": uid}).first():
        raise refus
    n = un(c, """select count(*) as total, count(*) filter (where x.utilisateur_id = :u) as moi
        from utilisation_code x join commande o on o.id = x.commande_id
        where x.code_id = :k and o.statut not in ('annulee', 'expiree')""", k=k["id"], u=uid)
    if (k["limite_totale"] and n["total"] >= k["limite_totale"]) \
            or (k["limite_par_client"] and n["moi"] >= k["limite_par_client"]):
        raise refus
    return k


def _reduire(montant, quantite, promos, utilise):
    """Applique les promotions l'une après l'autre ; renvoie (remise, détail)."""
    reste, detail = montant, []
    for p in promos:
        r = reste * p["valeur"] // 100 if p["type_reduction"] == "pourcentage" else p["valeur"] * quantite
        r = min(r, reste)
        if p["plafond"] is not None:
            r = min(r, p["plafond"] - utilise.get(p["id"], 0))
        if r > 0:
            reste -= r
            detail.append({"id": p["id"], "nom": p["nom"], "remise": r})
    return montant - reste, detail


def appliquer(c, uid, commande, code=None):
    lignes = c.execute(text("""select id, quantite, prix_unitaire from ligne_commande
        where commande_id = :c order by id"""), {"c": commande["id"]}).mappings().all()
    k = _verifier_code(c, uid, code, commande["sous_total"]) if code else None

    liens = c.execute(text("""
        with recursive cats as (
            select l.id as ligne, ac.categorie_id as cat from ligne_commande l
            join article_categorie ac on ac.article_id = l.article_id where l.commande_id = :c
          union
            select cats.ligne, g.parent_id from cats join categorie g on g.id = cats.cat
            where g.parent_id is not null)
        select l.id as ligne, p.id as promo from ligne_commande l
        join promotion p on p.active and now() between p.debut and p.fin and (p.toute_boutique
            or exists (select 1 from cible_promotion t where t.promotion_id = p.id
                and (t.article_id = l.article_id or t.variante_id = l.variante_id
                     or t.categorie_id in (select cat from cats where cats.ligne = l.id))))
        where l.commande_id = :c
          and (p.id = cast(:p as bigint)
               or not exists (select 1 from code_promotionnel x where x.promotion_id = p.id))
        """), {"c": commande["id"], "p": k["promotion_id"] if k else None}).mappings().all()

    if k and not any(x["promo"] == k["promotion_id"] for x in liens):
        raise HTTPException(409, "Ce code ne s'applique pas à votre panier")

    promos = {p["id"]: p for p in c.execute(text("""select * from promotion where id = any(:ids)
        order by id for update"""), {"ids": list({x["promo"] for x in liens})}).mappings()}
    for p in list(promos.values()):
        if p["limite_utilisations"]:
            n = un(c, """select count(distinct o.id) as n from ligne_commande l
                join commande o on o.id = l.commande_id
                where o.statut not in ('annulee', 'expiree') and o.id <> :c
                  and l.promotions_instantane @> cast(:j as jsonb)""",
                   c=commande["id"], j=f'[{{"id": {p["id"]}}}]')["n"]
            if n >= p["limite_utilisations"]:
                del promos[p["id"]]

    utilise, total = {}, 0
    for l in lignes:
        dispo = sorted((promos[x["promo"]] for x in liens if x["ligne"] == l["id"] and x["promo"] in promos),
                       key=lambda p: (p["priorite"], p["id"]))
        # Soit toutes les cumulables, soit une seule non cumulable : la meilleure pour le client
        choix = [[p for p in dispo if p["cumulable"]]] + [[p] for p in dispo if not p["cumulable"]]
        montant = l["prix_unitaire"] * l["quantite"]
        remise, detail = max((_reduire(montant, l["quantite"], g, utilise) for g in choix),
                             key=lambda r: r[0])
        for d in detail:
            utilise[d["id"]] = utilise.get(d["id"], 0) + d["remise"]
        total += remise
        c.execute(text("""update ligne_commande set remise = :r,
            promotions_instantane = cast(:d as jsonb) where id = :i"""),
            {"r": remise, "d": __import__("json").dumps(detail), "i": l["id"]})

    if k:
        if k["promotion_id"] not in utilise:
            raise HTTPException(409, "Ce code n'apporte aucune réduction à ce panier")
        c.execute(text("""insert into utilisation_code (code_id, utilisateur_id, commande_id)
            values (:k, :u, :c)"""), {"k": k["id"], "u": uid, "c": commande["id"]})

    return un(c, """update commande set remise = :r, total = sous_total - :r + taxes + frais_livraison
        where id = :c returning *""", r=total, c=commande["id"])
