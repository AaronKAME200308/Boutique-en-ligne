import { useState } from "react";
import { api, supabase } from "../api";
import { Formulaire as F, Liste, Selection } from "./Outils";
import { Titre as Entete } from "../ui";
import { occuper } from "../etats";

const A = "/admin";
const post = (p: string, b: unknown = {}) => api(A + p, "POST", b);
const put = (p: string, b: unknown) => api(A + p, "PUT", b);
const patch = (p: string, b: unknown) => api(A + p, "PATCH", b);
const MODULES = ["catalogue","stock","commandes","paiements","utilisateurs","livraison","sav","contenu","promotions","achats","finance","documents","parametres"];
const ACTIONS = ["consulter","creer","modifier","valider","annuler","exporter","administrer"];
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
        <Selection de="articles" valeur={article} changer={setArticle} />
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
        <button disabled={!article || !fichier} onClick={() =>
          occuper(() => envoyerImage(Number(article), fichier!)).then((fait) => fait && setMessage("Image envoyée"), (e) => setMessage(e.message))}>
          Envoyer l’image
        </button>
        <span role="status">{message}</span>
      </div>
      <F titre="Nouvel attribut" champs={[["nom", "Nom"]]} envoyer={(v) => post("/attributs", v)} />
      <F titre="Nouvelle valeur" champs={[["attribut", "Attribut", { de: "attributs" }], ["valeur", "Valeur"]]}
        envoyer={({ attribut, ...v }) => post(`/attributs/${attribut}/valeurs`, v)} />
      <F titre="Nouvelle variante" champs={[["article", "Article", { de: "articles" }], ["sku", "SKU"],
        ["prix_vente", "Prix", "number"], ["valeurs", "Options", { de: "valeurs", multi: true }]]}
        envoyer={({ article, valeurs = [], ...v }) =>
          post(`/articles/${article}/variantes`, { ...v, valeurs })} />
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
      <F titre="Tarif d’une zone" champs={[["zone", "Zone", { de: "zones" }], ["montant_frais", "Frais", "number"],
        ["gratuit_a_partir_de", "Gratuit dès", "number"]]} envoyer={({ zone, ...v }) => put(`/zones/${zone}/tarif`, v)} />
      <F titre="Affecter un livreur" champs={[["id", "Livraison", { de: "livraisons" }], ["livreur_id", "Livreur", { de: "livreurs" }]]}
        envoyer={({ id, ...v }) => put(`/livraisons/${id}/livreur`, v)} />
      <F titre="Encaisser un retrait" champs={[["id", "Commande à encaisser", { de: "retraits" }]]}
        envoyer={({ id }) => post(`/commandes/${id}/encaisser-retrait`)} />
      <Liste titre="Zones" path={`${A}/zones`} />
      <Liste titre="Livraisons" path={`${A}/livraisons`} />
    </>
  );
}

export function Sav() {
  const [id, setId] = useState("");
  return (
    <>
      <Titre t="SAV et avis" />
      <Liste titre="Demandes" path={`${A}/sav`} />
      <div className="mb-4"><Selection de="demandes" valeur={id} changer={setId} /></div>
      {id && <Liste titre="Détail" path={`${A}/sav/${id}`} />}
      <F titre="Décision" champs={[["id", "Demande", { de: "demandes" }],
        ["statut", "Décision", ["info_demandee", "acceptee", "refusee", "cloturee"]], ["commentaire", "Commentaire"]]}
        envoyer={({ id, ...v }) => post(`/sav/${id}/decision`, v)} />
      <F titre="Inspection d’un retour" champs={[["id", "Article retourné", { de: "lignes_sav" }], ["resultat", "Résultat", ["remis_en_stock", "rebut"]]]}
        envoyer={({ id, ...v }) => post(`/sav/lignes/${id}/inspection`, v)} />
      <F titre="Remboursement" champs={[["id", "Demande", { de: "demandes" }], ["paiement_id", "Paiement d’origine", { de: "payes" }],
        ["montant_rembourse", "Montant", "number"]]}
        envoyer={({ id, ...v }) => post(`/sav/${id}/remboursements`, { ...v, cle_idempotence: crypto.randomUUID() })} />
      <F titre="Modérer un avis" champs={[["id", "Avis", { de: "avis" }], ["statut", "Statut", ["publie", "masque"]]]}
        envoyer={({ id, ...v }) => patch(`/avis/${id}`, v)} />
      <Liste titre="Avis en attente" path={`${A}/avis`} />
    </>
  );
}

