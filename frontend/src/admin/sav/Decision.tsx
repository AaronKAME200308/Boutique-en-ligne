import { useState } from "react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Modal } from "../composants/Modal";

const suite: Record<string, [string, string][]> = {
  ouverte: [["acceptee", "Accepter"], ["info_demandee", "Demander des infos"], ["refusee", "Refuser"]],
  info_demandee: [["acceptee", "Accepter"], ["refusee", "Refuser"]],
  acceptee: [["cloturee", "Clôturer"]],
  refusee: [["cloturee", "Clôturer"]],
};

export function Decision({ demande, fini }: { demande: any; fini: () => Promise<unknown> }) {
  const [commentaire, setCommentaire] = useState("");
  return (
    <div className="flex flex-wrap gap-2">
      {(suite[demande.statut] ?? []).map(([statut, nom]) => (
        <Modal key={statut} bouton={nom} titre={`${nom} la demande ${demande.id}`}
          classe={statut === "refusee" ? "btn-danger" : "btn-primary"} valider={async () => {
            await api(`/admin/sav/${demande.id}/decision`, "POST", { statut, commentaire: commentaire || null });
            setCommentaire("");
            await fini();
          }}>
          <Champ label="Commentaire" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
        </Modal>
      ))}
    </div>
  );
}
