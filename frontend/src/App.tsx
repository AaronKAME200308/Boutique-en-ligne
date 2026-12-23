import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import type { Session } from "@supabase/supabase-js";
import { api, supabase } from "./api";
import type { Agir } from "./Vues";
import { Message } from "./ui";
import { Chargement, Erreur, Garde, occuper, useEnLigne } from "./etats";

export type Contexte = { agir: Agir; session: Session | null };

const Icone = ({ d }: { d: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const COMPTE = "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0";
const PANIER = "M6 8h12l1 13H5L6 8Zm3 2V6a3 3 0 0 1 6 0v4";
const MENU = "M4 7h16M4 12h16M4 17h16";
const FERMER = "M6 6l12 12M18 6 6 18";
const rond = "flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 text-sm font-semibold hover:bg-brand-soft";
const item = "flex min-h-11 w-full items-center rounded-lg px-3 text-sm font-semibold hover:bg-brand-soft";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [pret, setPret] = useState(false);
  const [message, setMessage] = useState("");
  const [ouvert, setOuvert] = useState<"" | "menu" | "compte">("");
  const [roles, setRoles] = useState({ admin: false, livreur: false });
  const { pathname } = useLocation();
  const enLigne = useEnLigne();

  const agir: Agir = useCallback(async (action, succes) => {
    setMessage("");
    try {
      if ((await occuper(action)) && succes) setMessage(succes);
    } catch (e) {
      setMessage((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => { setSession(s); setPret(true); });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { setMessage(""); setOuvert(""); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert("");
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, []);

  const uid = session?.user.id;
  useEffect(() => {
    setRoles({ admin: false, livreur: false });
    if (!uid) return;
    // Affichage des liens seulement : FastAPI protège les données
    api("/admin/moi").then(() => setRoles((r) => ({ ...r, admin: true })), () => {});
    api("/livreur/missions").then(() => setRoles((r) => ({ ...r, livreur: true })), () => {});
  }, [uid]);

  const liensCompte = [
    ...(session ? [["/commandes", "Mes commandes"], ["/adresses", "Mes adresses"]] : [["/connexion", "Se connecter ou créer un compte"]]),
    ...(roles.livreur ? [["/livreur", "Livraisons"]] : []),
    ...(roles.admin ? [["/admin", "Administration"]] : [])];

  const compte = (
    <>
      {liensCompte.map(([to, nom]) => <Link key={to} to={to} className={item} onClick={() => setOuvert("")}>{nom}</Link>)}
      {session && <button className="btn-link !justify-start !px-3" onClick={() => { setOuvert(""); supabase.auth.signOut(); }}>Se déconnecter</button>}
    </>
  );

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <p className="bg-brand-dark px-4 py-2 text-center text-xs font-medium tracking-wide text-pearl">
        Paiement MTN MoMo et Orange Money · Retrait en boutique ou livraison
      </p>
      <header className="sticky top-0 z-20 border-b border-line bg-pearl/90 backdrop-blur">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4">
          <div>
            <button className={`btn-link !text-ink md:!hidden ${rond}`} aria-label="Menu" aria-expanded={ouvert === "menu"}
              onClick={() => setOuvert(ouvert === "menu" ? "" : "menu")}><Icone d={ouvert === "menu" ? FERMER : MENU} /></button>
            <nav aria-label="Principal" className="hidden gap-6 md:flex">
              <NavLink to="/" end className={({ isActive }) => `flex min-h-11 items-center border-b-2 text-sm font-semibold ${isActive ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>Boutique</NavLink>
            </nav>
          </div>
          <Link to="/" className="flex min-h-11 items-center whitespace-nowrap font-display text-2xl font-bold uppercase tracking-[0.12em] sm:text-3xl">Ma boutique</Link>
          <div className="flex items-center justify-end gap-1">
            <div className="relative hidden md:block">
              <button className={`btn-link !text-ink ${rond}`} aria-expanded={ouvert === "compte"}
                onClick={() => setOuvert(ouvert === "compte" ? "" : "compte")}><Icone d={COMPTE} />Compte</button>
              {ouvert === "compte" && <>
                <div aria-hidden className="fixed inset-0" onClick={() => setOuvert("")} />
                <div className="absolute right-0 top-full z-10 mt-2 w-64 rounded-2xl border border-line bg-white p-2 shadow-xl">{compte}</div>
              </>}
            </div>
            <Link to={session ? "/panier" : "/connexion"} aria-label="Panier" className={rond}><Icone d={PANIER} /></Link>
          </div>
        </div>
        <AnimatePresence>
          {ouvert === "menu" && (
            <motion.nav aria-label="Mobile" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-line px-4 md:hidden">
              <div className="flex flex-col py-2">
                <Link to="/" className={item} onClick={() => setOuvert("")}>Boutique</Link>
                <p className="px-3 pb-1 pt-3 text-xs font-bold uppercase tracking-widest text-muted">Compte</p>
                {compte}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {message && <Message>{message}</Message>}
        {!enLigne && <Erreur type="horsligne" />}
        {/* Masquée plutôt que retirée : les formulaires gardent leur saisie */}
        <div hidden={!enLigne}>
          {pret ? (
            <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <Garde><Outlet context={{ agir, session } satisfies Contexte} /></Garde>
            </motion.div>
          ) : <Chargement />}
        </div>
      </main>
      <footer className="mt-10 bg-brand-dark text-pearl">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
          <p className="font-display text-3xl font-bold uppercase tracking-[0.12em]">Ma boutique</p>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-mauve">Boutique</p>
            <Link to="/" className="flex min-h-11 items-center text-sm hover:underline">Nos produits</Link>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-mauve">Mon compte</p>
            {liensCompte.map(([to, nom]) => <Link key={to} to={to} className="flex min-h-11 items-center text-sm hover:underline">{nom}</Link>)}
          </div>
        </div>
        <p className="border-t border-white/15 py-4 text-center text-xs">© {new Date().getFullYear()} Ma boutique</p>
      </footer>
    </div>
  );
}