export function Promotions() {
  return (
    <>
      <Titre t="Promotions" />
      <F titre="Nouvelle promotion (sans cible : toute la boutique)" champs={[["nom", "Nom"],
        ["type_reduction", "Type", ["pourcentage", "montant"]], ["valeur", "Valeur", "number"],
        ["debut", "Début", "datetime-local"], ["fin", "Fin", "datetime-local"], ["active", "Active", "checkbox"],
        ["cumulable", "Cumulable", "checkbox"], ["articles", "Articles ciblés", { de: "articles", multi: true }], ["categories", "Catégories ciblées", { de: "categories", multi: true }]]}
        envoyer={({ articles = [], categories = [], ...v }) => post("/promotions", {
          ...v, toute_boutique: !articles.length && !categories.length,
          cibles: [...articles.map((article_id: number) => ({ article_id })), ...categories.map((categorie_id: number) => ({ categorie_id }))],
        })} />
      <F titre="Activer ou désactiver" champs={[["id", "Promotion", { de: "promotions" }], ["active", "Active", "checkbox"]]}
        envoyer={({ id, ...v }) => patch(`/promotions/${id}`, v)} />
      <F titre="Code promo" champs={[["id", "Promotion", { de: "promotions" }], ["code", "Code"],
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
      <F titre="Commande d’achat (une ligne)" champs={[["fournisseur_id", "Fournisseur", { de: "fournisseurs" }],
        ["stock_id", "Article", { de: "stocks" }], ["quantite", "Quantité", "number"], ["cout_unitaire", "Coût unitaire", "number"]]}
        envoyer={({ fournisseur_id, ...ligne }) => post("/achats", { fournisseur_id, lignes: [ligne] })} />
      <F titre="Réception" champs={[["id", "Ligne d’achat", { de: "lignes_achat" }], ["quantite", "Quantité", "number"]]}
        envoyer={({ id, ...v }) => post(`/achats/lignes/${id}/reception`, v)} />
      <F titre="Dépense" champs={[["categorie", "Catégorie"], ["montant_depense", "Montant", "number"],
        ["date_depense", "Date", "date"], ["description", "Description"]]} envoyer={(v) => post("/depenses", v)} />
      <F titre="Facture fournisseur" champs={[["id", "Achat", { de: "achats" }], ["numero", "Numéro"], ["total", "Total", "number"], ["echeance", "Échéance", "date"]]}
        envoyer={({ id, ...v }) => post(`/achats/${id}/factures`, v)} />
      <F titre="Payer un fournisseur" champs={[["id", "Facture", { de: "factures_fournisseurs" }], ["montant_paye", "Montant", "number"]]}
        envoyer={({ id, ...v }) => post(`/factures-fournisseurs/${id}/paiements`, v)} />
      <Liste titre="Factures fournisseurs" path={`${A}/factures-fournisseurs`} />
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
      <F titre="Facture d’une commande payée" champs={[["id", "Commande", { de: "commandes_payees" }]]}
        envoyer={({ id }) => post(`/commandes/${id}/facture`)} />
      <F titre="Nouveau rôle" champs={[["nom", "Nom (minuscules)"]]} envoyer={(v) => post("/roles", v)} />
      <F titre="Droits d’un rôle (remplace les précédents)" champs={[["nom", "Rôle", { de: "roles" }], ...MODULES.map((m): [string, string, string[]] => [m, m, ["consulter", "tout"]])]}
        envoyer={({ nom, ...choix }) => put(`/roles/${nom}/permissions`, Object.entries(choix).flatMap(([module, niveau]) =>
          (niveau === "tout" ? ACTIONS : ["consulter"]).map((action) => ({ module, action }))))} />
      <F titre="Reçu de paiement" champs={[["id", "Paiement", { de: "payes" }]]} envoyer={({ id }) => post(`/paiements/${id}/recu`)} />
      <F titre="Avoir" champs={[["id", "Facture", { de: "factures" }], ["montant", "Montant", "number"]]}
        envoyer={({ id, montant }) => post(`/factures/${id}/avoirs/${montant}`)} />
      <F titre="Bannière" champs={[["chemin_image", "Chemin de l’image"], ["lien", "Lien"], ["active", "Active", "checkbox"]]}
        envoyer={(v) => post("/bannieres", v)} />
      <F titre="Notification" champs={[["utilisateur_id", "Destinataire", { de: "utilisateurs" }], ["titre", "Titre"], ["message", "Message"]]}
        envoyer={(v) => post("/notifications", v)} />
      <Liste titre="Journal d’audit" path={`${A}/audit`} />
    </>
  );
}

export function Categories() {
  const champs: [string, string, any?][] = [["nom", "Nom"], ["parent_id", "Catégorie parente (facultatif)", { de: "categories" }]];
  const slug = (nom: string) => nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const corps = (v: any) => {
    if (!v.nom) throw new Error("Le nom est obligatoire");
    return { nom: v.nom, parent_id: v.parent_id ?? null, slug: slug(v.nom) };
  };
  return (
    <>
      <Titre t="Catégories" />
      <F titre="Nouvelle catégorie" champs={champs} envoyer={(v) => post("/categories", corps(v))} />
      <F titre="Modifier" champs={[["id", "Catégorie", { de: "categories" }], ...champs]}
        envoyer={({ id, ...v }) => put(`/categories/${id}`, corps(v))} />
      <F titre="Supprimer" champs={[["id", "Catégorie", { de: "categories" }]]} envoyer={({ id }) => api(`${A}/categories/${id}`, "DELETE")} />
      <F titre="Classer des articles" champs={[["categorie", "Catégorie", { de: "categories" }], ["articles", "Articles", { de: "articles", multi: true }]]}
        envoyer={async ({ categorie, articles = [] }) => {
          for (const a of articles) await api(`${A}/articles/${a}/categories/${categorie}`, "PUT");
        }} />
    </>
  );
}

export function Justificatifs() {
  const [id, setId] = useState("");
  const [liens, setLiens] = useState<string[] | null>(null);
  const [erreur, setErreur] = useState("");
  const choisir = (x: string) => {
    setId(x); setLiens(null); setErreur("");
    if (x) api<string[]>(`${A}/paiements/${x}/justificatifs`).then(setLiens, (e) => setErreur(e.message));
  };
  return (
    <>
      <Titre t="Justificatifs de paiement" />
      <Selection de="a_verifier" valeur={id} changer={choisir} />
      {erreur && <p role="alert" className="mt-3 text-brand">{erreur}</p>}
      {liens && !liens.length && <p className="mt-3 text-muted">Aucun justificatif envoyé.</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {liens?.map((l, i) => <a key={l} href={l} target="_blank" rel="noreferrer"><img src={l} alt={`Justificatif ${i + 1}`} className="rounded-2xl border border-line" /></a>)}
      </div>
    </>
  );
}
