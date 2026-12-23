import { fcfa } from "../../ui";
import { Camembert } from "../composants/Camembert";
import type { Onglet } from "./Fiche";

export function Statistiques({ data }: Onglet) {
  const ca = Number(data.ventes.ca), marge = Number(data.ventes.marge), vendus = Number(data.ventes.vendus);
  const chiffres = [["Unités vendues", vendus], ["Chiffre d’affaires", fcfa(ca)], ["Marge", fcfa(marge)],
    ["Taux de retour", vendus ? `${Math.round((Number(data.retours) / vendus) * 100)} %` : "0 %"]];
  const somme = (k: string) => data.stocks.reduce((t: number, s: any) => t + s[k], 0);
  return (
    <section className="grid gap-4">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {chiffres.map(([nom, v]) => <div key={nom} className="card"><dt className="text-sm text-muted">{nom}</dt><dd className="text-2xl font-extrabold">{v}</dd></div>)}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <Camembert titre="Part du chiffre d’affaires de la boutique" parts={[{ label: "Ce produit", valeur: ca }, { label: "Autres", valeur: Number(data.ca_boutique) - ca }]} />
        <Camembert titre="Coût et marge" parts={[{ label: "Coût", valeur: ca - marge }, { label: "Marge", valeur: marge }]} />
        <Camembert titre="Ventes par variante" parts={data.par_variante} />
        <Camembert titre="Stock" parts={[{ label: "Disponible", valeur: somme("quantite_disponible") }, { label: "Réservé", valeur: somme("quantite_reservee") }]} />
        <Camembert titre="Avis clients" parts={data.notes} />
      </div>
    </section>
  );
}
