import { Trash2 } from "lucide-react";
import { api } from "../../api";
import { fcfa } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { FormCode } from "./FormCode";

export function Codes({ promo, retour }: { promo: any; retour: () => void }) {
  const { data, charger } = useCharger<any[]>(`/admin/promotions/${promo.id}/codes`);
  return (
    <section className="grid gap-4">
      <div><button className="btn-link" onClick={retour}>← Toutes les promotions</button></div>
      <h2 className="font-display text-3xl font-semibold">{promo.nom}</h2>
      <p className="text-muted">Dès qu’un code existe, la remise s’applique seulement aux clients qui le saisissent.</p>
      <div><FormCode promotion={promo.id} fini={charger} /></div>
      <Tableau lignes={data ?? []}
        colonnes={[{ titre: "Code", rendu: (k) => <strong>{k.code}</strong> },
          { titre: "Utilisé", rendu: (k) => `${k.utilisations}${k.limite_totale ? ` / ${k.limite_totale}` : ""}` },
          { titre: "Minimum", rendu: (k) => fcfa(k.minimum_commande) },
          { titre: "État", rendu: (k) => (k.desactive ? "Désactivé" : "Utilisable") }]}
        detail={(k) => <p>{k.code} : {k.utilisations} utilisation(s), limite par client {k.limite_par_client ?? "aucune"}.</p>}
        actions={(k) => !k.desactive && (
          <Modal classe="btn-link" titre={`Supprimer ${k.code} ?`} bouton={<Icone I={Trash2} nom="Supprimer" />}
            valider={async () => { await api(`/admin/codes/${k.id}`, "DELETE"); await charger(); }}>
            <p>Un code déjà utilisé est seulement désactivé. Supprimer le dernier code désactive la promotion.</p>
          </Modal>
        )} />
    </section>
  );
}
