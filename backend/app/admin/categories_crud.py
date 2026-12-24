from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..schemas import Strict, Nom
from ..securite import permission
from .produits import VENTES

router = APIRouter(tags=["categories"])


class Libelle(Strict):
    nom: Nom


@router.get("/categories-arbre")
def arbre(uid=Depends(permission("catalogue", "consulter"))):
    return lire("""select k.*, (select count(*) from article_categorie where categorie_id = k.id) as produits
        from categorie k order by k.nom""")


@router.get("/categories-arbre/{id}")
def detail(id: int, uid=Depends(permission("catalogue", "consulter"))):
    with engine.connect() as c:
        categorie = un(c, "select * from categorie where id = :i", i=id)
    return {
        "categorie": categorie,
        "produits": lire(f"""with v as ({VENTES}) select a.id, a.nom, a.prix_vente, a.statut,
            coalesce(v.vendus, 0) as vendus, coalesce(v.ca, 0) as ca
            from article_categorie x join article a on a.id = x.article_id
            left join v on v.article_id = a.id where x.categorie_id = :i order by a.nom""", i=id),
        "sous_categories": lire("""select k.id, k.nom,
            (select count(*) from article_categorie where categorie_id = k.id) as produits
            from categorie k where k.parent_id = :i order by k.nom""", i=id),
        "promotions": lire("""select p.id, p.nom, p.type_reduction, p.valeur, p.active, p.fin
            from cible_promotion t join promotion p on p.id = t.promotion_id
            where t.categorie_id = :i order by p.id desc""", i=id),
    }


@router.delete("/categories-arbre/{id}", status_code=204)
def supprimer(id: int, uid=Depends(permission("catalogue", "modifier"))):
    with engine.begin() as c:
        k = un(c, "select * from categorie where id = :i for update", i=id)
        if c.execute(text("""select 1 from cible_promotion where categorie_id = :i
                union all select 1 from regle_taxe where categorie_id = :i
                union all select 1 from politique_retour where categorie_id = :i limit 1"""), {"i": id}).first():
            raise HTTPException(409, "Catégorie utilisée par une promotion, une taxe ou une règle de retour")
        # Les sous-catégories remontent d'un niveau ; les produits restent
        c.execute(text("update categorie set parent_id = :p where parent_id = :i"), {"p": k["parent_id"], "i": id})
        c.execute(text("delete from categorie where id = :i"), {"i": id})
        auditer(c, uid, "categorie.supprimer", id)


def _changer(table, id, sql, uid, **p):
    with engine.begin() as c:
        un(c, sql, id=id, **p)
        auditer(c, uid, f"{table}.changer", id)


@router.put("/attributs/{id}", status_code=204)
def renommer_attribut(id: int, x: Libelle, uid=Depends(permission("catalogue", "modifier"))):
    _changer("attribut", id, "update attribut set nom = :n where id = :id returning id", uid, n=x.nom)


@router.put("/valeurs/{id}", status_code=204)
def renommer_valeur(id: int, x: Libelle, uid=Depends(permission("catalogue", "modifier"))):
    _changer("valeur", id, "update valeur_attribut set valeur = :n where id = :id returning id", uid, n=x.nom)


@router.delete("/valeurs/{id}", status_code=204)
def supprimer_valeur(id: int, uid=Depends(permission("catalogue", "modifier"))):
    if lire("select 1 from variante_attribut where valeur_id = :i limit 1", i=id):
        raise HTTPException(409, "Valeur utilisée par une variante")
    _changer("valeur", id, "delete from valeur_attribut where id = :id returning id", uid)


@router.delete("/attributs/{id}", status_code=204)
def supprimer_attribut(id: int, uid=Depends(permission("catalogue", "modifier"))):
    if lire("select 1 from variante_attribut where attribut_id = :i limit 1", i=id):
        raise HTTPException(409, "Attribut utilisé par une variante")
    _changer("attribut", id, "delete from attribut where id = :id returning id", uid)
