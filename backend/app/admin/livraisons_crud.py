from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text

from ..db import auditer, engine, un
from ..securite import permission

router = APIRouter(tags=["livraison"])


@router.delete("/zones/{id}")
def supprimer_zone(id: int, uid=Depends(permission("livraison", "modifier"))):
    with engine.begin() as c:
        un(c, "select id from zone_livraison where id = :i for update", i=id)
        utilisee = c.execute(text("select 1 from livraison where zone_id = :i limit 1"), {"i": id}).first()
        if utilisee:
            c.execute(text("update zone_livraison set active = false where id = :i"), {"i": id})
        else:
            c.execute(text("delete from tarif_livraison where zone_id = :i"), {"i": id})
            c.execute(text("delete from zone_livraison where id = :i"), {"i": id})
        auditer(c, uid, "zone.desactiver" if utilisee else "zone.supprimer", id)
    return {"desactivee": bool(utilisee)}


@router.delete("/livraisons/{id}/livreur", status_code=204)
def retirer_livreur(id: int, uid=Depends(permission("livraison", "modifier"))):
    with engine.begin() as c:
        liv = un(c, "select statut from livraison where id = :i for update", i=id)
        if liv["statut"] != "affectee":
            raise HTTPException(409, "Seule une mission pas encore commencée peut être retirée")
        c.execute(text("""update affectation_livreur set termine_le = now()
            where livraison_id = :i and termine_le is null"""), {"i": id})
        c.execute(text("update livraison set statut = 'a_preparer' where id = :i"), {"i": id})
        auditer(c, uid, "livraison.retirer_livreur", id)
