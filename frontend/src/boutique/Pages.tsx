import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router";
import { api, supabase } from "../api";
import { motion } from "motion/react";
import { Connexion } from "../Vues";
import { Champ, fcfa, Statut, Titre, Vide } from "../ui";
import type { Contexte } from "../App";
import { Chargement, ErreurChargement, ImageDouce, Squelettes } from "../etats";

const ligne = "card flex flex-wrap items-center justify-between gap-4";
const useCtx = () => useOutletContext<Contexte>();

function useDonnees<T>(path: string, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [attente, setAttente] = useState(true);
  const [erreur, setErreur] = useState<Error | null>(null);
  const [essai, setEssai] = useState(0);
  const charger = useCallback(async () => setData(await api<T>(path)), [path]);
  useEffect(() => {
    let actif = true; // ignore les réponses devenues inutiles
    setAttente(true); setErreur(null);
    api<T>(path).then((d) => actif && setData(d), (e) => actif && setErreur(e))
      .finally(() => actif && setAttente(false));
    return () => { actif = false; };
  }, [path, essai]);
  const reessayer = useCallback(() => setEssai((n) => n + 1), []);
  return [data, charger, { attente, erreur, reessayer }] as const;
}

function Prive({ children }: { children: ReactNode }) {
  return useCtx().session ? children : <Navigate to="/connexion" replace />;
}

export function Login() {
  const { agir, session } = useCtx();
  return session ? <Navigate to="/" replace /> : <Connexion agir={agir} />;
}

const atouts = [
  ["Paiement Mobile Money", "MTN MoMo et Orange Money, avec vérification de votre paiement."],
  ["Retrait ou livraison", "Choisissez au moment de commander."],
];

/* Objets du hero : remplacez les fichiers de public/hero/ (SVG ou PNG détouré) et cette liste */
const OBJETS = ["/hero/1.svg", "/hero/2.svg", "/hero/3.svg"];

function Hero({ produit }: { produit?: any }) {
  const [tour, setTour] = useState(0);
  return (
    <section className="degrade @container relative isolate left-1/2 -mt-1 w-screen -translate-x-1/2 overflow-hidden">
      {/* Derrière le texte : traverse de gauche à droite, puis change */}
      <div key={tour} aria-hidden onAnimationEnd={() => setTour((t) => t + 1)}
        className="traversee pointer-events-none absolute inset-0 -z-10 grid place-items-center">
        <img src={OBJETS[tour % OBJETS.length]} alt="" className="h-4/5 max-h-[28rem] w-3/4 object-contain opacity-40 drop-shadow-2xl md:opacity-70" />
      </div>
      <p aria-hidden className="select-none whitespace-nowrap pt-6 text-center font-display text-[16cqw] font-semibold uppercase leading-none text-brand/45">Boutique</p>
      <div className="mx-auto max-w-6xl px-4 pb-12">
        <h1 className="text-xl uppercase tracking-[0.3em] text-ink sm:text-2xl">Vos achats, simplement.</h1>
        <p className="mt-4 max-w-sm text-ink">Commandez en ligne, payez par Mobile Money et recevez comme vous préférez.</p>
        <button className="btn-primary mt-6"
          onClick={() => document.getElementById("catalogue")?.scrollIntoView({ behavior: "smooth" })}>Découvrir →</button>
        {produit && (
          <Link to={`/produits/${produit.id}`} className="mt-6 flex w-fit min-h-11 items-center gap-3 text-xs uppercase tracking-widest text-ink">
            {produit.image && <ImageDouce src={produit.image} alt="" className="size-12 rounded-full object-cover" />}
            <span>{produit.nom}<br /><strong>{fcfa(produit.prix_vente)}</strong></span>
          </Link>
        )}
      </div>
    </section>
  );
}

