import { Link } from "react-router";
import { Squelettes } from "../../etats";
import { useCharger } from "../composants/useCharger";
import { Ajustement } from "./Ajustement";
import { Mouvements } from "./Mouvements";
import { Quantites } from "./Quantites";
import { Reservations } from "./Reservations";
import { Seuil } from "./Seuil";
import { Statistiques } from "./Statistiques";

export function Detail({ id, retour }: { id: number; retour: () => void }) {
  const { data, charger } = useCharger<any>(`/admin/stocks-produits/${id}`);
  if (!data) return <Squelettes />;
  const p = data.produit;
  return (
    <section className="grid gap-6">
      <div><button className="btn-link" onClick={retour}>← Tous les stocks</button></div>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-3xl font-semibold">{p.nom}</h2>
        <Seuil key={p.seuil} produit={p} fini={charger} />
        <Link to={`/admin/articles/${p.id}`} className="text-sm underline">Voir la fiche</Link>
      </div>
      {p.lignes.map((l: any) => (
        <div key={l.id} className="card flex flex-wrap items-center gap-3 !p-4">
          <strong className="flex-1">{l.nom}</strong><Quantites q={l} seuil={p.seuil} />
          <Ajustement article={p.id} ligne={l} fini={charger} />
        </div>
      ))}
      <Statistiques produit={p} mouvements={data.mouvements} />
      <Reservations reservations={data.reservations} />
      <Mouvements mouvements={data.mouvements} />
    </section>
  );
}
