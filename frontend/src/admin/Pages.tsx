import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { api } from "../api";
import { useAgir } from "./Layout";
import { Champ, Choix, fcfa, Statut, Titre, Vide } from "../ui";
import { Squelettes } from "../etats";
import { Selection } from "./Outils";

function useListe(path: string) {
  const agir = useAgir();
  const [liste, setListe] = useState<any[]>([]);
  const charger = useCallback(async () => setListe(await api<any[]>(path)), [path]);
  const [attente, setAttente] = useState(true);
  useEffect(() => { agir(charger).finally(() => setAttente(false)); }, [agir, charger]);
  return { agir, liste, charger, attente };
}

function Table({ entetes, lignes, attente }: { entetes: string[]; lignes: ReactNode[][]; attente: boolean }) {
  if (attente) return <Squelettes forme="h-12" />;
  if (!lignes.length) return <Vide>Rien à afficher.</Vide>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full text-left text-sm tabular-nums">
        <thead className="border-b border-ink">
          <tr>{entetes.map((e) => <th key={e} className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wider">{e}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {lignes.map((l, i) => (
            <tr key={i} className="transition-colors hover:bg-neutral-50">
              {l.map((c, j) => <td key={j} className="whitespace-nowrap px-4 py-3">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Accueil() {
  const paiements = useListe("/admin/paiements/a-verifier").liste;
  const stocks = useListe("/admin/stocks").liste;
  const commandes = useListe("/admin/commandes").liste;
  const cartes = [
    ["paiements", "Paiements à vérifier", paiements.length],
    ["stocks", "Stocks faibles (5 ou moins)", stocks.filter((s) => s.quantite_disponible <= 5).length],
    ["commandes", "Commandes récentes en attente", commandes.filter((c) => c.statut === "en_attente").length],
  ] as const;
  return (
    <>
      <Titre sous="Ce qui demande votre attention">À traiter</Titre>
      <div className="grid gap-5 sm:grid-cols-3">
        {cartes.map(([to, nom, n]) => (
          <Link key={to} to={to} className="card transition hover:-translate-y-1 hover:border-brand hover:shadow-xl hover:shadow-black/5">
            <p className={`text-5xl font-extrabold tabular-nums ${n ? "text-brand" : "text-ink"}`}>{n}</p>
            <p className="mt-2 text-sm font-semibold text-muted">{nom}</p>
          </Link>
        ))}
      </div>
    </>
  );
}

const vide = { id: 0, reference: "", nom: "", prix_vente: "", prix_achat: "", statut: "brouillon" };

export function Articles() {
  const { attente, agir, liste, charger } = useListe("/admin/articles");
  const [f, setF] = useState(vide);
  const champ = (k: "reference" | "nom" | "prix_vente" | "prix_achat", label: string, type = "text") => (
    <Champ label={label} type={type} value={f[k]}
      disabled={k === "reference" && f.id > 0} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
  );
  const enregistrer = () => agir(async () => {
    if (!f.nom || f.prix_vente === "") throw new Error("Nom et prix de vente obligatoires");
    const corps = {
      nom: f.nom, statut: f.statut, prix_vente: Number(f.prix_vente),
      prix_achat: f.prix_achat === "" ? null : Number(f.prix_achat),
    };
    if (f.id) await api(`/admin/articles/${f.id}`, "PATCH", corps);
    else await api("/admin/articles", "POST", { ...corps, reference: f.reference });
    setF(vide);
    await charger();
  }, "Article enregistré");

  return (
    <>
      <Titre>Articles</Titre>
      <form className="card mb-6" onSubmit={(e) => { e.preventDefault(); enregistrer(); }}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {champ("reference", "Référence")}{champ("nom", "Nom")}
          {champ("prix_vente", "Prix de vente", "number")}{champ("prix_achat", "Prix d’achat", "number")}
          <Choix label="Statut" value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}>
            <option value="brouillon">Brouillon</option>
            <option value="publie">Publié</option>
            <option value="archive">Archivé</option>
          </Choix>
        </div>
        <div className="mt-5 flex gap-2">
          <button type="submit" className="btn-primary">{f.id ? "Enregistrer" : "Créer l’article"}</button>
          {f.id > 0 && <button type="button" onClick={() => setF(vide)}>Annuler</button>}
        </div>
      </form>
      <Table attente={attente} entetes={["ID", "Référence", "Nom", "Prix", "Statut", ""]}
        lignes={liste.map((a) => [a.id, a.reference, a.nom, fcfa(a.prix_vente), <Statut valeur={a.statut} />,
          <button key="m" onClick={() => setF({ ...a, prix_achat: a.prix_achat ?? "" })}>Modifier</button>])} />
      <p className="mt-2 text-sm text-muted">Les 20 articles les plus récents.</p>
    </>
  );
}

export function Stocks() {
  const { attente, agir, liste, charger } = useListe("/admin/stocks");
  const [f, setF] = useState({ article: "", delta: "", motif: "" });
  const champ = (k: keyof typeof f, label: string, type = "number") => (
    <Champ label={label} type={type} value={f[k]}
      onChange={(e) => setF({ ...f, [k]: e.target.value })} />
  );
  return (
    <>
      <Titre>Stocks</Titre>
      <form className="card mb-6 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => {
        e.preventDefault();
        agir(async () => {
          await api("/admin/stocks/ajustements", "POST",
            { article_id: Number(f.article.split(":")[0]), variante_id: Number(f.article.split(":")[1]) || null, delta: Number(f.delta), motif: f.motif });
          setF({ article: "", delta: "", motif: "" });
          await charger();
        }, "Stock ajusté");
      }}>
        <label className="block text-sm font-semibold">Article<Selection de="declinaisons" valeur={f.article} changer={(article) => setF({ ...f, article })} /></label>{champ("delta", "Quantité (+ ou −)")}{champ("motif", "Motif", "text")}
        <button type="submit" className="btn-primary">Ajuster le stock</button>
      </form>
      <Table attente={attente} entetes={["Article", "Physique", "Réservé", "Disponible"]}
        lignes={liste.map((s) => [`${s.article_id}. ${s.nom}`, s.quantite_physique, s.quantite_reservee,
          s.quantite_disponible <= 5
            ? <span className="font-bold text-brand">{s.quantite_disponible} · faible</span> : s.quantite_disponible])} />
    </>
  );
}

const suite: Record<string, [string, string][]> = {
  en_attente: [["annulee", "Annuler"]],
  confirmee: [["en_preparation", "Préparer"], ["annulee", "Annuler"]],
  en_preparation: [["terminee", "Terminer"], ["annulee", "Annuler"]],
};

export function Commandes() {
  const { attente, agir, liste, charger } = useListe("/admin/commandes");
  const changer = (id: number, statut: string) => agir(async () => {
    await api(`/admin/commandes/${id}/statut`, "PATCH", { statut });
    await charger();
  }, "Commande mise à jour");
  return (
    <>
      <Titre>Commandes</Titre>
      <Table attente={attente} entetes={["N°", "Total", "Statut", "Paiement", "Actions"]}
        lignes={liste.map((c) => [c.id, fcfa(c.total), <Statut valeur={c.statut} />, <Statut valeur={c.statut_paiement} />,
          <div className="flex gap-2">{(suite[c.statut] ?? []).map(([s, nom]) =>
            <button key={s} className={s === "annulee" ? "btn-danger" : "btn-primary"} onClick={() => changer(c.id, s)}>{nom}</button>)}</div>])} />
    </>
  );
}

export function Paiements() {
  const { attente, agir, liste, charger } = useListe("/admin/paiements/a-verifier");
  const decider = (id: number, decision: string) => agir(async () => {
    await api(`/admin/paiements/${id}/decision`, "POST", { decision });
    await charger();
  }, "Paiement traité");
  return (
    <>
      <Titre>Paiements à vérifier</Titre>
      <Table attente={attente} entetes={["Commande", "Montant", "Numéro", "Référence", "Décision"]}
        lignes={liste.map((p) => [p.commande_id, fcfa(p.montant_paye), p.numero_payeur, p.reference,
          <div className="flex gap-2"><button className="btn-primary" onClick={() => decider(p.id, "confirme")}>Confirmer</button>
            <button className="btn-danger" onClick={() => decider(p.id, "rejete")}>Rejeter</button></div>])} />
    </>
  );
}

export function Utilisateurs() {
  const { attente, agir, liste, charger } = useListe("/admin/utilisateurs");
  const basculer = (id: string, role: string, a: boolean) => agir(async () => {
    await api(`/admin/utilisateurs/${id}/roles/${role}`, a ? "DELETE" : "PUT");
    await charger();
  }, "Rôles mis à jour");
  return (
    <>
      <Titre>Utilisateurs</Titre>
      <Table attente={attente} entetes={["Nom", "Identifiant", "Rôles (cliquez pour changer)"]}
        lignes={liste.map((u) => [u.nom ?? "Sans nom", u.id.slice(0, 8),
          <div className="flex gap-2">{["employe", "livreur", "super_admin"].map((r) => {
            const a = u.roles.includes(r);
            return (
              <button key={r} aria-pressed={a} className={a ? "btn-primary" : ""}
                onClick={() => basculer(u.id, r, a)}>{{ employe: "Employé", livreur: "Livreur", super_admin: "Super admin" }[r]}</button>
            );
          })}</div>])} />
    </>
  );
}
