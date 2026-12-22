from fastapi import APIRouter
from . import public, client, commandes, livreur

router = APIRouter(prefix="/api/v1")
for m in (public, client, commandes, livreur):
    router.include_router(m.router)
