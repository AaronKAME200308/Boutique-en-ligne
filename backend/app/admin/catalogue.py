from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..numerotation import reference_article
from ..schemas import Article, ArticleModif, Categorie
from ..securite import permission

router = APIRouter(tags=["catalogue"])


@router.get("/articles")
def lister(page: int = Query(1, ge=1, le=10_000), uid=Depends(permission("catalogue", "consulter"))):
    return lire("select * from article order by id desc limit 20 offset :o", o=(page - 1) * 20)


@router.post("/articles", status_code=201)
def creer(a: Article, uid=Depends(permission("catalogue", "creer"))):
    champs = a.model_dump()
    categorie_id = champs.pop("categorie_id")
    with engine.begin() as c:
        categorie = un(c, "select nom from categorie where id = :i", i=categorie_id)["nom"] \
            if categorie_id else None
        r = un(c, """insert into article (reference, nom, description, type, prix_achat, prix_vente, statut)
            values (:reference, :nom, :description, :type, :prix_achat, :prix_vente, :statut)
            returning *""", reference=reference_article(c, categorie), **champs)
        if categorie_id:
            c.execute(text("insert into article_categorie values (:a, :c)"),
                      {"a": r["id"], "c": categorie_id})
        auditer(c, uid, "article.creer", r["id"])
    return r


@router.patch("/articles/{id}")
def modifier(id: int, a: ArticleModif, uid=Depends(permission("catalogue", "modifier"))):
    champs = a.model_dump(exclude_unset=True)
    if not champs:
        raise HTTPException(422, "Aucune modification")
    # Les noms de colonnes viennent uniquement du modèle ArticleModif
    colonnes = ", ".join(f"{k} = :{k}" for k in champs)
    with engine.begin() as c:
        r = un(c, f"update article set {colonnes} where id = :id returning *", id=id, **champs)
        auditer(c, uid, "article.modifier", id, champs)
    return r


@router.post("/categories", status_code=201)
def creer_categorie(cat: Categorie, uid=Depends(permission("catalogue", "creer"))):
    with engine.begin() as c:
        r = un(c, """insert into categorie (nom, slug, parent_id)
            values (:nom, :slug, :parent_id) returning *""", **cat.model_dump())
        auditer(c, uid, "categorie.creer", r["id"])
    return r


@router.put("/articles/{id}/categories/{categorie_id}", status_code=204)
def classer(id: int, categorie_id: int, uid=Depends(permission("catalogue", "modifier"))):
    with engine.begin() as c:
        c.execute(text("""insert into article_categorie values (:a, :c)
            on conflict do nothing"""), {"a": id, "c": categorie_id})
        auditer(c, uid, "article.classer", id, {"categorie": categorie_id})
