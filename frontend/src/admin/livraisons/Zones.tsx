import { Trash2 } from "lucide-react";
import { api } from "../../api";
import { fcfa } from "../../ui";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { FormZone } from "./FormZone";

const montant = (n: number | null) => (n === null ? "Aucun" : fcfa(n));

export function Zones() {
  const { data, charger } = useCharger<any[]>("/admin/zones");
  return (
    <section className="grid gap-4">
      <div><FormZone fini={charger} /></div>
      <Tableau lignes={data ?? []}
        colonnes={[{ titre: "Zone", rendu: (z) => <strong>{z.nom}</strong> },
          { titre: "Frais", rendu: (z) => montant(z.montant_frais) },
          { titre: "Gratuit dès", rendu: (z) => montant(z.gratuit_a_partir_de) },
          { titre: "État", rendu: (z) => (z.active ? "Active" : "Désactivée") }]}
        detail={(z) => <p>{z.nom} : frais {montant(z.montant_frais)}, gratuité dès {montant(z.gratuit_a_partir_de)}, zone {z.active ? "active" : "désactivée"}.</p>}
        actions={(z) => (
          <>
            <FormZone key={JSON.stringify(z)} zone={z} fini={charger} />
            <Modal classe="btn-link" titre={`Supprimer « ${z.nom} » ?`}
              bouton={<><Trash2 aria-hidden className="size-5" /><span className="sr-only">Supprimer</span></>}
              valider={async () => { await api(`/admin/zones/${z.id}`, "DELETE"); await charger(); }}>
              <p>Si la zone a déjà servi à une livraison, elle sera seulement désactivée.</p>
            </Modal>
          </>
        )} />
    </section>
  );
}
