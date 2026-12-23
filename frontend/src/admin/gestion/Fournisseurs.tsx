import { Trash2 } from "lucide-react";
import { api } from "../../api";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { FormFournisseur } from "./FormFournisseur";

export function Fournisseurs() {
  const { data, charger } = useCharger<any[]>("/admin/fournisseurs");
  return (
    <section className="grid gap-4">
      <div><FormFournisseur fini={charger} /></div>
      <Tableau lignes={data ?? []}
        colonnes={[{ titre: "Nom", rendu: (f) => <strong>{f.nom}</strong> }, { titre: "Téléphone", rendu: (f) => f.telephone },
          { titre: "État", rendu: (f) => (f.actif ? "Actif" : "Désactivé") }]}
        detail={(f) => <p>{f.nom}<br />{f.telephone}<br />{f.email}<br />{f.adresse}</p>}
        actions={(f) => (
          <>
            <FormFournisseur key={JSON.stringify(f)} fournisseur={f} fini={charger} />
            <Modal classe="btn-link" titre={`Supprimer « ${f.nom} » ?`} bouton={<Icone I={Trash2} nom="Supprimer" />}
              valider={async () => { await api(`/admin/fournisseurs/${f.id}`, "DELETE"); await charger(); }}>
              <p>S’il a déjà des achats, il sera seulement désactivé.</p>
            </Modal>
          </>
        )} />
    </section>
  );
}