export function Catalogue() {
  const [q, setQ] = useState("");
  const [params, setParams] = useSearchParams();
  const categorie = Number(params.get("categorie")) || null;
  const [categories, , chargeCategories] = useDonnees<any[]>("/categories", []);
  const [vedettes] = useDonnees<any[]>("/produits", []);
  const [produits, , etat] = useDonnees<any[]>(
    `/produits?q=${encodeURIComponent(q)}${categorie ? `&categorie=${categorie}` : ""}`, []);
  const choisir = (id: number | null) => {
    setParams(id ? { categorie: String(id) } : {});
    document.getElementById("catalogue")?.scrollIntoView({ behavior: "smooth" });
  };
  return (
    <>
      {chargeCategories.attente && <Squelettes n={4} forme="size-16 !rounded-full" grille="mb-5 flex justify-center gap-7" />}
      {categories.length > 0 && (
        <nav aria-label="Catégories" className="-mt-2 mb-5 overflow-x-auto">
          <ul className="mx-auto flex w-max gap-3 p-1 sm:gap-7">
            {[{ id: null, nom: "Tout" }, ...categories].map((c) => (
              <li key={c.id ?? 0}>
                <button aria-pressed={categorie === c.id} onClick={() => choisir(c.id)}
                  className="btn-link group !h-auto w-20 flex-col gap-2 !px-0 !no-underline">
                  <span aria-hidden className={`grid size-16 place-items-center rounded-full font-display text-2xl font-semibold transition-colors ${categorie === c.id ? "bg-brand text-white" : "bg-brand-soft text-brand group-hover:bg-mauve"}`}>{c.nom.charAt(0).toUpperCase()}</span>
                  <span className="line-clamp-2 text-xs uppercase tracking-wide">{c.nom}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <Hero produit={vedettes.find((p) => p.image) ?? vedettes[0]} />
      <section id="catalogue" className="scroll-mt-20 pt-12">
        <h2 className="text-center font-display text-4xl font-semibold">Nos produits</h2>
        <span aria-hidden className="mx-auto mt-2 block h-px w-16 bg-brand" />
        <input className="mx-auto my-6 block !rounded-full sm:!w-96" type="search" aria-label="Rechercher" placeholder="Rechercher un article"
          value={q} onChange={(e) => setQ(e.target.value)} />
        {etat.attente ? <Squelettes n={8} forme="aspect-[3/4]" grille="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4" />
          : etat.erreur ? <ErreurChargement erreur={etat.erreur} reessayer={etat.reessayer} />
          : !produits.length && <Vide>Aucun produit à afficher.</Vide>}
        <ul hidden={etat.attente || !!etat.erreur} className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {produits.map((p, i) => (
            <motion.li key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.04, 0.3) }} whileHover={{ y: -4 }}>
              <Link to={`/produits/${p.id}`} className="block h-full overflow-hidden rounded-xl border border-line bg-white text-center transition-shadow hover:shadow-xl hover:shadow-brand/10">
                {p.image
                  ? <ImageDouce src={p.image} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover" />
                  : <div aria-hidden className="degrade grid aspect-[4/5] place-items-center font-display text-6xl text-brand">{p.nom.charAt(0).toUpperCase()}</div>}
                <div className="p-3 sm:p-4">
                  <p className="text-sm font-medium">{p.nom}</p>
                  <p className="mt-1 font-bold tabular-nums text-brand">{fcfa(p.prix_vente)}</p>
                </div>
              </Link>
            </motion.li>
          ))}
        </ul>
      </section>
      <ul className="mt-12 grid gap-4 md:grid-cols-2">
        {atouts.map(([titre, texte], i) => (
          <li key={titre} className={`rounded-2xl p-8 sm:p-10 ${i ? "degrade" : "bg-brand text-pearl"}`}>
            <p className="font-display text-3xl font-semibold">{titre}</p>
            <p className="mt-2 max-w-xs text-sm">{texte}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Produit() {
  const { id } = useParams();
  const { agir, session } = useCtx();
  const [p, , etat] = useDonnees<any>(`/produits/${id}`, null);
  const [images] = useDonnees<any[]>(`/articles/${id}/images`, []);
  const [variantes] = useDonnees<any[]>(`/articles/${id}/variantes`, []);
  const [choix, setChoix] = useState("");
  if (etat.erreur) return <ErreurChargement erreur={etat.erreur} reessayer={etat.reessayer} />;
  if (etat.attente || !p) return <Squelettes n={2} forme="aspect-square" grille="grid gap-8 md:grid-cols-2" />;
  const v = variantes.find((x) => String(x.id) === choix);
  const aVariantes = p.variantes.length > 0;
  return (
    <>
      <div className="grid items-start gap-8 md:grid-cols-2">
      <div className="flex snap-x gap-3 overflow-x-auto rounded-3xl degrade">
        {images.map((i) => <ImageDouce key={i.id} src={i.url} alt={p.nom} className="aspect-square w-full shrink-0 snap-center object-cover" />)}
        {!images.length && <div aria-hidden className="grid aspect-square w-full place-items-center font-display text-8xl text-brand">{p.nom.charAt(0)}</div>}
      </div>
      <div className="grid min-w-0 gap-4">
      <Titre>{p.nom}</Titre>
      <p className="text-muted">{p.description}</p>
      <p className="text-3xl font-extrabold tabular-nums text-brand">{fcfa(v?.prix ?? p.prix_vente)}</p>
      {aVariantes && (
        <select aria-label="Variante" value={choix} onChange={(e) => setChoix(e.target.value)}>
          <option value="">Choisir une option</option>
          {variantes.map((x) => (
            <option key={x.id} value={x.id} disabled={!x.en_stock}>
              {Object.values(x.options).join(" / ")}{x.en_stock ? "" : " (épuisé)"}
            </option>
          ))}
        </select>
      )}
      <button className="btn-primary" disabled={!session || (aVariantes && !v)} onClick={() => agir(() =>
        api("/moi/panier", "PUT", { article_id: p.id, variante_id: v?.id ?? null, quantite: 1 }), "Ajouté au panier")}>
        {session ? "Ajouter au panier" : "Connectez-vous pour acheter"}
      </button>
      </div>
      </div>
    </>
  );
}

export function Panier() { return <Prive><PanierContenu /></Prive>; }

function PanierContenu() {
  const { agir } = useCtx();
  const naviguer = useNavigate();
  const [lignes, charger, etat] = useDonnees<any[]>("/moi/panier", []);
  const [adresses] = useDonnees<any[]>("/moi/adresses", []);
  const [zones] = useDonnees<any[]>("/zones-livraison", []);
  const [f, setF] = useState({ mode: "retrait", adresse: "", zone: "", code: "" });
  const cle = useRef(crypto.randomUUID());
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  if (etat.attente) return <Chargement />;
  if (etat.erreur) return <ErreurChargement erreur={etat.erreur} reessayer={etat.reessayer} />;
  if (!lignes.length) return <Vide>Votre panier est vide.</Vide>;
  return (
    <>
      <Titre>Panier</Titre>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="grid gap-3">
      {lignes.map((l) => (
        <div key={l.id} className={ligne}>
          <span>{l.nom} × {l.quantite}, {fcfa(l.prix * l.quantite)}</span>
          <button onClick={() => agir(async () => {
            await api(`/moi/panier/${l.id}`, "DELETE");
            cle.current = crypto.randomUUID();
            await charger();
          })}>Retirer</button>
        </div>
      ))}
      </div>
      <aside className="card grid gap-3">
      <p className="text-xl font-extrabold">Sous-total : {fcfa(lignes.reduce((s, l) => s + l.prix * l.quantite, 0))}</p>
      <select aria-label="Mode de réception" value={f.mode} onChange={set("mode")}>
        <option value="retrait">Retrait en boutique</option>
        <option value="livraison">Livraison</option>
      </select>
      {f.mode === "livraison" && <>
        <select aria-label="Adresse" value={f.adresse} onChange={set("adresse")}>
          <option value="">Adresse</option>
          {adresses.map((a) => <option key={a.id} value={a.id}>{a.libelle}, {a.quartier}</option>)}
        </select>
        <select aria-label="Zone" value={f.zone} onChange={set("zone")}>
          <option value="">Zone</option>
          {zones.map((z) => <option key={z.id} value={z.id}>{z.nom}, {fcfa(z.montant_frais)}</option>)}
        </select>
        <Link to="/adresses" className="underline">Gérer mes adresses</Link>
      </>}
      <input aria-label="Code promo" placeholder="Code promo" value={f.code} onChange={set("code")} />
      <button className="btn-primary" onClick={() => agir(async () => {
        await api("/moi/commandes", "POST", {
          mode_reception: f.mode, adresse_id: Number(f.adresse) || null, zone_id: Number(f.zone) || null,
          code: f.code.trim() || null, cle_idempotence: cle.current,
        });
        naviguer("/commandes");
      })}>Commander</button>
      </aside>
      </div>
    </>
  );
}

export function Commandes() { return <Prive><ListeCommandes /></Prive>; }

function ListeCommandes() {
  const { agir } = useCtx();
  const [commandes, charger, etat] = useDonnees<any[]>("/moi/commandes", []);
  const action = (path: string, succes: string, body?: unknown) =>
    agir(async () => { await api(path, "POST", body ?? {}); await charger(); }, succes);

  const sav = (id: number) => agir(async () => {
    const d = await api(`/moi/commandes/${id}`);
    await api(`/moi/commandes/${id}/sav`, "POST", {
      type: "retour", motif: "Retour demandé depuis la boutique",
      lignes: d.lignes.map((l: any) => ({ ligne_commande_id: l.id, quantite: l.quantite })),
    });
  }, "Demande de retour envoyée");

  if (etat.attente) return <Chargement />;
  if (etat.erreur) return <ErreurChargement erreur={etat.erreur} reessayer={etat.reessayer} />;
  if (!commandes.length) return <Vide>Aucune commande.</Vide>;
  return <div className="mx-auto grid max-w-3xl gap-4"><Titre>Mes commandes</Titre>{commandes.map((c) => (
    <article key={c.id} className="card flex flex-wrap items-center gap-2">
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-extrabold">Commande {c.id} · {fcfa(c.total)}</p>
        <span className="flex gap-2"><Statut valeur={c.statut} /><Statut valeur={c.statut_paiement} /></span>
      </div>
      {c.statut === "en_attente" && c.statut_paiement === "non_paye" && <>
        <Paiement commande={c} fini={charger} />
        <button className="btn-danger" onClick={() => action(`/moi/commandes/${c.id}/annuler`, "Commande annulée")}>Annuler</button>
      </>}
      {["confirmee", "en_preparation", "terminee"].includes(c.statut) && <>
        <button onClick={() => action(`/moi/commandes/${c.id}/reception`, "Réception confirmée")}>J’ai reçu</button>
        <button onClick={() => sav(c.id)}>Retourner toute la commande</button>
      </>}
    </article>
  ))}</div>;
}

function Paiement({ commande, fini }: { commande: any; fini: () => Promise<void> }) {
  const { agir } = useCtx();
  const [f, setF] = useState({ methode: "mtn_momo", numero_payeur: "", reference: "" });
  const [fichier, setFichier] = useState<File | null>(null);
  const cle = useRef(crypto.randomUUID());

  const payer = () => agir(async () => {
    const p = await api(`/moi/commandes/${commande.id}/paiements`, "POST",
      { ...f, montant_paye: commande.total, cle_idempotence: cle.current });
    if (fichier) {
      const { data } = await supabase.auth.getSession();
      const corps = new FormData();
      corps.append("fichier", fichier);
      const base = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const r = await fetch(`${base}/api/v1/moi/paiements/${p.id}/justificatif`, {
        method: "POST", body: corps, headers: { Authorization: `Bearer ${data.session?.access_token}` },
      });
      if (!r.ok) { await fini(); throw new Error("Paiement déclaré, mais le justificatif n’a pas été envoyé"); }
    }
    await fini();
  }, "Paiement déclaré, en attente de vérification");

  return (
    <div className="grid w-full gap-3 border-t border-line pt-4 sm:grid-cols-3">
      <select aria-label="Moyen" value={f.methode} onChange={(e) => setF({ ...f, methode: e.target.value })}>
        <option value="mtn_momo">MTN MoMo</option>
        <option value="orange_money">Orange Money</option>
      </select>
      <input placeholder="Numéro payeur" value={f.numero_payeur} onChange={(e) => setF({ ...f, numero_payeur: e.target.value })} />
      <input placeholder="Référence" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
      <input aria-label="Justificatif" type="file" accept="image/jpeg,image/png,image/webp"
        onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
      <button className="btn-primary" onClick={payer}>Déclarer le paiement</button>
    </div>
  );
}

const champs = [["libelle", "Libellé"], ["destinataire", "Destinataire"], ["telephone", "Téléphone"],
  ["region", "Région"], ["ville", "Ville"], ["quartier", "Quartier"], ["complement", "Complément"]];

export function Adresses() { return <Prive><MesAdresses /></Prive>; }

function MesAdresses() {
  const { agir } = useCtx();
  const [adresses, charger, etat] = useDonnees<any[]>("/moi/adresses", []);
  const [f, setF] = useState<Record<string, string>>({});
  if (etat.attente) return <Chargement />;
  if (etat.erreur) return <ErreurChargement erreur={etat.erreur} reessayer={etat.reessayer} />;
  return (
    <div className="mx-auto grid max-w-3xl gap-3">
      <Titre>Mes adresses</Titre>
      {adresses.map((a) => (
        <div key={a.id} className={ligne}>
          <span>{a.libelle} : {a.destinataire}, {a.quartier}, {a.ville}</span>
          <button onClick={() => agir(async () => { await api(`/moi/adresses/${a.id}`, "DELETE"); await charger(); })}>Supprimer</button>
        </div>
      ))}
      <div className="card grid gap-4 sm:grid-cols-2">
        {champs.map(([k, nom]) => (
          <Champ key={k} label={nom} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        ))}
      </div>
      <button className="btn-primary" onClick={() => agir(async () => { await api("/moi/adresses", "POST", f); setF({}); await charger(); }, "Adresse ajoutée")}>
        Ajouter l’adresse
      </button>
    </div>
  );
}

export function Missions() { return <Prive><MesMissions /></Prive>; }

function MesMissions() {
  const { agir } = useCtx();
  const [missions, charger, etat] = useDonnees<any[]>("/livreur/missions", []);
  const changer = (id: number, statut: string) =>
    agir(async () => { await api(`/livreur/missions/${id}`, "PATCH", { statut }); await charger(); });
  if (etat.attente) return <Chargement />;
  if (etat.erreur) return <ErreurChargement erreur={etat.erreur} reessayer={etat.reessayer} />;
  if (!missions.length) return <Vide>Aucune mission.</Vide>;
  return missions.map((m) => (
    <div key={m.id} className={ligne}>
      <span>
        {m.adresse_instantane?.destinataire}, {m.adresse_instantane?.quartier},{" "}
        <a className="underline" href={`tel:${m.adresse_instantane?.telephone}`}>{m.adresse_instantane?.telephone}</a>
      </span>
      {m.statut === "affectee" && <button onClick={() => changer(m.id, "en_route")}>En route</button>}
      {m.statut === "en_route" && <span>
        <button onClick={() => changer(m.id, "remise")}>Remise</button>
        <button onClick={() => changer(m.id, "echec")}>Échec</button>
      </span>}
    </div>
  ));
}
