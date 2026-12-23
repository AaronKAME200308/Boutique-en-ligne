import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useOutletContext } from "react-router";
import { motion } from "motion/react";
import { api, supabase } from "../api";
import { Connexion, type Agir } from "../Vues";
import { Message } from "../ui";
import { Chargement, Erreur, Garde, occuper, useEnLigne } from "../etats";

const liens = [["", "Accueil"], ["articles", "Articles"], ["categories", "Catégories"], 
  ["stocks", "Stocks"], ["commandes", "Commandes"], ["paiements", "Paiements"], ["justificatifs", "Justificatifs"], ["livraisons", "Livraisons"],
  ["sav", "SAV et avis"], ["promotions", "Promotions"], ["gestion", "Gestion"],
  ["utilisateurs", "Utilisateurs"], ["reglages", "Réglages"]];

export const useAgir = () => useOutletContext<Agir>();

export default function AdminLayout() {
  const [etat, setEtat] = useState<"attente" | "anonyme" | "refuse" | "panne" | "ok">("attente");
  const [message, setMessage] = useState("");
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
    const { data } = supabase.auth.onAuthStateChange((_, session) => {
      if (!session) return setEtat("anonyme");
      // setTimeout : évite un blocage de supabase-js dans ce rappel
      setTimeout(() => api("/admin/moi").then(() => setEtat("ok")).catch((e) => setEtat(e.status === 0 || e.status >= 500 ? "panne" : "refuse")));
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => setMessage(""), [pathname]);

  if (etat === "panne") return <Erreur type="serveur" reessayer={() => location.reload()} />;
  if (etat !== "ok") return (
    <main className="mx-auto max-w-md px-4 py-16">
      <p className="mb-8 flex items-center justify-center gap-2 text-lg font-extrabold">
        <span aria-hidden className="size-3 rounded-sm bg-brand" />
        Administration
      </p>
      {message && <Message>{message}</Message>}
      {etat === "attente" && <Chargement texte="Vérification…" />}
      {etat === "anonyme" && <Connexion agir={agir} />}
      {etat === "refuse" && <div className="card text-center">
        <p className="mb-5">Accès impossible avec ce compte.</p>
        <button className="btn-primary" onClick={() => supabase.auth.signOut()}>Changer de compte</button>
      </div>}
    </main>
  );

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-line bg-white p-4 md:sticky md:top-0 md:flex md:h-screen md:overflow-y-auto md:w-60 md:flex-col md:border-b-0 md:border-r">
        <p className="mb-4 flex items-center gap-2 px-3 text-lg font-extrabold tracking-tight md:mb-8 md:mt-2">
          <span aria-hidden className="size-3 rounded-sm bg-brand" />
          Ma boutique
        </p>
        <nav aria-label="Administration" className="flex gap-1 overflow-x-auto p-1 md:flex-col">
          {liens.map(([to, nom]) => (
            <NavLink key={to} to={`/admin/${to}`} end className="relative flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-semibold">
              {({ isActive }) => <>
                {isActive && <motion.span layoutId="actif" className="absolute inset-0 rounded-lg bg-brand" />}
                <span className={`relative ${isActive ? "text-white" : "text-muted hover:text-ink"}`}>{nom}</span>
              </>}
            </NavLink>
          ))}
        </nav>
        <button className="btn-link mt-2 md:mt-auto md:justify-start md:px-3" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-8 md:px-10">
        <div className="mx-auto max-w-5xl">
          {message && <Message>{message}</Message>}
          <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {!enLigne && <Erreur type="horsligne" />}
            <div hidden={!enLigne}><Garde><Outlet context={agir} /></Garde></div>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
