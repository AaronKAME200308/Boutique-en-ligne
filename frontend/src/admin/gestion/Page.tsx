import { useState } from "react";
import { Titre } from "../../ui";
import { Achats } from "./Achats";
import { Depenses } from "./Depenses";
import { Factures } from "./Factures";
import { Finances } from "./Finances";
import { Fournisseurs } from "./Fournisseurs";

const onglets = { Finances, Achats, Factures, Fournisseurs, "Dépenses": Depenses };

export function Gestion() {
  const [actif, setActif] = useState<keyof typeof onglets>("Finances");
  const Contenu = onglets[actif];
  return (
    <>
      <Titre>Gestion</Titre>
      <div className="mb-6 flex gap-2 overflow-x-auto p-1">
        {(Object.keys(onglets) as (keyof typeof onglets)[]).map((o) => (
          <button key={o} aria-pressed={actif === o} className={`shrink-0 ${actif === o ? "btn-primary" : ""}`} onClick={() => setActif(o)}>{o}</button>
        ))}
      </div>
      <Contenu />
    </>
  );
}
