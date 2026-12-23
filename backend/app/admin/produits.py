import os
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..securite import permission

router = APIRouter(tags=["produits"])
TRIS = {"nouveaute": "a.id", "nom": "lower(a.nom)", "prix": "a.prix_vente",
        "stock": "stock", "vendus": "vendus", "ca": "ca", "marge": "marge"}

VENTES = """select l.article_id, sum(l.quantite) as vendus,
    sum(l.prix_unitaire * l.quantite - l.remise) as ca,
    sum(l.prix_unitaire * l.quantite - l.remise - coalesce(l.cout_unitaire, 0) * l.quantite) as marge
  from ligne_commande l join commande c on c.id = l.commande_id
  where c.statut <> 'annulee' and c.statut_paiement in ('paye', 'rembourse_partiel')
  group by l.article_id"""


@router.get("/produits")
def liste(q: str = Query("", max_length=100), categorie: int | None = None,
          statut: Literal["brouillon", "publie", "archive"] | None = None,
          tri: Literal["nouveaute", "nom", "prix", "stock", "vendus", "ca", "marge"] = "nouveaute",
          sens: Literal["asc", "desc"] = "desc", page: int = Query(1, ge=1, le=1000),
          uid=Depends(permission("catalogue", "consulter"))):
    # TRIS et sens sont des listes fermées : aucune saisie libre dans le SQL
    return lire(f"""with ventes as ({VENTES})
        select a.id, a.reference, a.nom, a.prix_vente, a.prix_achat, a.description, a.statut,
          coalesce((select sum(quantite_disponible) from stock where article_id = a.id), 0) as stock,
          coalesce(v.vendus, 0) as vendus, coalesce(v.ca, 0) as ca, coalesce(v.marge, 0) as marge
        from article a left join ventes v on v.article_id = a.id
        where strpos(lower(a.nom || ' ' || a.reference), lower(:q)) > 0
          and (cast(:s as text) is null or a.statut = :s)
          and (cast(:c as bigint) is null or exists (select 1 from article_categorie
               where article_id = a.id and categorie_id = :c))
        order by {TRIS[tri]} {sens}, a.id desc limit 20 offset :o""",
        q=q, s=statut, c=categorie, o=(page - 1) * 20)


@router.get("/produits/{id}")
def fiche(id: int, uid=Depends(permission("catalogue", "consulter"))):
    base = os.environ["SUPABASE_URL"].rstrip("/") + "/storage/v1/object/public/catalogue/"
    with engine.connect() as c:
        def tout(sql, **p):
            return [dict(r) for r in c.execute(text(sql), {"i": id, **p}).mappings()]

        article = un(c, "select * from article where id = :i", i=id)
        ventes = tout(f"select vendus, ca, marge from ({VENTES}) v where article_id = :i")
        total = tout(f"select coalesce(sum(ca), 0) as ca from ({VENTES}) v")[0]["ca"]
        return {
            "article": article,
            "categories": tout("""select k.id, k.nom from article_categorie a
                join categorie k on k.id = a.categorie_id where a.article_id = :i order by k.nom"""),
            "images": tout("""select id, :b || chemin as url from image_article
                where article_id = :i order by ordre""", b=base),
            "variantes": tout("select * from variante_article where article_id = :i order by id"),
            "stocks": tout("""select s.*, coalesce(v.sku, 'Article') as nom from stock s
                left join variante_article v on v.id = s.variante_id where s.article_id = :i order by s.id"""),
            "ventes": ventes[0] if ventes else {"vendus": 0, "ca": 0, "marge": 0},
            "ca_boutique": total,
            "par_variante": tout("""select coalesce(v.sku, 'Article') as label, sum(l.quantite) as valeur
                from ligne_commande l join commande c on c.id = l.commande_id
                left join variante_article v on v.id = l.variante_id
                where l.article_id = :i and c.statut <> 'annulee'
                  and c.statut_paiement in ('paye', 'rembourse_partiel') group by 1"""),
            "notes": tout("""select note || ' étoile(s)' as label, count(*) as valeur
                from avis where article_id = :i group by note order by note desc"""),
            "retours": tout("""select coalesce(sum(l.quantite), 0) as n from ligne_demande_sav l
                join demande_sav d on d.id = l.demande_id
                join ligne_commande c on c.id = l.ligne_commande_id
                where c.article_id = :i and d.type = 'retour' and d.statut in ('acceptee', 'cloturee')""")[0]["n"],
        }


@router.delete("/produits/{id}/categories/{categorie_id}", status_code=204)
def declasser(id: int, categorie_id: int, uid=Depends(permission("catalogue", "modifier"))):
    with engine.begin() as c:
        c.execute(text("delete from article_categorie where article_id = :a and categorie_id = :c"),
                  {"a": id, "c": categorie_id})
        auditer(c, uid, "article.declasser", id, {"categorie": categorie_id})
