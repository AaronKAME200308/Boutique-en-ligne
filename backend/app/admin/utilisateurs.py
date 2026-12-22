from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from ..db import auditer, engine, lire, un
from ..securite import permission

router = APIRouter(tags=["utilisateurs"])


@router.get("/moi")
def moi(uid=Depends(permission("utilisateurs", "consulter"))):
    return {"id": uid}


@router.get("/utilisateurs")
def lister(uid=Depends(permission("utilisateurs", "consulter"))):
    return lire("""select u.id, u.nom, u.actif,
        array_remove(array_agg(r.nom), null) as roles from profil_utilisateur u
        left join utilisateur_role ur on ur.utilisateur_id = u.id
        left join role r on r.id = ur.role_id
        group by u.id order by u.cree_le desc limit 100""")


@router.put("/utilisateurs/{cible}/roles/{role}", status_code=204)
def attribuer(cible: UUID, role: str, uid=Depends(permission("utilisateurs", "administrer"))):
    with engine.begin() as c:
        r = un(c, "select id from role where nom = :n", n=role)
        interdit_si_non_super(c, uid, role)
        c.execute(text("insert into utilisateur_role values (:u, :r) on conflict do nothing"),
                  {"u": cible, "r": r["id"]})
        auditer(c, uid, "role.attribuer", cible, {"role": role})


@router.delete("/utilisateurs/{cible}/roles/{role}", status_code=204)
def retirer(cible: UUID, role: str, uid=Depends(permission("utilisateurs", "administrer"))):
    if str(cible) == uid and role == "super_admin":
        raise HTTPException(409, "Impossible de retirer votre propre rôle super_admin")
    with engine.begin() as c:
        r = un(c, "select id from role where nom = :n", n=role)
        interdit_si_non_super(c, uid, role)
        c.execute(text("delete from utilisateur_role where utilisateur_id = :u and role_id = :r"),
                  {"u": cible, "r": r["id"]})
        auditer(c, uid, "role.retirer", cible, {"role": role})


def interdit_si_non_super(c, uid, role):
    """Empêche un employé de s'élever en privilèges."""
    ok = c.execute(text("""select 1 from utilisateur_role ur join role r on r.id = ur.role_id
        where ur.utilisateur_id = :u and r.nom = 'super_admin'"""), {"u": uid}).first()
    if not ok:
        raise HTTPException(403, "Réservé au super administrateur")
