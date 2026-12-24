from fastapi import APIRouter, Depends
from pydantic import Field

from ..db import auditer, engine, lire, un
from ..schemas import Strict
from ..securite import permission

router = APIRouter(tags=["stock"])


class Seuil(Strict):
    seuil: int = Field(ge=0, le=100_000)


LIGNES = """select s.id, s.article_id, s.variante_id, coalesce(v.sku, 'Sans variante') as nom,
    s.quantite_physique as physique, s.quantite_reservee as reserve, s.quantite_disponible as disponible
    from stock s left join variante_article v on v.id = s.variante_id"""


def produits(condition="a.statut <> 'archive'", **p):
    rows = lire(f"select a.id, a.nom, a.reference, a.seuil_stock as seuil from article a "
                f"where a.type = 'produit' and {condition} order by a.nom", **p)
    lignes = lire(LIGNES + " order by nom")
    variantes = lire("select id, article_id, sku from variante_article")
    for a in rows:
        siennes = [v for v in variantes if v["article_id"] == a["id"]]
        stock = [l for l in lignes if l["article_id"] == a["id"]
                 and (l["variante_id"] is not None or not siennes)]
        if not stock and not siennes:  # produit jamais approvisionné
            stock = [{"id": 0, "variante_id": None, "nom": "Sans variante",
                      "physique": 0, "reserve": 0, "disponible": 0}]
        a["lignes"] = stock
        for k in ("physique", "reserve", "disponible"):
            a[k] = sum(l[k] for l in stock)
        a["faible"] = any(l["disponible"] <= a["seuil"] for l in stock)
    return rows


@router.get("/stocks-produits")
def liste(uid=Depends(permission("stock", "consulter"))):
    return produits()


@router.get("/stocks-produits/{id}")
def detail(id: int, uid=Depends(permission("stock", "consulter"))):
    with engine.connect() as c:
        un(c, "select id from article where id = :i", i=id)
    trouves = produits("a.id = :i", i=id)
    return {
        "produit": trouves[0] if trouves else None,
        "mouvements": lire("""select m.id, m.type, m.quantite, m.reference, m.cree_le,
            coalesce(v.sku, 'Sans variante') as variante, u.nom as acteur
            from mouvement_stock m join stock s on s.id = m.stock_id
            left join variante_article v on v.id = s.variante_id
            left join profil_utilisateur u on u.id = m.acteur_id
            where s.article_id = :i order by m.id desc limit 100""", i=id),
        "reservations": lire("""select r.id, r.quantite, r.expire_le, l.commande_id,
            coalesce(v.sku, 'Sans variante') as variante
            from reservation_stock r join stock s on s.id = r.stock_id
            join ligne_commande l on l.id = r.ligne_commande_id
            left join variante_article v on v.id = s.variante_id
            where s.article_id = :i and r.statut = 'active' order by r.expire_le""", i=id),
    }


@router.put("/stocks-produits/{id}/seuil", status_code=204)
def definir_seuil(id: int, x: Seuil, uid=Depends(permission("stock", "modifier"))):
    with engine.begin() as c:
        un(c, "update article set seuil_stock = :s where id = :i returning id", s=x.seuil, i=id)
        auditer(c, uid, "stock.seuil", id, x.model_dump())
