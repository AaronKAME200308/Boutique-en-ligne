import { Check, EyeOff } from "lucide-react";
import { api } from "../../api";
import { Statut } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";

export function Avis() {
  const { data, charger } = useCharger<any[]>("/admin/avis-tous");
  const moderer = (id: number, statut: string) => async () => {
    await api(`/admin/avis/${id}`, "PATCH", { statut });
    await charger();
  };
  return (
    <Tableau lignes={data ?? []}
      colonnes={[{ titre: "Produit", rendu: (a) => <strong>{a.article}</strong> }, { titre: "Client", rendu: (a) => a.client },
        { titre: "Note", rendu: (a) => `${a.note}/5` }, { titre: "Statut", rendu: (a) => <Statut valeur={a.statut} /> }]}
      detail={(a) => <p>{a.client} sur {a.article} ({a.note}/5) : {a.commentaire || "aucun commentaire"}</p>}
      actions={(a) => (
        <>
          {a.statut !== "publie" && <Modal classe="btn-link" titre="Publier cet avis ?" bouton={<Icone I={Check} nom="Publier" />}
            valider={moderer(a.id, "publie")}><p>{a.commentaire}</p></Modal>}
          {a.statut !== "masque" && <Modal classe="btn-link" titre="Masquer cet avis ?" bouton={<Icone I={EyeOff} nom="Masquer" />}
            valider={moderer(a.id, "masque")}><p>{a.commentaire}</p></Modal>}
        </>
      )} />
  );
}
