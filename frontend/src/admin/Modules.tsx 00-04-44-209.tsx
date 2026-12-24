import { useState } from "react";
import { api, supabase } from "../api";
import { Formulaire as F, Liste } from "./Outils";
import { Titre as Entete } from "../ui";
import { occuper } from "../etats";

const A = "/admin";
const post = (p: string, b: unknown = {}) => api(A + p, "POST", b);
const put = (p: string, b: unknown) => api(A + p, "PUT", b);
const patch = (p: string, b: unknown) => api(A + p, "PATCH", b);
const Titre = ({ t }: { t: string }) => <Entete>{t}</Entete>;

async function envoyerImage(id: number, fichier: File) {
  const { data } = await supabase.auth.getSession();
  const corps = new FormData();
  corps.append("fichier", fichier);
  const base = import.meta.env.VITE_API_URL || "http://localhost:8000";
  const r = await fetch(`${base}/api/v1/admin/articles/${id}/images`, {
    method: "POST", body: corps, headers: { Authorization: `Bearer ${data.session?.access_token}` },
  });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.detail ?? "Envoi impossible");
}

export function Declinaisons() {
  const [article, setArticle] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  return (
    <>
      <Titre t="Images et variantes" />
      <div className="card mb-5 grid items-center gap-3 sm:grid-cols-3">
        <input type="number" placeholder="ID de l’article" value={article} onChange={(e) => setArticle(e.target.value)} />
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
        <button disabled={!article || !fichier} onClick={() =>
          occuper(() => envoyerImage(Number(article), fichier!)).then((fait) => fait && setMessage("Image envoyée"), (e) => setMessage(e.message))}>
          Envoyer l’image
        </button>
        <span role="status">{message}</span>
      </div>
      <F titre="Nouvel attribut" champs={[["nom", "Nom"]]} envoyer={(v) => post("/attributs", v)} />
      <F titre="Nouvelle valeur" champs={[["attribut", "ID attribut", "number"], ["valeur", "Valeur"]]}
        envoyer={({ attribut, ...v }) => post(`/attributs/${attribut}/valeurs`, v)} />
      <F titre="Nouvelle variante" champs={[["article", "ID article", "number"], ["sku", "SKU"],
        ["prix_vente", "Prix", "number"], ["valeurs", "ID des valeurs (ex. 1,3)"]]}
        envoyer={({ article, valeurs = "", ...v }) =>
          post(`/articles/${article}/variantes`, { ...v, valeurs: valeurs.split(",").map(Number) })} />
      <Liste titre="Attributs" path={`${A}/attributs`} />
      {article && <Liste titre="Variantes de l’article" path={`${A}/articles/${article}/variantes`} />}
    </>
  );
}

export function Livraisons() {
  return (
    <>
      <Titre t="Livraisons" />
      <F titre="Nouvelle zone" champs={[["nom", "Nom"]]} envoyer={(v) => post("/zones", v)} />
      <F titre="Tarif d’une zone" champs={[["zone", "ID zone", "number"], ["montant_frais", "Frais", "number"],
        ["gratuit_a_partir_de", "Gratuit dès", "number"]]} envoyer={({ zone, ...v }) => put(`/zones/${zone}/tarif`, v)} />
      <F titre="Affecter un livreur" champs={[["id", "ID livraison", "number"], ["livreur_id", "Identifiant complet du livreur"]]}
        envoyer={({ id, ...v }) => put(`/livraisons/${id}/livreur`, v)} />
      <F titre="Encaisser un retrait" champs={[["id", "N° commande", "number"]]}
        envoyer={({ id }) => post(`/commandes/${id}/encaisser-retrait`)} />
      <Liste titre="Zones" path={`${A}/zones`} />
      <Liste titre="Livraisons" path={`${A}/livraisons`} />
      <Liste titre="Utilisateurs (identifiants)" path={`${A}/utilisateurs`} />
    </>
  );
}

export function Sav() {
  const [id, setId] = useState("");
  return (
    <>
      <Titre t="SAV et avis" />
      <Liste titre="Demandes" path={`${A}/sav`} />
      <input type="number" placeholder="ID d’une demande" value={id} onChange={(e) => setId(e.target.value)} />
      {id && <Liste titre="Détail" path={`${A}/sav/${id}`} />}
      <F titre="Décision" champs={[["id", "ID demande", "number"],
        ["statut", "Décision", ["info_demandee", "acceptee", "refusee", "cloturee"]], ["commentaire", "Commentaire"]]}
        envoyer={({ id, ...v }) => post(`/sav/${id}/decision`, v)} />
      <F titre="Inspection d’un retour" champs={[["id", "ID ligne", "number"], ["resultat", "Résultat", ["remis_en_stock", "rebut"]]]}
        envoyer={({ id, ...v }) => post(`/sav/lignes/${id}/inspection`, v)} />
      <F titre="Remboursement" champs={[["id", "ID demande", "number"], ["paiement_id", "ID paiement", "number"],
        ["montant_rembourse", "Montant", "number"]]}
        envoyer={({ id, ...v }) => post(`/sav/${id}/remboursements`, { ...v, cle_idempotence: crypto.randomUUID() })} />
      <F titre="Modérer un avis" champs={[["id", "ID avis", "number"], ["statut", "Statut", ["publie", "masque"]]]}
        envoyer={({ id, ...v }) => patch(`/avis/${id}`, v)} />
      <Liste titre="Avis en attente" path={`${A}/avis`} />
    </>
  );
}

