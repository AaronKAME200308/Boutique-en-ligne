from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text

from ..db import auditer, engine, lire, un
from ..schemas import Categorie
from ..securite import permission, utilisateur

router = APIRouter(tags=["options"])

# type: (module requis, requête renvoyant id et label)
S = {
 "articles": ("catalogue", "select id, nom || ' (' || reference || ')' as label from article order by nom"),
 "categories": ("catalogue", "select id, nom as label from categorie order by nom"),
 "attributs": ("catalogue", "select id, nom as label from attribut order by nom"),
 "valeurs": ("catalogue", "select v.id, a.nom || ' : ' || v.valeur as label from valeur_attribut v join attribut a on a.id = v.attribut_id order by 2"),
 "declinaisons": ("stock", "select a.id || ':0' as id, a.nom as label from article a where not exists (select 1 from variante_article v where v.article_id = a.id) union all select a.id || ':' || v.id, a.nom || ' / ' || v.sku from variante_article v join article a on a.id = v.article_id order by 2"),
 "stocks": ("stock", "select s.id, a.nom || coalesce(' / ' || v.sku, '') as label from stock s join article a on a.id = s.article_id left join variante_article v on v.id = s.variante_id order by 2"),
 "zones": ("livraison", "select id, nom as label from zone_livraison order by nom"),
 "livraisons": ("livraison", "select l.id, 'Commande ' || l.commande_id || ' · ' || coalesce(c.adresse_instantane->>'quartier', '') as label from livraison l join commande c on c.id = l.commande_id where l.statut <> 'remise' order by l.id desc"),
 "livreurs": ("livraison", "select u.id, coalesce(u.nom, a.email) as label from profil_utilisateur u join auth.users a on a.id = u.id join utilisateur_role x on x.utilisateur_id = u.id join role r on r.id = x.role_id where r.nom = 'livreur'"),
 "retraits": ("paiements", "select id, 'Commande ' || id || ' · ' || total || ' FCFA' as label from commande where mode_reception = 'retrait' and statut_paiement <> 'paye' and statut not in ('annulee','expiree') order by id desc"),
 "a_verifier": ("paiements", "select id, 'Commande ' || commande_id || ' · ' || coalesce(reference, '') as label from paiement where statut = 'en_attente' order by id"),
 "payes": ("paiements", "select id, 'Commande ' || commande_id || ' · ' || montant_paye || ' FCFA' as label from paiement where statut = 'confirme' order by id desc"),
 "demandes": ("sav", "select id, 'Demande ' || id || ' · commande ' || commande_id || ' · ' || type as label from demande_sav where statut <> 'cloturee' order by id desc"),
 "lignes_sav": ("sav", "select l.id, 'Demande ' || l.demande_id || ' · ' || c.designation as label from ligne_demande_sav l join ligne_commande c on c.id = l.ligne_commande_id where l.inspection is null order by l.id desc"),
 "avis": ("contenu", "select v.id, a.nom || ' · ' || v.note || '/5' as label from avis v join article a on a.id = v.article_id order by v.id desc"),
 "promotions": ("promotions", "select id, nom as label from promotion order by id desc"),
 "fournisseurs": ("achats", "select id, nom as label from fournisseur where actif order by nom"),
 "achats": ("achats", "select c.id, 'Achat ' || c.id || ' · ' || f.nom as label from commande_achat c join fournisseur f on f.id = c.fournisseur_id order by c.id desc"),
 "lignes_achat": ("achats", "select l.id, 'Achat ' || l.commande_achat_id || ' · ' || a.nom || ' × ' || l.quantite as label from ligne_commande_achat l join stock s on s.id = l.stock_id join article a on a.id = s.article_id order by l.id desc"),
 "factures_fournisseurs": ("finance", "select id, numero || ' · ' || total || ' FCFA' as label from facture_fournisseur order by id desc"),
 "commandes_payees": ("documents", "select id, 'Commande ' || id || ' · ' || total || ' FCFA' as label from commande where statut_paiement = 'paye' order by id desc"),
 "factures": ("documents", "select id, 'Facture ' || numero as label from facture order by id desc"),
 "utilisateurs": ("utilisateurs", "select u.id, coalesce(u.nom || ' · ', '') || a.email as label from profil_utilisateur u join auth.users a on a.id = u.id order by 2"),
 "roles": ("utilisateurs", "select nom as id, nom as label from role where nom not in ('super_admin','client') order by nom"),
}


@router.get("/options/{type}")
def options(type: str, uid: str = Depends(utilisateur)):
    if type not in S:
        raise HTTPException(404, "Liste inconnue")
    module, sql = S[type]
    permission(module, "consulter")(uid)
    return lire(sql + " limit 500")


@router.put("/categories/{id}")
def modifier_categorie(id: int, x: Categorie, uid=Depends(permission("catalogue", "modifier"))):
    with engine.begin() as c:
        boucle = c.execute(text("""with recursive d as (select id from categorie where id = :i
            union select k.id from categorie k join d on k.parent_id = d.id)
            select 1 from d where id = :p"""), {"i": id, "p": x.parent_id}).first()
        if boucle:
            raise HTTPException(409, "Une catégorie ne peut pas être sa propre descendante")
        r = un(c, """update categorie set nom = :nom, slug = :slug, parent_id = :parent_id
            where id = :id returning *""", id=id, **x.model_dump())
        auditer(c, uid, "categorie.modifier", id)
    return r


@router.delete("/categories/{id}", status_code=204)
def supprimer_categorie(id: int, uid=Depends(permission("catalogue", "modifier"))):
    with engine.begin() as c:
        un(c, "delete from categorie where id = :i returning id", i=id)
        auditer(c, uid, "categorie.supprimer", id)
