import { useState } from "react";
import { Link, useParams } from "react-router";
import { Statut, Titre } from "../../ui";
import { Squelettes } from "../../etats";
import { useCharger } from "../composants/useCharger";
import { Informations } from "./Informations";
import { Categories } from "./Categories";
import { Images } from "./Images";
import { Variantes } from "./Variantes";
import { Stock } from "./Stock";
import { Statistiques } from "./Statistiques";

export type Onglet = { data: any; charger: () => Promise<unknown> };
const onglets = { Informations, Catégories: Categories, Images, Variantes, Stock, Statistiques };

export function FicheProduit() {
  const { id } = useParams();
  const { data, charger } = useCharger<any>(`/admin/produits/${id}`);
  const [actif, setActif] = useState<keyof typeof onglets>("Informations");
  if (!data) return <Squelettes />;
  const Contenu = onglets[actif];
  return (
    <>
      <Link to="/admin/articles" className="text-sm underline">← Tous les produits</Link>
      <Titre>{data.article.nom}</Titre>
      <p className="mb-4"><Statut valeur={data.article.statut} /></p>
      <div className="mb-6 flex gap-2 overflow-x-auto p-1">
        {(Object.keys(onglets) as (keyof typeof onglets)[]).map((o) => (
          <button key={o} aria-pressed={actif === o} className={`shrink-0 ${actif === o ? "btn-primary" : ""}`} onClick={() => setActif(o)}>{o}</button>
        ))}
      </div>
      <Contenu data={data} charger={charger} />
    </>
  );
}
