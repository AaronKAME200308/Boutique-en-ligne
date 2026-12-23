import { Component, useEffect, useState, useSyncExternalStore, type ImgHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";

/* Logo : public/logo.png (le nom de la boutique s'affiche s'il manque) */
function Logo() {
  const [absent, setAbsent] = useState(false);
  return absent
    ? <span className="font-display text-4xl font-bold uppercase tracking-[0.12em] text-ink">Ma boutique</span>
    : <img src="/logo.png" alt="Ma boutique" className="max-h-32 max-w-[60vw]" onError={() => setAbsent(true)} />;
}

export function Ouverture({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 1800);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      {children}
      <AnimatePresence>
        {visible && (
          <motion.div exit={{ opacity: 0 }} className="degrade fixed inset-0 z-50 grid place-items-center">
            <motion.div animate={{ scale: [1, 1.12, 1], opacity: [0.75, 1, 0.75] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}><Logo /></motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const icones = [
  "M9 3l1.5 3h3L15 3m-6 0L8 9l1.500 2L5 21h14l-4.500-10L16 9l-1-6", // robe
  "M6 8h12l1.500 13h-15L6 8Zm3 2V7a3 3 0 0 1 6 0v3", // sac
  "M5 11h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-6Zm1-6h12v6H6V5Z", // pot de crème
  "M3 9c4 5 8 6 12 6l6 2v3h-9c-3 0-6-3-9-3V9Zm2 8v3", // chaussure
];

/* Demi-cercles emboîtés : rayon, couleur, durée d'un tour, sens */
const anneaux = [
  [46, "var(--color-brand)", "1.6s", "normal"],
  [37, "var(--color-mauve)", "1.3s", "reverse"],
  [28, "var(--color-brand-dark)", "1s", "normal"],
] as const;

export function Chargement({ texte = "Chargement…" }: { texte?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x + 1) % icones.length), 900);
    return () => clearInterval(t);
  }, []);
  return (
    <div role="status" className="grid min-h-[50vh] place-content-center justify-items-center gap-5">
      <div aria-hidden className="relative grid size-36 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" fill="none" strokeWidth="4" strokeLinecap="round">
          {anneaux.map(([r, couleur, duree, sens]) => (
            <circle key={r} className="arc" cx="50" cy="50" r={r} stroke={couleur} pathLength={100} strokeDasharray="50 50"
              style={{ animationDuration: duree, animationDirection: sens }} />
          ))}
        </svg>
        <svg viewBox="0 0 24 24" className="size-9 text-brand" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d={icones[n]} /></svg>
      </div>
      <p className="text-sm font-semibold text-muted">{texte}</p>
    </div>
  );
}

/* Petit chargement sur le bouton cliqué, le temps de l'envoi (bloque aussi le double clic) */
let clic: Element | null = null;
document.addEventListener("click", (e) => { clic = (e.target as Element).closest("button"); }, true);

export async function occuper(action: () => Promise<unknown>) {
  const bouton = clic;
  clic = null;
  if (bouton?.getAttribute("aria-busy") === "true") return false;
  bouton?.setAttribute("aria-busy", "true");
  try {
    await action();
    return true;
  } finally {
    bouton?.removeAttribute("aria-busy");
  }
}

/* Silhouettes animées pendant que les éléments arrivent */
export function Squelettes({ n = 4, forme = "h-24", grille = "grid gap-3" }: { n?: number; forme?: string; grille?: string }) {
  return (
    <div role="status" aria-label="Chargement" className={grille}>
      {Array.from({ length: n }, (_, i) => <div key={i} className={`squelette rounded-2xl ${forme}`} />)}
    </div>
  );
}

export function ImageDouce({ className = "", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const [prete, setPrete] = useState(false);
  return <img {...props} onLoad={() => setPrete(true)} onError={() => setPrete(true)} className={`${className} ${prete ? "" : "squelette"}`} />;
}

const cas = {
  introuvable: ["404", "Page introuvable", "La page demandée n’existe pas ou a été déplacée."],
  serveur: ["Oups", "Serveur indisponible", "Nous n’arrivons pas à joindre la boutique. Réessayez dans un instant."],
  horsligne: ["Hors ligne", "Pas de connexion internet", "Vérifiez votre réseau. La page reviendra dès que la connexion sera rétablie."],
  bug: ["Oups", "Un problème d’affichage", "Cette page a rencontré une erreur."],
  autre: ["Oups", "Impossible d’afficher la page", ""],
};

export function Erreur({ type, detail, reessayer }: { type: keyof typeof cas; detail?: string; reessayer?: () => void }) {
  const [code, titre, texte] = cas[type];
  return (
    <div role="alert" className="grid min-h-[60vh] place-content-center justify-items-center gap-3 px-4 text-center">
      <p className="font-display text-7xl font-semibold text-mauve sm:text-9xl">{code}</p>
      <h1 className="font-display text-3xl font-semibold">{titre}</h1>
      <p className="max-w-sm text-muted">{detail || texte}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        {reessayer && <button className="btn-primary" onClick={reessayer}>Réessayer</button>}
        {type !== "horsligne" && <Link to="/" className="flex min-h-11 items-center rounded-full border border-mauve px-5 text-sm font-semibold">Retour à la boutique</Link>}
      </div>
    </div>
  );
}

/* Choisit la bonne page d'erreur à partir d'un échec de l'API */
export function ErreurChargement({ erreur, reessayer }: { erreur: Error & { status?: number }; reessayer: () => void }) {
  const s = erreur.status;
  if (s === 404) return <Erreur type="introuvable" />;
  if (s === 0 || (s ?? 0) >= 500) return <Erreur type="serveur" reessayer={reessayer} />;
  return <Erreur type="autre" detail={erreur.message} reessayer={reessayer} />;
}

export class Garde extends Component<{ children: ReactNode }, { casse: boolean }> {
  state = { casse: false };
  static getDerivedStateFromError() { return { casse: true }; }
  render() {
    return this.state.casse ? <Erreur type="bug" reessayer={() => location.reload()} /> : this.props.children;
  }
}

const suivre = (f: () => void) => {
  addEventListener("online", f); addEventListener("offline", f);
  return () => { removeEventListener("online", f); removeEventListener("offline", f); };
};
export const useEnLigne = () => useSyncExternalStore(suivre, () => navigator.onLine);
