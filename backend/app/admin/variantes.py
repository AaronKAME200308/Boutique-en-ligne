from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..numerotation import code_variante
from ..schemas import Montant, Nom, Strict
from ..securite import permission

router = APIRouter(tags=["variantes"])
public = APIRouter(tags=["public"])


class Attribut(Strict):
    nom: Nom  # ex. Taille, Couleur


class Valeur(Strict):
    valeur: Nom  # ex. XL, Rouge


class Variante(Strict):
    prix_vente: Montant | None = None  # vide = prix de l'article
    prix_achat: Montant | None = None
    valeurs: list[int] = Field(min_length=1, max_length=5)  # ids de valeur_attribut


class VarianteModif(Strict):
    prix_vente: Montant | None = None
    prix_achat: Montant | None = None
    disponible: bool | None = None


@router.get("/attributs")
def lister_attributs(uid=Depends(permission("catalogue", "consulter"))):
    return lire("""select a.id, a.nom, coalesce(json_agg(json_build_object('id', v.id, 'valeur', v.valeur))
        filter (where v.id is not null), '[]') as valeurs
        from attribut a left join valeur_attribut v on v.attribut_id = a.id
        group by a.id order by a.nom""")


@router.post("/attributs", status_code=201)
def creer_attribut(x: Attribut, uid=Depends(permission("catalogue", "creer"))):
    with engine.begin() as c:
        r = un(c, "insert into attribut (nom) values (:nom) returning *", nom=x.nom)
        auditer(c, uid, "attribut.creer", r["id"])
    return r


@router.post("/attributs/{id}/valeurs", status_code=201)
def ajouter_valeur(id: int, x: Valeur, uid=Depends(permission("catalogue", "creer"))):
    with engine.begin() as c:
        r = un(c, """insert into valeur_attribut (attribut_id, valeur)
            values (:a, :v) returning *""", a=id, v=x.valeur)
        auditer(c, uid, "valeur.creer", r["id"])
    return r


@router.get("/articles/{id}/variantes")
def lister(id: int, uid=Depends(permission("catalogue", "consulter"))):
    return lire("select * from variante_article where article_id = :i order by id", i=id)


@router.post("/articles/{id}/variantes", status_code=201)
def creer(id: int, x: Variante, uid=Depends(permission("catalogue", "creer"))):
    with engine.begin() as c:
        v = un(c, """insert into variante_article (article_id, sku, prix_vente, prix_achat)
            values (:a, :sku, :pv, :pa) returning *""",
               a=id, sku=code_variante(c, id, x.valeurs), pv=x.prix_vente, pa=x.prix_achat)
        for valeur in x.valeurs:
            # Deux valeurs d'un même attribut sont refusées par la clé primaire (409)
            un(c, """insert into variante_attribut (variante_id, attribut_id, valeur_id)
                select :v, attribut_id, id from valeur_attribut where id = :val
                returning valeur_id""", v=v["id"], val=valeur)
        c.execute(text("""insert into stock (article_id, variante_id) values (:a, :v)
            on conflict do nothing"""), {"a": id, "v": v["id"]})
        auditer(c, uid, "variante.creer", v["id"])
    return v


@router.patch("/variantes/{id}")
def modifier(id: int, x: VarianteModif, uid=Depends(permission("catalogue", "modifier"))):
    champs = x.model_dump(exclude_unset=True)
    if not champs:
        raise HTTPException(422, "Aucune modification")
    colonnes = ", ".join(f"{k} = :{k}" for k in champs)  # noms issus du modèle uniquement
    with engine.begin() as c:
        r = un(c, f"update variante_article set {colonnes} where id = :id returning *",
               id=id, **champs)
        auditer(c, uid, "variante.modifier", id, champs)
    return r


@public.get("/articles/{id}/variantes")
def variantes_publiques(id: int):
    return lire("""select v.id, v.sku, coalesce(v.prix_vente, a.prix_vente) as prix,
        json_object_agg(at.nom, va.valeur) as options,
        coalesce(max(s.quantite_disponible), 0) > 0 as en_stock
        from variante_article v
        join article a on a.id = v.article_id
        join variante_attribut x on x.variante_id = v.id
        join attribut at on at.id = x.attribut_id
        join valeur_attribut va on va.id = x.valeur_id
        left join stock s on s.variante_id = v.id
        where v.article_id = :i and v.disponible and a.statut = 'publie'
        group by v.id, a.prix_vente order by v.id""", i=id)
