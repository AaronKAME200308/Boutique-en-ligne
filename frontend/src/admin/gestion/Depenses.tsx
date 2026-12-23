import { Trash2 } from "lucide-react";
import { api } from "../../api";
import { fcfa } from "../../ui";
import { Camembert } from "../composants/Camembert";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { FormDepense } from "./FormDepense";

export function Depenses() {
  const { data, charger } = useCharger<any[]>("/admin/depenses");
  const totaux: Record<string, number> = {};
  data?.forEach((d) => { totaux[d.categorie] = (totaux[d.categorie] ?? 0) + d.montant_depense; });
  return (
    <section className="grid gap-4">
      <div><FormDepense fini={charger} /></div>
      <Camembert titre="Répartition des 200 dernières dépenses" parts={Object.entries(totaux).map(([label, valeur]) => ({ label, valeur }))} />
      <Tableau lignes={data ?? []}
        colonnes={[{ titre: "Date", rendu: (d) => d.date_depense }, { titre: "Catégorie", rendu: (d) => d.categorie },
          { titre: "Montant", rendu: (d) => <strong>{fcfa(d.montant_depense)}</strong> }]}
        detail={(d) => <p>{d.categorie}, {fcfa(d.montant_depense)}, le {d.date_depense}.<br />{d.description}</p>}
        actions={(d) => (
          <>
            <FormDepense key={JSON.stringify(d)} depense={d} fini={charger} />
            <Modal classe="btn-link" titre="Supprimer cette dépense ?" bouton={<Icone I={Trash2} nom="Supprimer" />}
              valider={async () => { await api(`/admin/depenses/${d.id}`, "DELETE"); await charger(); }} />
          </>
        )} />
    </section>
  );
}
