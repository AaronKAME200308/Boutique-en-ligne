from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text

from ..db import auditer, engine, un
from ..securite import permission
from .gestion import Depense, Fournisseur

router = APIRouter(tags=["gestion"])


@router.put("/fournisseurs/{id}")
def modifier_fournisseur(id: int, x: Fournisseur, uid=Depends(permission("achats", "modifier"))):
    with engine.begin() as c:
        r = un(c, """update fournisseur set nom = :nom, telephone = :telephone, email = :email,
            adresse = :adresse where id = :id returning *""", id=id, **x.model_dump())
        auditer(c, uid, "fournisseur.modifier", id)
    return r


@router.delete("/fournisseurs/{id}", status_code=204)
def supprimer_fournisseur(id: int, uid=Depends(permission("achats", "modifier"))):
    with engine.begin() as c:
        un(c, "select id from fournisseur where id = :i for update", i=id)
        utilise = c.execute(text("select 1 from commande_achat where fournisseur_id = :i limit 1"), {"i": id}).first()
        sql = "update fournisseur set actif = false where id = :i" if utilise else "delete from fournisseur where id = :i"
        c.execute(text(sql), {"i": id})
        auditer(c, uid, "fournisseur.desactiver" if utilise else "fournisseur.supprimer", id)


@router.put("/depenses/{id}")
def modifier_depense(id: int, x: Depense, uid=Depends(permission("finance", "modifier"))):
    with engine.begin() as c:
        avant = un(c, "select * from depense where id = :i for update", i=id)
        r = un(c, """update depense set categorie = :categorie, montant_depense = :montant_depense,
            date_depense = :date_depense, description = :description where id = :id returning *""",
               id=id, **x.model_dump())
        auditer(c, uid, "depense.modifier", id, {"avant": avant})
    return r


@router.delete("/depenses/{id}", status_code=204)
def supprimer_depense(id: int, uid=Depends(permission("finance", "annuler"))):
    with engine.begin() as c:
        avant = un(c, "delete from depense where id = :i returning *", i=id)
        auditer(c, uid, "depense.supprimer", id, {"avant": avant})


@router.post("/achats/{id}/annuler", status_code=204)
def annuler_achat(id: int, uid=Depends(permission("achats", "annuler"))):
    with engine.begin() as c:
        a = un(c, "select statut from commande_achat where id = :i for update", i=id)
        if a["statut"] not in ("brouillon", "envoyee"):
            raise HTTPException(409, "Achat déjà réceptionné ou annulé")
        c.execute(text("update commande_achat set statut = 'annulee' where id = :i"), {"i": id})
        auditer(c, uid, "achat.annuler", id)
