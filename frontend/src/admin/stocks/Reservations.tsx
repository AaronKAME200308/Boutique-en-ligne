import { Vide } from "../../ui";

export function Reservations({ reservations }: { reservations: any[] }) {
  return (
    <div className="grid gap-3">
      <h3 className="text-lg font-bold">Réservations en cours</h3>
      {!reservations.length && <Vide>Aucune réservation.</Vide>}
      {reservations.map((r) => (
        <p key={r.id} className="card !p-4 text-sm">
          Commande {r.commande_id} · {r.variante} · <strong>{r.quantite}</strong> · expire le {new Date(r.expire_le).toLocaleString("fr-FR")}
        </p>
      ))}
    </div>
  );
}
