from fastapi import Depends, HTTPException
from ..db import lire
from ..securite import utilisateur


def client_actif(uid: str = Depends(utilisateur)) -> str:
    if not lire("select 1 from profil_utilisateur where id = :u and actif", u=uid):
        raise HTTPException(403, "Compte inactif")
    return uid
