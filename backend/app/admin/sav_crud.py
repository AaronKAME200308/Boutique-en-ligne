from fastapi import APIRouter, Depends

from ..db import lire
from ..securite import permission

router = APIRouter(tags=["sav"])


@router.get("/sav-liste")
def demandes(uid=Depends(permission("sav", "consulter"))):
    return lire("""select d.*, coalesce(u.nom, 'Sans nom') as client, u.telephone
        from demande_sav d join commande c on c.id = d.commande_id
        join profil_utilisateur u on u.id = c.client_id order by d.id desc limit 200""")


@router.get("/avis-tous")
def avis(uid=Depends(permission("contenu", "consulter"))):
    return lire("""select v.*, a.nom as article, coalesce(u.nom, 'Sans nom') as client
        from avis v join article a on a.id = v.article_id
        join profil_utilisateur u on u.id = v.client_id order by v.id desc limit 200""")
