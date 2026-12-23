from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..routes.commun import client_actif
from ..securite import permission
from .commandes import historiser, solder_reservations
from .images import TAILLE_MAX, _format, _stockage

router = APIRouter(tags=["suivi des paiements"])
client = APIRouter(prefix="/moi", tags=["justificatifs"])


def expirer_commandes() -> int:
    """Annule les commandes non payées dont la réservation a expiré. Rejouable sans risque."""
    total = 0
    with engine.begin() as c:
        ids = c.execute(text("""select c.id from commande c
            where c.statut = 'en_attente'
              and exists (select 1 from ligne_commande l join reservation_stock r
                  on r.ligne_commande_id = l.id
                  where l.commande_id = c.id and r.statut = 'active' and r.expire_le < now())
              and not exists (select 1 from paiement p
                  where p.commande_id = c.id and p.statut <> 'rejete')
            for update of c skip locked""")).scalars().all()
        for id in ids:
            # Revérifie après le verrou : un paiement a pu arriver entre-temps
            paiement = c.execute(text("""select 1 from paiement
                where commande_id = :i and statut <> 'rejete' limit 1"""), {"i": id}).first()
            if paiement:
                continue
            solder_reservations(c, id, None, sortie=False)
            c.execute(text("update commande set statut = 'expiree' where id = :i"), {"i": id})
            historiser(c, id, "commande", "en_attente", "expiree", None)
            total += 1
    return total


@router.post("/maintenance/expirer")
def expirer(uid=Depends(permission("commandes", "modifier"))):
    return {"commandes_expirees": expirer_commandes()}


@client.post("/paiements/{id}/justificatif", status_code=201)
def envoyer(id: int, fichier: UploadFile, uid=Depends(client_actif)):
    contenu = fichier.file.read(TAILLE_MAX + 1)
    if len(contenu) > TAILLE_MAX:
        raise HTTPException(413, "Fichier trop volumineux (5 Mo maximum)")
    extension, mime = _format(contenu)
    url, entetes = _stockage()
    with engine.begin() as c:
        # Le paiement doit appartenir au client et attendre une vérification
        un(c, """select p.id from paiement p join commande c on c.id = p.commande_id
            where p.id = :i and c.client_id = :u and p.statut = 'en_attente'
            for update of p""", i=id, u=uid)
        nombre = un(c, "select count(*) as n from preuve_paiement where paiement_id = :i", i=id)["n"]
        if nombre >= 3:
            raise HTTPException(409, "3 justificatifs maximum")
        chemin = f"{uid}/{uuid4().hex}.{extension}"
        r = httpx.post(f"{url}/justificatifs/{chemin}", content=contenu,
                       headers=entetes | {"Content-Type": mime}, timeout=30)
        if r.is_error:
            raise HTTPException(502, "Envoi impossible")
        c.execute(text("insert into preuve_paiement (paiement_id, chemin) values (:i, :c)"),
                  {"i": id, "c": chemin})
    return {"message": "Justificatif reçu, en attente de vérification"}


@router.get("/paiements/{id}/justificatifs")
def consulter(id: int, uid=Depends(permission("paiements", "consulter"))):
    url, entetes = _stockage()
    base = url.removesuffix("/object")
    liens = []
    for p in lire("select chemin from preuve_paiement where paiement_id = :i", i=id):
        r = httpx.post(f"{url}/sign/justificatifs/{p['chemin']}",
                       json={"expiresIn": 300}, headers=entetes, timeout=15)
        if r.is_error:
            raise HTTPException(502, "Lien indisponible")
        liens.append(base + r.json()["signedURL"])  # valable 5 minutes
    with engine.begin() as c:
        auditer(c, uid, "justificatif.consulter", id)
    return liens


if __name__ == "__main__":  # python -m app.admin.paiements_suivi
    print(expirer_commandes(), "commande(s) expirée(s)")
