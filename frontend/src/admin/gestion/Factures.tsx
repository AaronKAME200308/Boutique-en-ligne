import { useState } from "react";
import { Banknote } from "lucide-react";
import { api } from "../../api";
import { Champ, fcfa } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";

export function Factures() {
  const { data, charger } = useCharger<any[]>("/admin/factures-fournisseurs");
  const [montant, setMontant] = useState("");
  return (
    <Tableau lignes={data ?? []}
      colonnes={[{ titre: "Facture", rendu: (f) => <strong>{f.numero}</strong> }, { titre: "Échéance", rendu: (f) => f.echeance ?? "Aucune" },
        { titre: "Total", rendu: (f) => fcfa(f.total) }, { titre: "Solde dû", rendu: (f) => fcfa(Number(f.solde)) }]}
      detail={(f) => <p>Facture {f.numero}, achat n° {f.commande_achat_id}. Reste à payer : {fcfa(Number(f.solde))}.</p>}
      actions={(f) => Number(f.solde) > 0 && (
        <Modal classe="btn-link" titre={`Payer la facture ${f.numero}`} bouton={<Icone I={Banknote} nom="Payer" />} valider={async () => {
          await api(`/admin/factures-fournisseurs/${f.id}/paiements`, "POST", { montant_paye: Number(montant) });
          setMontant("");
          await charger();
        }}>
          <Champ label={`Montant (maximum ${f.solde})`} type="number" min={1} max={f.solde} required value={montant} onChange={(e) => setMontant(e.target.value)} />
        </Modal>
      )} />
  );
}
