import { fcfa, Statut } from "../../ui";
import { Squelettes } from "../../etats";
import { useCharger } from "../composants/useCharger";
import { Decision } from "./Decision";
import { Inspection } from "./Inspection";
import { Remboursement } from "./Remboursement";

export function Detail({ id, retour }: { id: number; retour: () => void }) {
  const { data, charger } = useCharger<any>(`/admin/sav/${id}`);
  if (!data) return <Squelettes />;
  return (
    <section className="grid gap-4">
      <div><button className="btn-link" onClick={retour}>← Toutes les demandes</button></div>
      <div className="card grid gap-2">
        <p className="flex flex-wrap items-center gap-3"><strong>Demande {data.id} · {data.type}</strong><Statut valeur={data.statut} /></p>
        <p className="text-muted">{data.motif}</p>
        <Decision demande={data} fini={charger} />
      </div>
      {data.lignes.map((l: any) => (
        <div key={l.id} className="card flex flex-wrap items-center justify-between gap-3">
          <span>{l.designation} × {l.quantite}{l.inspection ? ` · ${l.inspection.replaceAll("_", " ")}` : ""}</span>
          {!l.inspection && data.statut === "acceptee" && data.type !== "remboursement" && <Inspection ligne={l} fini={charger} />}
        </div>
      ))}
      <div className="card grid gap-2">
        <h2 className="font-bold">Paiements de la commande</h2>
        {!data.paiements.length && <p className="text-muted">Aucun paiement confirmé.</p>}
        {data.paiements.map((p: any) => <p key={p.id}>{p.methode.replaceAll("_", " ")} : {fcfa(p.montant_paye)}</p>)}
        {data.statut === "acceptee" && data.paiements.length > 0 && <Remboursement demande={data} fini={charger} />}
      </div>
      <div className="card">
        <h2 className="mb-2 font-bold">Historique</h2>
        {!data.historique.length && <p className="text-muted">Aucune décision.</p>}
        {data.historique.map((h: any) => (
          <p key={h.id} className="text-sm">{new Date(h.cree_le).toLocaleString("fr-FR")} : {h.decision.replaceAll("_", " ")}{h.commentaire ? `, ${h.commentaire}` : ""}</p>
        ))}
      </div>
    </section>
  );
}
