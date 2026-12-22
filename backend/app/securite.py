import os, time
from collections import defaultdict, deque
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from .db import lire

URL = os.environ["SUPABASE_URL"].rstrip("/")
jwks = jwt.PyJWKClient(f"{URL}/auth/v1/.well-known/jwks.json", cache_keys=True)
bearer = HTTPBearer()
appels: dict[str, deque] = defaultdict(deque)


def utilisateur(cred: HTTPAuthorizationCredentials = Depends(bearer)) -> str:
    try:
        cle = jwks.get_signing_key_from_jwt(cred.credentials).key
        claims = jwt.decode(cred.credentials, cle, algorithms=["ES256", "RS256"],
                            audience="authenticated", issuer=f"{URL}/auth/v1",
                            options={"require": ["exp", "sub", "aud", "iss"]})
    except jwt.PyJWTError as e:
        print("JWT refusé :", type(e).__name__, e)   # temporaire
        raise HTTPException(401, "Jeton invalide ou expiré")
    uid, maintenant = claims["sub"], time.monotonic()
    file = appels[uid]  # limite : 120 requêtes/minute par compte (par instance)
    while file and maintenant - file[0] > 60:
        file.popleft()
    if len(file) >= 120:
        raise HTTPException(429, "Trop de requêtes")
    file.append(maintenant)
    return uid


def permission(module: str, action: str):
    """Rôles lus en base à chaque appel : un retrait prend effet immédiatement."""
    def verifier(uid: str = Depends(utilisateur)) -> str:
        ok = lire("""select 1 from profil_utilisateur u
            join utilisateur_role ur on ur.utilisateur_id = u.id
            join role r on r.id = ur.role_id
            left join role_permission rp on rp.role_id = r.id
            left join permission p on p.id = rp.permission_id
            where u.id = :u and u.actif
              and (r.nom = 'super_admin' or (p.module = :m and p.action = :a))
            limit 1""", u=uid, m=module, a=action)
        if not ok:
            raise HTTPException(403, "Accès refusé")
        return uid
    return verifier
