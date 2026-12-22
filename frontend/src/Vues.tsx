import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { api, supabase } from "./api";
import { Champ, Choix, fcfa, Statut, Vide } from "./ui";

export type Agir = (action: () => Promise<unknown>, succes?: string) => Promise<void>;

function useListe<T = any>(path: string, agir: Agir) {
  const [liste, setListe] = useState<T[]>([]);
  const charger = useCallback(async () => setListe(await api<T[]>(path)), [path]);
  useEffect(() => { agir(charger); }, [agir, charger]);
  return [liste, charger] as const;
}

export function Catalogue({ agir, connecte }: { agir: Agir; connecte: boolean }) {
  const [produits] = useListe("/produits", agir);
  if (!produits.length) return <Vide>Aucun produit publié.</Vide>;
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {produits.map((p, i) => (
        <motion.li key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(i * 0.04, 0.3) }} whileHover={{ y: -4 }}
          className="flex flex-col overflow-hidden rounded-2xl border border-line transition-shadow hover:shadow-xl hover:shadow-black/5">
          <div aria-hidden className="grid aspect-[4/3] place-items-center bg-neutral-50 text-6xl font-extrabold text-neutral-300">
            {p.nom.charAt(0).toUpperCase()}
          </div>
          <div className="flex flex-1 flex-col gap-4 p-5">
            <div className="flex-1">
              <h2 className="font-semibold">{p.nom}</h2>
              <p className="mt-1 text-xl font-extrabold tabular-nums">{fcfa(p.prix_vente)}</p>
            </div>
            <button className="btn-primary" disabled={!connecte}
              onClick={() => agir(() => api("/moi/panier", "PUT", { article_id: p.id, quantite: 1 }), "Panier mis à jour")}>
              {connecte ? "Ajouter au panier" : "Connectez-vous pour acheter"}
            </button>
          </div>
        </motion.li>
      ))}
    </ul>
  );
}

export function Connexion({ agir }: { agir: Agir }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const valider = (creation: boolean) => agir(async () => {
    const { data, error } = creation
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.session) throw new Error("Confirmez votre e-mail, puis connectez-vous");
  });
  return (
    <section className="card mx-auto max-w-sm">
      <h2 className="text-2xl font-extrabold tracking-tight">Connexion</h2>
      <p className="mb-6 mt-1 text-sm text-muted">Accédez à votre compte ou créez-en un.</p>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); valider(false); }}>
        <Champ label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Champ label="Mot de passe" type="password" autoComplete="current-password" value={password}
          onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" className="btn-primary mt-2">Se connecter</button>
        <button type="button" onClick={() => valider(true)}>Créer un compte</button>
      </form>
    </section>
  );
}

export function Panier({ agir }: { agir: Agir }) {
  const [lignes, charger] = useListe("/moi/panier", agir);
  const cle = useRef(crypto.randomUUID()); // réutilisée si on réessaie : pas de doublon
  const total = lignes.reduce((s, l) => s + l.prix * l.quantite, 0);

  const changer = (l: any, quantite: number) => agir(async () => {
    if (quantite < 1) await api(`/moi/panier/${l.id}`, "DELETE");
    else await api("/moi/panier", "PUT", { article_id: l.article_id, variante_id: l.variante_id, quantite });
    cle.current = crypto.randomUUID();
    await charger();
  });

  if (!lignes.length) return <Vide>Votre panier est vide.</Vide>;
  return (
    <section className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
      <ul className="card divide-y divide-line !py-0">
        {lignes.map((l) => (
          <motion.li layout key={l.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
            <div>
              <p className="font-semibold">{l.nom}</p>
              <p className="text-sm tabular-nums text-muted">{fcfa(l.prix * l.quantite)}</p>
            </div>
            <div className="flex items-center gap-3">
              <button className="w-11" aria-label={`Retirer 1 : ${l.nom}`} onClick={() => changer(l, l.quantite - 1)}>−</button>
              <span className="w-6 text-center font-bold tabular-nums">{l.quantite}</span>
              <button className="w-11" aria-label={`Ajouter 1 : ${l.nom}`} onClick={() => changer(l, l.quantite + 1)}>+</button>
            </div>
          </motion.li>
        ))}
      </ul>
      <aside className="card lg:sticky lg:top-24">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-muted">Total</span>
          <strong className="text-2xl font-extrabold tabular-nums">{fcfa(total)}</strong>
        </p>
        <button className="btn-primary mt-5 w-full" onClick={() => agir(async () => {
          await api("/moi/commandes", "POST", { mode_reception: "retrait", cle_idempotence: cle.current });
          await charger();
        }, "Commande créée, voir Mes commandes")}>Commander</button>
        <p className="mt-3 text-center text-sm text-muted">Retrait en boutique</p>
      </aside>
    </section>
  );
}

export function Commandes({ agir }: { agir: Agir }) {
  const [commandes, charger] = useListe("/moi/commandes", agir);
  if (!commandes.length) return <Vide>Aucune commande.</Vide>;
  return (
    <section className="grid max-w-3xl gap-4">
      {commandes.map((c) => (
        <article key={c.id} className="card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm text-muted">Commande {c.id}</h2>
              <p className="text-xl font-extrabold tabular-nums">{fcfa(c.total)}</p>
            </div>
            <div className="flex gap-2"><Statut valeur={c.statut} /><Statut valeur={c.statut_paiement} /></div>
          </div>
          {c.statut === "en_attente" && c.statut_paiement === "non_paye" && (
            <Paiement commande={c} agir={agir} fini={charger} />
          )}
        </article>
      ))}
    </section>
  );
}

function Paiement({ commande, agir, fini }: { commande: any; agir: Agir; fini: () => Promise<void> }) {
  const [methode, setMethode] = useState("mtn_momo");
  const [numero, setNumero] = useState("");
  const [reference, setReference] = useState("");
  const cle = useRef(crypto.randomUUID());
  return (
    <form className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-3" onSubmit={(e) => {
      e.preventDefault();
      agir(async () => {
        await api(`/moi/commandes/${commande.id}/paiements`, "POST", {
          methode, montant_paye: commande.total, numero_payeur: numero, reference, cle_idempotence: cle.current,
        });
        await fini();
      }, "Paiement déclaré, en attente de vérification");
    }}>
      <Choix label="Moyen de paiement" value={methode} onChange={(e) => setMethode(e.target.value)}>
        <option value="mtn_momo">MTN MoMo</option>
        <option value="orange_money">Orange Money</option>
      </Choix>
      <Champ label="Numéro payeur" type="tel" value={numero} onChange={(e) => setNumero(e.target.value)} />
      <Champ label="Référence de transaction" value={reference} onChange={(e) => setReference(e.target.value)} />
      <button type="submit" className="btn-primary sm:col-span-3 sm:justify-self-end">Déclarer le paiement</button>
    </form>
  );
}

