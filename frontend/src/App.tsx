import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { motion } from "motion/react";
import { api, supabase } from "./api";
import { Admin, Catalogue, Commandes, Connexion, Panier, type Agir } from "./Vues";
import { Message, Titre } from "./ui";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [vue, setVue] = useState("Catalogue");
  const [admin, setAdmin] = useState(false);
  const [message, setMessage] = useState("");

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
    const { data } = supabase.auth.onAuthStateChange((_, s) => {
      setSession(s);
      if (!s) setAdmin(false);
      setVue((v) => (s && v === "Connexion") || !s ? "Catalogue" : v);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  useEffect(() => {
    // Affichage seulement : la vraie protection est dans FastAPI
    if (uid) api("/admin/moi").then(() => setAdmin(true)).catch(() => setAdmin(false));
  }, [uid]);

  const menu = session
    ? ["Catalogue", "Panier", "Mes commandes", ...(admin ? ["Admin"] : [])]
    : ["Catalogue", "Connexion"];

  const aller = (v: string) => { setMessage(""); setVue(v); };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-4 sm:px-6">
          <p className="flex h-16 items-center gap-2 text-lg font-extrabold tracking-tight">
            <span aria-hidden className="size-3 rounded-sm bg-brand" />
            Ma boutique
          </p>
          <nav aria-label="Navigation principale" className="order-last flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto sm:flex-1">
            {menu.map((m) => (
              <button key={m} aria-current={vue === m ? "page" : undefined} onClick={() => aller(m)}
                className={`relative h-16 shrink-0 rounded-none border-0 bg-transparent px-3 hover:text-brand ${vue === m ? "text-ink" : "text-muted"}`}>
                {m}
                {vue === m && <motion.span layoutId="onglet" className="absolute inset-x-3 bottom-0 h-0.5 bg-brand" />}
              </button>
            ))}
          </nav>
          {session && <button className="btn-link ml-auto" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {message && <Message>{message}</Message>}
        <motion.div key={vue} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          {vue !== "Connexion" && <Titre>{vue}</Titre>}
          {vue === "Catalogue" && <Catalogue agir={agir} connecte={!!session} />}
          {vue === "Connexion" && <Connexion agir={agir} />}
          {vue === "Panier" && <Panier agir={agir} />}
          {vue === "Mes commandes" && <Commandes agir={agir} />}
          {vue === "Admin" && <Admin agir={agir} />}
        </motion.div>
      </main>
    </div>
  );
}
