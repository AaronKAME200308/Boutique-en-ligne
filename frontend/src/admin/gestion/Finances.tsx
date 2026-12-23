import { useState } from "react";
import { Champ, fcfa } from "../../ui";
import { Camembert } from "../composants/Camembert";
import { useCharger } from "../composants/useCharger";

const noms: [string, string][] = [["ventes_nettes", "Ventes nettes"], ["marge_brute", "Marge brute"], ["depenses", "Dépenses"],
  ["resultat_gestion", "Résultat"], ["encaissements", "Encaissements"], ["remboursements", "Remboursements"], ["dettes_fournisseurs", "Dettes fournisseurs"]];

export function Finances() {
  const annee = new Date().getFullYear();
  const [p, setP] = useState({ debut: `${annee}-01-01`, fin: `${annee}-12-31` });
  const { data } = useCharger<Record<string, number>>(`/admin/finances?debut=${p.debut}&fin=${p.fin}`);
  return (
    <section className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Du" type="date" value={p.debut} onChange={(e) => e.target.value && setP({ ...p, debut: e.target.value })} />
        <Champ label="Au" type="date" value={p.fin} onChange={(e) => e.target.value && setP({ ...p, fin: e.target.value })} />
      </div>
      {data && <>
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {noms.map(([k, nom]) => <div key={k} className="card !p-4"><dt className="text-sm text-muted">{nom}</dt><dd className="text-xl font-extrabold">{fcfa(data[k])}</dd></div>)}
        </dl>
        <Camembert titre="Où vont les ventes nettes" parts={[{ label: "Coût des marchandises", valeur: data.cout_marchandises },
          { label: "Dépenses", valeur: data.depenses }, { label: "Résultat", valeur: data.resultat_gestion }]} />
      </>}
    </section>
  );
}
