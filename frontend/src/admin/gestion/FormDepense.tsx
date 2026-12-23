import { useState } from "react";
import { Pencil } from "lucide-react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";

export function FormDepense({ depense, fini }: { depense?: any; fini: () => Promise<unknown> }) {
  const depart = { categorie: depense?.categorie ?? "", montant_depense: depense?.montant_depense ?? "",
    date_depense: depense?.date_depense ?? new Date().toISOString().slice(0, 10), description: depense?.description ?? "" };
  const [f, setF] = useState(depart);
  const champ = (k: keyof typeof f, label: string, type = "text", requis = true) => (
    <Champ label={label} type={type} required={requis} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
  );
  return (
    <Modal titre={depense ? "Modifier la dépense" : "Nouvelle dépense"} classe={depense ? "btn-link" : "btn-primary"}
      bouton={depense ? <Icone I={Pencil} nom="Modifier" /> : "Ajouter une dépense"}
      valider={async () => {
        await api(depense ? `/admin/depenses/${depense.id}` : "/admin/depenses", depense ? "PUT" : "POST",
          { ...f, montant_depense: Number(f.montant_depense) });
        if (!depense) setF(depart);
        await fini();
      }}>
      {champ("categorie", "Catégorie (loyer, publicité…)")}
      {champ("montant_depense", "Montant (FCFA)", "number")}
      {champ("date_depense", "Date", "date")}
      {champ("description", "Description", "text", false)}
    </Modal>
  );
}
