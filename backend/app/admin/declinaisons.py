import os

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..numerotation import code_variante
from ..schemas import Strict
from ..securite import permission

router = APIRouter(tags=["declinaisons"])
public = APIRouter(tags=["public"])


class Combinaison(Strict):
    valeurs: list[int] = Field(min_length=1, max_length=4)  # dans l'ordre des niveaux
    stock: int = Field(0, ge=0, le=100_000)


class Generation(Strict):
    attributs: list[int] = Field(min_length=1, max_length=4)  # le premier est le parent
    combinaisons: list[Combinaison] = Field(min_length=1, max_length=100)


class ImageChoisie(Strict):
    image_id: int | None = None


def _choix(id: int, public_seulement: bool):
    base = os.environ["SUPABASE_URL"].rstrip("/") + "/storage/v1/object/public/catalogue/"
    ordre = lire("select ordre_attributs from article where id = :i", i=id)
    if not ordre:
        raise HTTPException(404, "Introuvable")
    filtre = "and v.disponible" if public_seulement else ""
    lignes = lire(f"""select v.id, v.sku, v.disponible, coalesce(v.prix_vente, a.prix_vente) as prix,
        coalesce(s.quantite_disponible, 0) as stock, x.attribut_id, at.nom as attribut, va.id as valeur_id,
        va.valeur from variante_article v join article a on a.id = v.article_id
        join variante_attribut x on x.variante_id = v.id join attribut at on at.id = x.attribut_id
        join valeur_attribut va on va.id = x.valeur_id
        left join stock s on s.variante_id = v.id
        where v.article_id = :i {filtre} order by va.id""", i=id)
    images = {r["valeur_id"]: r for r in lire("""select x.valeur_id, i.id, :b || i.chemin as url
        from image_valeur x join image_article i on i.id = x.image_id where x.article_id = :i""", i=id, b=base)}
    variantes, attributs = {}, {}
    for l in lignes:
        v = variantes.setdefault(l["id"], {"id": l["id"], "sku": l["sku"], "prix": l["prix"],
                                           "stock": l["stock"], "disponible": l["disponible"], "valeurs": {}})
        v["valeurs"][l["attribut_id"]] = l["valeur_id"]
        a = attributs.setdefault(l["attribut_id"], {"id": l["attribut_id"], "nom": l["attribut"], "valeurs": {}})
        image = images.get(l["valeur_id"])
        a["valeurs"][l["valeur_id"]] = {"id": l["valeur_id"], "valeur": l["valeur"],
                                        "image": image and image["url"], "image_id": image and image["id"]}
    rang = {a: n for n, a in enumerate(ordre[0]["ordre_attributs"])}
    tries = sorted(attributs.values(), key=lambda a: (rang.get(a["id"], 99), a["id"]))
    return {"attributs": [a | {"valeurs": list(a["valeurs"].values())} for a in tries],
            "variantes": list(variantes.values())}


@router.get("/articles/{id}/declinaisons")
def lire_declinaisons(id: int, uid=Depends(permission("catalogue", "consulter"))):
    return _choix(id, False)


@public.get("/articles/{id}/choix")
def choix(id: int):
    if not lire("select 1 from article where id = :i and statut = 'publie'", i=id):
        raise HTTPException(404, "Introuvable")
    return _choix(id, True)


@router.post("/articles/{id}/declinaisons", status_code=201)
def generer(id: int, x: Generation, uid=Depends(permission("catalogue", "creer"))):
    permission("stock", "modifier")(uid)
    crees = 0
    with engine.begin() as c:
        un(c, "select id from article where id = :i for update", i=id)
        existantes = [set(r) for r in c.execute(text("""select array_agg(x.valeur_id) from variante_article v
            join variante_attribut x on x.variante_id = v.id where v.article_id = :i group by v.id"""),
            {"i": id}).scalars()]
        anciens = set(c.execute(text("""select x.attribut_id from variante_article v
            join variante_attribut x on x.variante_id = v.id where v.article_id = :i"""), {"i": id}).scalars())
        if anciens and anciens != set(x.attributs):
            raise HTTPException(409, "Gardez les mêmes critères que les variantes existantes")
        for combinaison in x.combinaisons:
            trouves = dict(c.execute(text("select id, attribut_id from valeur_attribut where id = any(:v)"),
                                     {"v": combinaison.valeurs}).all())
            if len(trouves) != len(x.attributs) or set(trouves.values()) != set(x.attributs):
                raise HTTPException(422, "Il faut exactement une valeur par critère")
            if set(combinaison.valeurs) in existantes:
                continue
            v = un(c, "insert into variante_article (article_id, sku) values (:a, :s) returning id",
                   a=id, s=code_variante(c, id, combinaison.valeurs))["id"]
            for valeur, attribut in trouves.items():
                c.execute(text("insert into variante_attribut values (:v, :a, :val)"),
                          {"v": v, "a": attribut, "val": valeur})
            s = un(c, """insert into stock (article_id, variante_id, quantite_physique)
                values (:a, :v, :q) returning id""", a=id, v=v, q=combinaison.stock)["id"]
            if combinaison.stock:
                c.execute(text("""insert into mouvement_stock (stock_id, type, quantite, reference, acteur_id)
                    values (:s, 'entree', :q, 'Stock initial', :u)"""),
                    {"s": s, "q": combinaison.stock, "u": uid})
            existantes.append(set(combinaison.valeurs))
            crees += 1
        c.execute(text("update article set ordre_attributs = :o where id = :i"), {"o": x.attributs, "i": id})
        auditer(c, uid, "variantes.generer", id, {"nombre": crees})
    return {"creees": crees}


@router.put("/articles/{id}/images-valeurs/{valeur_id}", status_code=204)
def associer(id: int, valeur_id: int, x: ImageChoisie, uid=Depends(permission("catalogue", "modifier"))):
    with engine.begin() as c:
        p = {"a": id, "v": valeur_id, "i": x.image_id}
        c.execute(text("delete from image_valeur where article_id = :a and valeur_id = :v"), p)
        if x.image_id:
            un(c, """insert into image_valeur (article_id, valeur_id, image_id)
                select article_id, :v, id from image_article where id = :i and article_id = :a
                returning image_id""", **p)
        auditer(c, uid, "image.associer", id, {"valeur": valeur_id})
