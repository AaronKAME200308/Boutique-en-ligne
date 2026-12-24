from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..schemas import Strict, Nom
from ..securite import permission
from .complements import Banniere
from .utilisateurs import interdit_si_non_super

router = APIRouter(tags=["reglages"])


class TaxeModif(Strict):
    nom: Nom
    taux: float = Field(ge=0, le=100)
    debut: date
    fin: date | None = None


def agir(uid, operation, ref, sql, **p):
    with engine.begin() as c:
        un(c, sql, **p)
        auditer(c, uid, operation, ref)


@router.get("/parametres")
def parametres(uid=Depends(permission("parametres", "consulter"))):
    return lire("select * from parametre_boutique order by cle")


@router.delete("/parametres/{cle}", status_code=204)
def effacer(cle: str, uid=Depends(permission("parametres", "modifier"))):
    agir(uid, "parametre.effacer", cle, "delete from parametre_boutique where cle = :c returning cle", c=cle)


@router.get("/pages")
def pages(uid=Depends(permission("contenu", "consulter"))):
    return lire("select * from page_contenu order by titre")


@router.delete("/pages/{id}", status_code=204)
def supprimer_page(id: int, uid=Depends(permission("contenu", "modifier"))):
    agir(uid, "page.supprimer", id, "delete from page_contenu where id = :i returning id", i=id)


@router.get("/bannieres")
def bannieres(uid=Depends(permission("contenu", "consulter"))):
    return lire("select * from banniere order by ordre, id")


@router.put("/bannieres/{id}", status_code=204)
def modifier_banniere(id: int, x: Banniere, uid=Depends(permission("contenu", "modifier"))):
    agir(uid, "banniere.modifier", id, """update banniere set chemin_image = :chemin_image, lien = :lien,
        active = :active, ordre = :ordre where id = :id returning id""", id=id, **x.model_dump())


@router.delete("/bannieres/{id}", status_code=204)
def supprimer_banniere(id: int, uid=Depends(permission("contenu", "modifier"))):
    agir(uid, "banniere.supprimer", id, "delete from banniere where id = :i returning id", i=id)


@router.get("/taxes")
def taxes(uid=Depends(permission("parametres", "consulter"))):
    return lire("select * from taxe order by id desc")


@router.put("/taxes/{id}", status_code=204)
def modifier_taxe(id: int, x: TaxeModif, uid=Depends(permission("parametres", "modifier"))):
    # Les commandes passées gardent leurs montants. Une date de fin désactive la taxe.
    agir(uid, "taxe.modifier", id, """update taxe set nom = :nom, taux = :taux, debut = :debut, fin = :fin
        where id = :id returning id""", id=id, **x.model_dump())


@router.get("/fidelite")
def fidelite(uid=Depends(permission("parametres", "consulter"))):
    return lire("select * from programme_fidelite order by id desc limit 1")


@router.get("/roles")
def roles(uid=Depends(permission("utilisateurs", "consulter"))):
    return lire("""select r.id, r.nom,
        (select count(*) from utilisateur_role where role_id = r.id) as membres,
        array(select p.module || ':' || p.action from role_permission x
              join permission p on p.id = x.permission_id where x.role_id = r.id) as droits
        from role r order by r.id""")


@router.delete("/roles/{id}", status_code=204)
def supprimer_role(id: int, uid=Depends(permission("utilisateurs", "administrer"))):
    with engine.begin() as c:
        r = un(c, "select nom from role where id = :i for update", i=id)
        interdit_si_non_super(c, uid, r["nom"])
        if r["nom"] in ("super_admin", "employe", "livreur", "client"):
            raise HTTPException(409, "Ce rôle de base ne peut pas être supprimé")
        if c.execute(text("select 1 from utilisateur_role where role_id = :i limit 1"), {"i": id}).first():
            raise HTTPException(409, "Retirez d'abord ce rôle aux utilisateurs")
        c.execute(text("delete from role where id = :i"), {"i": id})
        auditer(c, uid, "role.supprimer", id)
