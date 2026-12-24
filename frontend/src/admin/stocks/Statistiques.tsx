import { Camembert } from "../composants/Camembert";

export function Statistiques({ produit, mouvements }: { produit: any; mouvements: any[] }) {
  const types: Record<string, number> = {};
  mouvements.forEach((m) => { types[m.type] = (types[m.type] ?? 0) + Math.abs(m.quantite); });
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Camembert titre="Disponible et réservé" parts={[{ label: "Disponible", valeur: produit.disponible }, { label: "Réservé", valeur: produit.reserve }]} />
      <Camembert titre="Disponible par variante" parts={produit.lignes.map((l: any) => ({ label: l.nom, valeur: l.disponible }))} />
      <Camembert titre="100 derniers mouvements" parts={Object.entries(types).map(([label, valeur]) => ({ label, valeur }))} />
    </div>
  );
}
