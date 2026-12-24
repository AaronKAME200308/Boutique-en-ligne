import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./api";
import type { Agir } from "./Vues";

export type Contexte = { agir: Agir; session: Session | null };

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [pret, setPret] = useState(false);
  const [message, setMessage] = useState("");
  const { pathname } = useLocation();

  const agir: Agir = useCallback(async (action, succes) => {
    setMessage("");
    try {
      await action();
      if (succes) setMessage(succes);
    } catch (e) {
      setMessage((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => { setSession(s); setPret(true); });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => setMessage(""), [pathname]);

  const liens = session
    ? [["/", "Catalogue"], ["/panier", "Panier"], ["/commandes", "Commandes"], ["/adresses", "Adresses"], ["/livreur", "Livreur"]]
    : [["/", "Catalogue"], ["/connexion", "Connexion"]];

  return (
    <main className="mx-auto max-w-2xl p-4">
      <h1 className="text-2xl font-semibold">Ma boutique</h1>
      <nav className="my-3 flex flex-wrap items-center gap-4 border-b border-slate-300 pb-3">
        {liens.map(([to, nom]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? "font-semibold underline" : "")}>{nom}</NavLink>
        ))}
        {session && <button onClick={() => supabase.auth.signOut()}>Se déconnecter</button>}
      </nav>
      {message && <p role="status" className="mb-3 border-l-4 border-amber-500 pl-3">{message}</p>}
      {pret && <Outlet context={{ agir, session } satisfies Contexte} />}
    </main>
  );
}
