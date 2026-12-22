from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from ..db import auditer, engine, lire, un
from ..schemas import Strict
from .commun import client_actif

router = APIRouter(prefix="/livreur", tags=["livreur"])


def livreur(uid: str = Depends(client_actif)) -> str:
    if not lire("""select 1 from utilisateur_role ur join role r on r.id = ur.role_id
            where ur.utilisateur_id = :u and r.nom = 'livreur'""", u=uid):
        raise HTTPException(403, "Accès refusé")
    return uid


class Etat(Strict):
    statut: Literal["en_route", "remise", "echec"]


@router.get("/missions")
def missions(uid=Depends(livreur)):
    return lire("""select l.id, l.statut, c.adresse_instantane, c.total, c.statut_paiement
        from livraison l join commande c on c.id = l.commande_id
        join affectation_livreur a on a.livraison_id = l.id
        where a.livreur_id = :u and a.termine_le is null""", u=uid)


@router.patch("/missions/{id}")
def avancer(id: int, x: Etat, uid=Depends(livreur)):
    with engine.begin() as c:
        m = un(c, """select l.statut, l.commande_id, c.statut as cmd from livraison l
            join affectation_livreur a on a.livraison_id = l.id
            join commande c on c.id = l.commande_id
            where l.id = :i and a.livreur_id = :u and a.termine_le is null for update of l""", i=id, u=uid)
        permis = {"affectee": {"en_route"}, "en_route": {"remise", "echec"}}
        if x.statut not in permis.get(m["statut"], set()) or m["cmd"] in ("annulee", "expiree"):
            raise HTTPException(409, "Transition interdite")
        p = {"s": x.statut, "i": id, "u": uid, "c": m["commande_id"]}
        c.execute(text("update livraison set statut = :s where id = :i"), p)
        if x.statut == "remise":
            c.execute(text("""insert into confirmation_reception (commande_id, auteur_id, role_auteur)
                values (:c, :u, 'livreur') on conflict do nothing"""), p)
        if x.statut in ("remise", "echec"):
            c.execute(text("""update affectation_livreur set termine_le = now()
                where livraison_id = :i and livreur_id = :u and termine_le is null"""), p)
        auditer(c, uid, "livraison.statut", id, x.model_dump())
    return {"id": id, "statut": x.statut}
