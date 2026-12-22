from fastapi import APIRouter, Depends
from sqlalchemy import text
from ..db import engine, lire, un
from ..schemas import Strict, Nom
from pydantic import Field
from .commun import client_actif

router = APIRouter(prefix="/moi", tags=["client"])


class Profil(Strict):
    nom: Nom
    telephone: str = Field(pattern=r"^\+?[0-9 ]{8,20}$")


class Adresse(Strict):
    libelle: Nom
    destinataire: Nom
    telephone: str = Field(pattern=r"^\+?[0-9 ]{8,20}$")
    region: Nom
    ville: Nom
    quartier: Nom
    complement: str | None = Field(None, max_length=500)


class LignePanier(Strict):
    article_id: int
    variante_id: int | None = None
    quantite: int = Field(ge=1, le=100)


def ecrire(sql, **p):
    with engine.begin() as c:
        c.execute(text(sql), p)


@router.get("/profil")
def profil(uid=Depends(client_actif)):
    return lire("select nom, telephone from profil_utilisateur where id = :u", u=uid)[0]


@router.put("/profil", status_code=204)
def modifier_profil(x: Profil, uid=Depends(client_actif)):
    ecrire("update profil_utilisateur set nom = :nom, telephone = :telephone where id = :u",
           u=uid, **x.model_dump())


@router.get("/adresses")
def adresses(uid=Depends(client_actif)):
    return lire("select * from adresse where utilisateur_id = :u order by id", u=uid)


@router.post("/adresses", status_code=201)
def ajouter_adresse(x: Adresse, uid=Depends(client_actif)):
    with engine.begin() as c:
        return un(c, """insert into adresse (utilisateur_id, libelle, destinataire, telephone,
            region, ville, quartier, complement) values (:u, :libelle, :destinataire, :telephone,
            :region, :ville, :quartier, :complement) returning *""", u=uid, **x.model_dump())


@router.delete("/adresses/{id}", status_code=204)
def supprimer_adresse(id: int, uid=Depends(client_actif)):
    ecrire("delete from adresse where id = :i and utilisateur_id = :u", i=id, u=uid)


@router.get("/panier")
def panier(uid=Depends(client_actif)):
    return lire("""select l.id, l.article_id, l.variante_id, a.nom, l.quantite,
        coalesce(v.prix_vente, a.prix_vente) as prix from ligne_panier l
        join panier p on p.id = l.panier_id join article a on a.id = l.article_id
        left join variante_article v on v.id = l.variante_id
        where p.utilisateur_id = :u order by l.id""", u=uid)


@router.put("/panier", status_code=204)
def mettre_au_panier(x: LignePanier, uid=Depends(client_actif)):
    with engine.begin() as c:
        un(c, "select id from article where id = :i and statut = 'publie'", i=x.article_id)
        c.execute(text("insert into panier (utilisateur_id) values (:u) on conflict do nothing"), {"u": uid})
        c.execute(text("""insert into ligne_panier (panier_id, article_id, variante_id, quantite)
            select id, :article_id, :variante_id, :quantite from panier where utilisateur_id = :u
            on conflict (panier_id, article_id, variante_id)
            do update set quantite = excluded.quantite"""), {"u": uid, **x.model_dump()})


@router.delete("/panier/{id}", status_code=204)
def retirer_du_panier(id: int, uid=Depends(client_actif)):
    ecrire("""delete from ligne_panier l using panier p
        where l.panier_id = p.id and l.id = :i and p.utilisateur_id = :u""", i=id, u=uid)


@router.get("/favoris")
def favoris(uid=Depends(client_actif)):
    return lire("""select a.id, a.nom, a.prix_vente from favori f join article a on a.id = f.article_id
        where f.utilisateur_id = :u and a.statut = 'publie'""", u=uid)


@router.put("/favoris/{article_id}", status_code=204)
def ajouter_favori(article_id: int, uid=Depends(client_actif)):
    ecrire("insert into favori values (:u, :a) on conflict do nothing", u=uid, a=article_id)


@router.delete("/favoris/{article_id}", status_code=204)
def retirer_favori(article_id: int, uid=Depends(client_actif)):
    ecrire("delete from favori where utilisateur_id = :u and article_id = :a", u=uid, a=article_id)


@router.get("/notifications")
def notifications(uid=Depends(client_actif)):
    return lire("""select id, titre, message, lue, cree_le from notification
        where utilisateur_id = :u order by id desc limit 50""", u=uid)


@router.put("/notifications/{id}/lue", status_code=204)
def marquer_lue(id: int, uid=Depends(client_actif)):
    ecrire("update notification set lue = true where id = :i and utilisateur_id = :u", i=id, u=uid)


@router.get("/fidelite")
def fidelite(uid=Depends(client_actif)):
    return lire("""select coalesce(sum(points), 0) as solde from mouvement_point
        where client_id = :u""", u=uid)[0]


@router.get("/factures")
def factures(uid=Depends(client_actif)):
    return lire("""select f.numero, f.instantane, f.emise_le from facture f
        join commande c on c.id = f.commande_id where c.client_id = :u""", u=uid)
