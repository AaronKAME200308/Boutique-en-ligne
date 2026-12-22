from fastapi import APIRouter, HTTPException, Query
from ..db import lire

router = APIRouter(tags=["public"])


@router.get("/produits")
def produits(q: str = Query("", max_length=100), categorie: int | None = None,
             page: int = Query(1, ge=1, le=1000)):
    return lire("""select a.id, a.nom, a.type, a.prix_vente from article a
        where a.statut = 'publie' and strpos(lower(a.nom), lower(:q)) > 0
          and (cast(:c as bigint) is null or exists (select 1 from article_categorie ac
               where ac.article_id = a.id and ac.categorie_id = :c))
        order by a.id desc limit 20 offset :o""", q=q, c=categorie, o=(page - 1) * 20) \
        if q else lire("""select a.id, a.nom, a.type, a.prix_vente from article a
        where a.statut = 'publie'
          and (cast(:c as bigint) is null or exists (select 1 from article_categorie ac
               where ac.article_id = a.id and ac.categorie_id = :c))
        order by a.id desc limit 20 offset :o""", c=categorie, o=(page - 1) * 20)


@router.get("/produits/{id}")
def produit(id: int):
    r = lire("""select id, nom, description, type, prix_vente from article
        where id = :i and statut = 'publie'""", i=id)
    if not r:
        raise HTTPException(404, "Introuvable")
    return r[0] | {
        "variantes": lire("""select id, sku, prix_vente from variante_article
            where article_id = :i and disponible""", i=id),
        "images": lire("select chemin from image_article where article_id = :i order by ordre", i=id),
        "avis": lire("""select note, commentaire from avis
            where article_id = :i and statut = 'publie' limit 50""", i=id),
    }


@router.get("/categories")
def categories():
    return lire("select id, parent_id, nom, slug from categorie order by nom")


@router.get("/zones-livraison")
def zones():
    return lire("""select z.id, z.nom, t.montant_frais, t.gratuit_a_partir_de
        from zone_livraison z join tarif_livraison t on t.zone_id = z.id where z.active""")


@router.get("/pages/{slug}")
def page(slug: str):
    r = lire("select titre, contenu from page_contenu where slug = :s and publiee", s=slug)
    if not r:
        raise HTTPException(404, "Introuvable")
    return r[0]


@router.get("/parametres")
def parametres():
    # Numéros Mobile Money, contacts : uniquement les paramètres marqués publics
    return lire("select cle, valeur from parametre_boutique where public")
