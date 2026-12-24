import { useState } from "react";
import { Titre } from "../../ui";
import { Avis } from "./Avis";
import { Demandes } from "./Demandes";

export function Sav() {
  const [onglet, setOnglet] = useState<"demandes" | "avis">("demandes");
  return (
    <>
      <Titre>SAV et avis</Titre>
      <div className="mb-6 flex gap-2">
        {([["demandes", "Demandes"], ["avis", "Avis clients"]] as const).map(([k, nom]) => (
          <button key={k} aria-pressed={onglet === k} className={onglet === k ? "btn-primary" : ""} onClick={() => setOnglet(k)}>{nom}</button>
        ))}
      </div>
      {onglet === "demandes" ? <Demandes /> : <Avis />}
    </>
  );
}
