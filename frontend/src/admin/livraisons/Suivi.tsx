import { useState } from "react";
import { UserMinus, UserPlus } from "lucide-react";
import { api } from "../../api";
import { Statut } from "../../ui";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { Selection } from "../Outils";

export function Suivi() {
  const { data, charger } = useCharger<any[]>("/admin/livraisons");
  const { data: livreurs } = useCharger<any[]>("/admin/options/livreurs");
  const [livreur, setLivreur] = useState("");
  const nom = (l: any) => livreurs?.find((x) => x.id === l.livreur_id)?.label ?? "Non affecté";
  return (
    <Tableau lignes={data ?? []}
      colonnes={[{ titre: "Commande", rendu: (l) => <strong>n° {l.commande_id}</strong> },
        { titre: "Quartier", rendu: (l) => l.adresse_instantane?.quartier },
        { titre: "Livreur", rendu: nom },
        { titre: "Statut", rendu: (l) => <Statut valeur={l.statut} /> }]}
      detail={(l) => (
        <div className="grid gap-1">
          <p><strong>{l.adresse_instantane?.destinataire}</strong>, {l.adresse_instantane?.telephone}</p>
          <p>{l.adresse_instantane?.quartier}, {l.adresse_instantane?.ville}. {l.adresse_instantane?.complement}</p>
          <p>Livreur : {nom(l)}</p>
        </div>
      )}
      actions={(l) => (
        <>
          {["a_preparer", "affectee", "echec"].includes(l.statut) && (
            <Modal classe="btn-link" titre={`Livreur de la commande ${l.commande_id}`}
              bouton={<><UserPlus aria-hidden className="size-5" /><span className="sr-only">Affecter</span></>}
              valider={async () => {
                if (!livreur) throw new Error("Choisissez un livreur");
                await api(`/admin/livraisons/${l.id}/livreur`, "PUT", { livreur_id: livreur });
                setLivreur("");
                await charger();
              }}><Selection de="livreurs" valeur={livreur} changer={setLivreur} /></Modal>
          )}
          {l.statut === "affectee" && (
            <Modal classe="btn-link" titre="Retirer le livreur ?"
              bouton={<><UserMinus aria-hidden className="size-5" /><span className="sr-only">Retirer le livreur</span></>}
              valider={async () => { await api(`/admin/livraisons/${l.id}/livreur`, "DELETE"); await charger(); }} />
          )}
        </>
      )} />
  );
}
