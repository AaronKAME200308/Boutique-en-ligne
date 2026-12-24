import { useState } from "react";
import { Titre } from "../../ui";
import { Arbre } from "./Arbre";
import { Attributs } from "./Attributs";

export function Categories() {
  const [onglet, setOnglet] = useState<"categories" | "attributs">("categories");
  return (
    <>
      <Titre>Catalogue</Titre>
      <div className="mb-6 flex gap-2">
        {([["categories", "Catégories"], ["attributs", "Attributs"]] as const).map(([k, nom]) => (
          <button key={k} aria-pressed={onglet === k} className={onglet === k ? "btn-primary" : ""} onClick={() => setOnglet(k)}>{nom}</button>
        ))}
      </div>
      {onglet === "categories" ? <Arbre /> : <Attributs />}
    </>
  );
}
