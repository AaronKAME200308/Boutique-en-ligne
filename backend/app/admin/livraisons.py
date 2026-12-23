from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..schemas import Montant, Nom, Strict
from ..securite import permission
from .commandes import historiser, solder_reservations

router = APIRouter(tags=["livraison"])


class Zone(Strict):
    nom: Nom
    active: bool = True


class Tarif(Strict):
    montant_frais: Montant
    gratuit_a_partir_de: Montant | None = None


class Affectation(Strict):
    livreur_id: UUID


@router.get("/zones")
def lister_zones(uid=Depends(permission("livraison", "consulter"))):
    return lire("""select z.*, t.montant_frais, t.gratuit_a_partir_de from zone_livraison z
        left join tarif_livraison t on t.zone_id = z.id order by z.nom""")


@router.post("/zones", status_code=201)
def creer_zone(x: Zone, uid=Depends(permission("livraison", "creer"))):
    with engine.begin() as c:
        r = un(c, "insert into zone_livraison (nom, active) values (:nom, :active) returning *",
               **x.model_dump())
        auditer(c, uid, "zone.creer", r["id"])
    return r


@router.put("/zones/{id}")
def modifier_zone(id: int, x: Zone, uid=Depends(permission("livraison", "modifier"))):
    with engine.begin() as c:
        r = un(c, "update zone_livraison set nom = :nom, active = :active where id = :id returning *",
               id=id, **x.model_dump())
        auditer(c, uid, "zone.modifier", id, x.model_dump())
    return r


@router.put("/zones/{id}/tarif", status_code=204)
def definir_tarif(id: int, x: Tarif, uid=Depends(permission("livraison", "modifier"))):
    with engine.begin() as c:
        un(c, "select id from zone_livraison where id = :i for update", i=id)
        c.execute(text("delete from tarif_livraison where zone_id = :i"), {"i": id})
        c.execute(text("""insert into tarif_livraison (zone_id, montant_frais, gratuit_a_partir_de)
            values (:i, :montant_frais, :gratuit_a_partir_de)"""), {"i": id, **x.model_dump()})
        auditer(c, uid, "tarif.definir", id, x.model_dump())


@router.get("/livraisons")
def lister_livraisons(uid=Depends(permission("livraison", "consulter"))):
    return lire("""select l.*, c.adresse_instantane, c.statut as statut_commande, a.livreur_id
        from livraison l join commande c on c.id = l.commande_id
        left join affectation_livreur a on a.livraison_id = l.id and a.termine_le is null
        order by l.id desc limit 100""")


@router.put("/livraisons/{id}/livreur", status_code=204)
def affecter(id: int, x: Affectation, uid=Depends(permission("livraison", "modifier"))):
    with engine.begin() as c:
        liv = un(c, """select l.statut, c.statut as commande from livraison l
            join commande c on c.id = l.commande_id where l.id = :i for update of l""", i=id)
        if liv["statut"] not in ("a_preparer", "affectee", "echec") \
                or liv["commande"] not in ("confirmee", "en_preparation"):
            raise HTTPException(409, "Affectation impossible à ce stade")
        un(c, """select u.id from profil_utilisateur u
            join utilisateur_role ur on ur.utilisateur_id = u.id
            join role r on r.id = ur.role_id
            where u.id = :u and u.actif and r.nom = 'livreur'""", u=x.livreur_id)
        p = {"i": id, "u": x.livreur_id}
        c.execute(text("""update affectation_livreur set termine_le = now()
            where livraison_id = :i and termine_le is null"""), p)
        c.execute(text("insert into affectation_livreur (livraison_id, livreur_id) values (:i, :u)"), p)
        c.execute(text("update livraison set statut = 'affectee' where id = :i"), p)
        auditer(c, uid, "livraison.affecter", id, x.model_dump())


@router.post("/commandes/{id}/encaisser-retrait", status_code=201)
def encaisser(id: int, uid=Depends(permission("paiements", "valider"))):
    with engine.begin() as c:
        cmd = un(c, "select * from commande where id = :i for update", i=id)
        if cmd["mode_reception"] != "retrait" or cmd["statut_paiement"] == "paye" \
                or cmd["statut"] in ("annulee", "expiree"):
            raise HTTPException(409, "Encaissement impossible")
        deja = un(c, """select coalesce(sum(montant_paye), 0) as t from paiement
            where commande_id = :i and statut = 'confirme'""", i=id)["t"]
        reste = cmd["total"] - deja
        if reste <= 0:
            raise HTTPException(409, "Rien à encaisser")
        r = un(c, """insert into paiement (commande_id, methode, montant_paye, statut,
            cle_idempotence, verifie_par, verifie_le)
            values (:i, 'retrait', :m, 'confirme', :k, :u, now()) returning id, montant_paye""",
               i=id, m=reste, k=uuid4(), u=uid)
        c.execute(text("""update commande set statut_paiement = 'paye',
            statut = case when statut = 'en_attente' then 'confirmee' else statut end
            where id = :i"""), {"i": id})
        solder_reservations(c, id, uid, sortie=True)
        historiser(c, id, "paiement", cmd["statut_paiement"], "paye", uid)
        auditer(c, uid, "paiement.retrait", r["id"], {"commande": id})
    return r
