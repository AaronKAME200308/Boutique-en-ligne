import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from app.db import lire
from app.admin import catalogue, commandes, stock, utilisateurs

PROD = os.getenv("ENV") == "prod"
app = FastAPI(title="Boutique", docs_url=None if PROD else "/docs",
              redoc_url=None, openapi_url=None if PROD else "/openapi.json")


@app.middleware("http")
async def proteger(request: Request, suite):
    if request.method in ("POST", "PUT", "PATCH"):
        taille = request.headers.get("content-length", "")
        if not taille.isdigit() or int(taille) > 100_000:
            return JSONResponse({"detail": "Corps absent ou trop volumineux"}, 413)
    reponse = await suite(request)
    reponse.headers["X-Content-Type-Options"] = "nosniff"
    reponse.headers["X-Frame-Options"] = "DENY"
    reponse.headers["Referrer-Policy"] = "no-referrer"
    reponse.headers["Strict-Transport-Security"] = "max-age=31536000"
    if request.url.path.startswith("/api/v1/admin"):
        reponse.headers["Cache-Control"] = "no-store"
    return reponse


app.add_middleware(TrustedHostMiddleware,
                   allowed_hosts=os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1").split(","))
app.add_middleware(CORSMiddleware,
                   allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
                   allow_headers=["Authorization", "Content-Type"])


@app.exception_handler(IntegrityError)
def conflit(request, exc):
    return JSONResponse({"detail": "Doublon ou donnée incohérente"}, 409)


for module in (catalogue, stock, commandes, utilisateurs):
    app.include_router(module.router, prefix="/api/v1/admin")


@app.get("/api/v1/produits")
def produits():
    return lire("""select id, nom, description, prix_vente from article
        where statut = 'publie' order by id desc limit 50""")
