import os
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, HTTPException, UploadFile

from ..db import auditer, engine, lire, un
from ..securite import permission

router = APIRouter(tags=["images"])
public = APIRouter(tags=["public"])

TAILLE_MAX = 5_000_000


def _stockage():
    url = os.environ["SUPABASE_URL"].rstrip("/") + "/storage/v1/object"
    cle = os.environ["SUPABASE_SECRET_KEY"]  # côté serveur uniquement
    return url, {"apikey": cle, "Authorization": f"Bearer {cle}"}


def _format(contenu: bytes):
    """Le type est déduit du contenu, pas du nom envoyé par le navigateur."""
    if contenu.startswith(b"\xff\xd8\xff"):
        return "jpg", "image/jpeg"
    if contenu.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png", "image/png"
    if contenu[:4] == b"RIFF" and contenu[8:12] == b"WEBP":
        return "webp", "image/webp"
    raise HTTPException(415, "Formats acceptés : JPEG, PNG, WebP")


@router.post("/articles/{id}/images", status_code=201)
def ajouter(id: int, fichier: UploadFile, uid=Depends(permission("catalogue", "modifier"))):
    contenu = fichier.file.read(TAILLE_MAX + 1)
    if len(contenu) > TAILLE_MAX:
        raise HTTPException(413, "Image trop volumineuse (5 Mo maximum)")
    extension, mime = _format(contenu)
    if not lire("select 1 from article where id = :i", i=id):
        raise HTTPException(404, "Article introuvable")

    chemin = f"{id}/{uuid4().hex}.{extension}"
    url, entetes = _stockage()
    r = httpx.post(f"{url}/catalogue/{chemin}", content=contenu,
                   headers=entetes | {"Content-Type": mime}, timeout=30)
    if r.is_error:
        print("Storage :", r.status_code, r.text)
        raise HTTPException(502, "Envoi vers le stockage impossible")

    try:
        with engine.begin() as c:
            image = un(c, """insert into image_article (article_id, chemin, ordre)
                values (:a, :c, (select coalesce(max(ordre), -1) + 1
                                 from image_article where article_id = :a))
                returning *""", a=id, c=chemin)
            auditer(c, uid, "image.ajouter", image["id"], {"article": id})
    except Exception:
        httpx.delete(f"{url}/catalogue/{chemin}", headers=entetes)  # pas de fichier orphelin
        raise
    return image | {"url": f"{url}/public/catalogue/{chemin}"}


@router.delete("/images/{id}", status_code=204)
def supprimer(id: int, uid=Depends(permission("catalogue", "modifier"))):
    url, entetes = _stockage()
    with engine.begin() as c:
        image = un(c, "delete from image_article where id = :i returning chemin", i=id)
        r = httpx.delete(f"{url}/catalogue/{image['chemin']}", headers=entetes, timeout=30)
        if r.is_error and r.status_code != 404:
            raise HTTPException(502, "Suppression impossible")  # annule la transaction
        auditer(c, uid, "image.supprimer", id)


@public.get("/articles/{id}/images")
def lister(id: int):
    url, _ = _stockage()
    return lire("""select i.id, :base || i.chemin as url from image_article i
        join article a on a.id = i.article_id
        where i.article_id = :a and a.statut = 'publie' order by i.ordre""",
                base=f"{url}/public/catalogue/", a=id)