export function Admin({ agir }: { agir: Agir }) {
  const [paiements, chargerP] = useListe("/admin/paiements/a-verifier", agir);
  const [stocks, chargerS] = useListe("/admin/stocks", agir);
  const [a, setA] = useState({ reference: "", nom: "", prix: "", quantite: "" });
  const champ = (k: keyof typeof a, label: string, type = "text") => (
    <Champ label={label} type={type} value={a[k]} onChange={(e) => setA({ ...a, [k]: e.target.value })} />
  );

  const creer = () => agir(async () => {
    const article = await api("/admin/articles", "POST",
      { reference: a.reference, nom: a.nom, prix_vente: Number(a.prix), statut: "publie" });
    if (Number(a.quantite) > 0) {
      await api("/admin/stocks/ajustements", "POST",
        { article_id: article.id, delta: Number(a.quantite), motif: "Stock initial" });
    }
    setA({ reference: "", nom: "", prix: "", quantite: "" });
    await chargerS();
  }, "Article créé");

  const decider = (id: number, decision: string) => agir(async () => {
    await api(`/admin/paiements/${id}/decision`, "POST", { decision });
    await chargerP();
    await chargerS();
  }, "Paiement traité");

  return (
    <div className="grid gap-6">
      <form className="card" onSubmit={(e) => { e.preventDefault(); creer(); }}>
        <h2 className="mb-4 text-lg font-bold">Nouvel article</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {champ("reference", "Référence")}{champ("nom", "Nom")}
          {champ("prix", "Prix en FCFA", "number")}{champ("quantite", "Quantité en stock", "number")}
        </div>
        <button type="submit" className="btn-primary mt-5">Créer l’article</button>
      </form>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 text-lg font-bold">Paiements à vérifier</h2>
          {!paiements.length && <p className="py-3 text-muted">Aucun paiement à vérifier.</p>}
          <ul className="divide-y divide-line">
            {paiements.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-semibold tabular-nums">Commande {p.commande_id} · {fcfa(p.montant_paye)}</p>
                  <p className="text-sm text-muted">Réf. {p.reference}</p>
                </div>
                <div className="flex gap-2">
                  <button className="btn-primary" onClick={() => decider(p.id, "confirme")}>Confirmer</button>
                  <button className="btn-danger" onClick={() => decider(p.id, "rejete")}>Rejeter</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="mb-2 text-lg font-bold">Stock</h2>
          {!stocks.length && <p className="py-3 text-muted">Aucun stock.</p>}
          <ul className="divide-y divide-line">
            {stocks.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 py-3">
                <span className="font-semibold">{s.nom}</span>
                <span className="text-sm tabular-nums text-muted">{s.quantite_disponible} disponible, {s.quantite_reservee} réservé</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
