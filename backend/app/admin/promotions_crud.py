from fastapi import APIRouter, Depends
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..securite import permission
from .promotions import Promotion

router = APIRouter(tags=["promotions"])


@router.get("/promotions-liste")
def liste(uid=Depends(permission("promotions", "consulter"))):
    return lire("""select p.*,
        array(select article_id from cible_promotion where promotion_id = p.id and article_id is not null) as articles,
        array(select categorie_id from cible_promotion where promotion_id = p.id and categorie_id is not null) as categories,
        (select count(*) from code_promotionnel where promotion_id = p.id) as nb_codes
        from promotion p order by p.id desc limit 200""")


@router.put("/promotions/{id}")
def modifier(id: int, x: Promotion, uid=Depends(permission("promotions", "modifier"))):
    with engine.begin() as c:
        un(c, "select id from promotion where id = :i for update", i=id)
        # Les cibles par variante ne sont pas gérées par l'écran : on les conserve
        c.execute(text("delete from cible_promotion where promotion_id = :i and variante_id is null"), {"i": id})
        for cible in x.cibles:
            c.execute(text("""insert into cible_promotion (promotion_id, article_id, variante_id, categorie_id)
                values (:p, :article_id, :variante_id, :categorie_id)"""), {"p": id, **cible.model_dump()})
        champs = x.model_dump(exclude={"cibles"})
        champs["toute_boutique"] = not c.execute(text(
            "select 1 from cible_promotion where promotion_id = :i limit 1"), {"i": id}).first()
        colonnes = ", ".join(f"{k} = :{k}" for k in champs)  # noms issus du modèle uniquement
        r = un(c, f"update promotion set {colonnes} where id = :id returning *", id=id, **champs)
        auditer(c, uid, "promotion.modifier", id)
    return r


@router.delete("/promotions/{id}", status_code=204)
def supprimer(id: int, uid=Depends(permission("promotions", "modifier"))):
    with engine.begin() as c:
        un(c, "select id from promotion where id = :i for update", i=id)
        utilisee = c.execute(text("""select 1 from ligne_commande
              where promotions_instantane @> cast(:j as jsonb)
            union all select 1 from utilisation_code u join code_promotionnel k on k.id = u.code_id
              where k.promotion_id = :i limit 1"""), {"i": id, "j": f'[{{"id": {id}}}]'}).first()
        if utilisee:
            c.execute(text("update promotion set active = false where id = :i"), {"i": id})
        else:
            c.execute(text("delete from code_promotionnel where promotion_id = :i"), {"i": id})
            c.execute(text("delete from promotion where id = :i"), {"i": id})
        auditer(c, uid, "promotion.desactiver" if utilisee else "promotion.supprimer", id)


@router.get("/promotions/{id}/codes")
def codes(id: int, uid=Depends(permission("promotions", "consulter"))):
    return lire("""select k.*, (select count(*) from utilisation_code where code_id = k.id) as utilisations,
        not k.public and not exists (select 1 from code_client where code_id = k.id) as desactive
        from code_promotionnel k where k.promotion_id = :i order by k.id desc""", i=id)


@router.delete("/codes/{id}", status_code=204)
def supprimer_code(id: int, uid=Depends(permission("promotions", "modifier"))):
    with engine.begin() as c:
        k = un(c, "select * from code_promotionnel where id = :i for update", i=id)
        if c.execute(text("select 1 from utilisation_code where code_id = :i limit 1"), {"i": id}).first():
            # Non public et sans client autorisé : plus personne ne peut l'utiliser
            c.execute(text("delete from code_client where code_id = :i"), {"i": id})
            c.execute(text("update code_promotionnel set public = false where id = :i"), {"i": id})
        else:
            c.execute(text("delete from code_promotionnel where id = :i"), {"i": id})
            # Sans aucun code, la remise deviendrait automatique : on désactive la promotion
            c.execute(text("""update promotion set active = false where id = :p and not exists
                (select 1 from code_promotionnel where promotion_id = :p)"""), {"p": k["promotion_id"]})
        auditer(c, uid, "code.supprimer", id)
