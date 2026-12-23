import { useState } from "react";
import { Titre } from "../../ui";
import { Suivi } from "./Suivi";
import { Zones } from "./Zones";

export function Livraisons() {
  const [onglet, setOnglet] = useState<"suivi" | "zones">("suivi");
  return (
    <>
      <Titre>Livraisons</Titre>
      <div className="mb-6 flex gap-2">
        {([["suivi", "Suivi"], ["zones", "Zones et tarifs"]] as const).map(([k, nom]) => (
          <button key={k} aria-pressed={onglet === k} className={onglet === k ? "btn-primary" : ""} onClick={() => setOnglet(k)}>{nom}</button>
        ))}
      </div>
      {onglet === "suivi" ? <Suivi /> : <Zones />}
    </>
  );
}
