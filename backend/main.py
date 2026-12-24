"""Point d'entrée de l'API Boutique."""
import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from app.admin import (
    catalogue,
    commandes,
    complements,
    gestion,
    images,
    livraisons,
    paiements_suivi,
    promotions,
    sav,
    stock,
    utilisateurs,
    variantes,
    options,
    produits,
    livraisons_crud,
    gestion_crud,
    sav_crud,
    promotions_crud,
    categories_crud,
    stock_crud,
    reglages_crud,
    declinaisons,
)
from app.routes import router as boutique


# --- Configuration -----------------------------------------------------------

PREFIXE_API = "/api/v1"
PREFIXE_ADMIN = f"{PREFIXE_API}/admin"

TAILLE_MAX_CORPS = 100_000      # octets
TAILLE_MAX_IMAGE = 5_100_000    # octets

ENTETES_SECURITE = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000",
}


def lire_liste(variable: str, defaut: str) -> list[str]:
    """Lit une variable d'environnement contenant des valeurs séparées par des virgules."""
    valeurs = os.getenv(variable, defaut).split(",")
    return [valeur.strip() for valeur in valeurs if valeur.strip()]


PROD = os.getenv("ENV") == "prod"

# --- Application -------------------------------------------------------------

app = FastAPI(
    title="Boutique",
    docs_url=None if PROD else "/docs",
    redoc_url=None,
    openapi_url=None if PROD else "/openapi.json",
)

# --- Middlewares -------------------------------------------------------------


@app.middleware("http")
async def proteger(request: Request, suite):
    """Limite la taille des requêtes et ajoute les en-têtes de sécurité."""
    reponse = None

    if request.method in ("POST", "PUT", "PATCH"):
        taille = request.headers.get("content-length", "")
        est_image = request.url.path.endswith("/images")
        limite = TAILLE_MAX_IMAGE if est_image else TAILLE_MAX_CORPS
        if not taille.isdigit() or int(taille) > limite:
            reponse = JSONResponse(
                {"detail": "Corps absent ou trop volumineux"}, status_code=413
            )

    if reponse is None:
        reponse = await suite(request)

    reponse.headers.update(ENTETES_SECURITE)
    if request.url.path.startswith(PREFIXE_ADMIN):
        reponse.headers["Cache-Control"] = "no-store"
    return reponse


# Le dernier middleware ajouté est le premier exécuté.
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=lire_liste("ALLOWED_HOSTS", "localhost,127.0.0.1"),
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=lire_liste("CORS_ORIGINS", "http://localhost:5173"),
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

# --- Gestion des erreurs -----------------------------------------------------


@app.exception_handler(IntegrityError)
def conflit(request: Request, exc: IntegrityError):
    """Transforme une violation de contrainte en base en réponse 409."""
    return JSONResponse({"detail": "Doublon ou donnée incohérente"}, status_code=409)


# --- Routes d'administration -------------------------------------------------

for module in (
    catalogue,
    stock,
    commandes,
    utilisateurs,
    images,
    variantes,
    livraisons,
    paiements_suivi,
    sav,
    promotions,
    gestion,
    complements,
    options,
    produits,
    livraisons_crud,
    gestion_crud,
    sav_crud,
    promotions_crud,
    categories_crud,
    stock_crud,
    reglages_crud,
    declinaisons,
):
    app.include_router(module.router, prefix=PREFIXE_ADMIN)

# --- Routes publiques et clients ---------------------------------------------

app.include_router(boutique)
for routeur in (images.public, variantes.public, paiements_suivi.client, declinaisons.public):
    app.include_router(routeur, prefix=PREFIXE_API)