export function Promotions() {
  return (
    <>
      <Titre t="Promotions" />
      <F titre="Nouvelle promotion (toute la boutique)" champs={[["nom", "Nom"],
        ["type_reduction", "Type", ["pourcentage", "montant"]], ["valeur", "Valeur", "number"],
        ["debut", "Début", "datetime-local"], ["fin", "Fin", "datetime-local"], ["active", "Active", "checkbox"],
        ["cumulable", "Cumulable", "checkbox"]]} envoyer={(v) => post("/promotions", { ...v, toute_boutique: true })} />
      <F titre="Activer ou désactiver" champs={[["id", "ID", "number"], ["active", "Active", "checkbox"]]}
        envoyer={({ id, ...v }) => patch(`/promotions/${id}`, v)} />
      <F titre="Code promo" champs={[["id", "ID promotion", "number"], ["code", "Code"],
        ["limite_totale", "Limite totale", "number"], ["limite_par_client", "Par client", "number"],
        ["minimum_commande", "Minimum", "number"]]} envoyer={({ id, ...v }) => post(`/promotions/${id}/codes`, v)} />
      <Liste titre="Promotions" path={`${A}/promotions`} />
    </>
  );
}

export function Gestion() {
  const annee = new Date().getFullYear();
  const [p, setP] = useState({ debut: `${annee}-01-01`, fin: `${annee}-12-31` });
  return (
    <>
      <Titre t="Gestion" />
      {(["debut", "fin"] as const).map((k) => (
        <input key={k} type="date" aria-label={k} value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} />
      ))}
      {p.debut && p.fin && <Liste titre="Finances (FCFA)" path={`${A}/finances?debut=${p.debut}&fin=${p.fin}`} />}
      <F titre="Nouveau fournisseur" champs={[["nom", "Nom"], ["telephone", "Téléphone"]]} envoyer={(v) => post("/fournisseurs", v)} />
      <F titre="Commande d’achat (une ligne)" champs={[["fournisseur_id", "ID fournisseur", "number"],
        ["stock_id", "ID stock", "number"], ["quantite", "Quantité", "number"], ["cout_unitaire", "Coût unitaire", "number"]]}
        envoyer={({ fournisseur_id, ...ligne }) => post("/achats", { fournisseur_id, lignes: [ligne] })} />
      <F titre="Réception" champs={[["id", "ID ligne d’achat", "number"], ["quantite", "Quantité", "number"]]}
        envoyer={({ id, ...v }) => post(`/achats/lignes/${id}/reception`, v)} />
      <F titre="Dépense" champs={[["categorie", "Catégorie"], ["montant_depense", "Montant", "number"],
        ["date_depense", "Date", "date"], ["description", "Description"]]} envoyer={(v) => post("/depenses", v)} />
      <Liste titre="Fournisseurs" path={`${A}/fournisseurs`} />
      <Liste titre="Achats" path={`${A}/achats`} />
      <Liste titre="Dépenses" path={`${A}/depenses`} />
    </>
  );
}

export function Reglages() {
  return (
    <>
      <Titre t="Réglages et documents" />
      <F titre="Paramètre public (numéro Mobile Money, contact…)" champs={[["cle", "Clé"], ["valeur", "Valeur"]]}
        envoyer={({ cle, valeur }) => put(`/parametres/${encodeURIComponent(cle)}`, { valeur, public: true })} />
      <F titre="Page de contenu" champs={[["slug", "Adresse (ex. faq)"], ["titre", "Titre"], ["contenu", "Contenu"],
        ["publiee", "Publiée", "checkbox"]]} envoyer={({ slug, ...v }) => put(`/pages/${encodeURIComponent(slug)}`, v)} />
      <F titre="Taxe (prix hors taxes)" champs={[["nom", "Nom"], ["taux", "Taux %", "number"], ["debut", "Début", "date"]]}
        envoyer={(v) => post("/taxes", v)} />
      <F titre="Fidélité" champs={[["fcfa_par_point", "FCFA par point", "number"], ["valeur_point", "Valeur du point", "number"],
        ["actif", "Actif", "checkbox"]]} envoyer={(v) => put("/fidelite", v)} />
      <F titre="Facture d’une commande payée" champs={[["id", "N° commande", "number"]]}
        envoyer={({ id }) => post(`/commandes/${id}/facture`)} />
      <F titre="Nouveau rôle" champs={[["nom", "Nom (minuscules)"]]} envoyer={(v) => post("/roles", v)} />
      <Liste titre="Journal d’audit" path={`${A}/audit`} />
    </>
  );
}
