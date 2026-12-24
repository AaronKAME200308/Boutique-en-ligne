import { useRef, useState } from "react";
import { api } from "../../api";
import { Champ, Choix, fcfa } from "../../ui";
import { Modal } from "../composants/Modal";

export function Remboursement({ demande, fini }: { demande: any; fini: () => Promise<unknown> }) {
  const [paiement, setPaiement] = useState("");
  const [montant, setMontant] = useState("");
  const cle = useRef(crypto.randomUUID()); // évite un double remboursement si on réessaie
  return (
    <div>
      <Modal bouton="Enregistrer un remboursement" titre="Remboursement" valider={async () => {
        await api(`/admin/sav/${demande.id}/remboursements`, "POST",
          { paiement_id: Number(paiement), montant_rembourse: Number(montant), cle_idempotence: cle.current });
        cle.current = crypto.randomUUID();
        setPaiement(""); setMontant("");
        await fini();
      }}>
        <Choix label="Paiement d’origine" required value={paiement} onChange={(e) => setPaiement(e.target.value)}>
          <option value="">Choisir</option>
          {demande.paiements.map((p: any) => <option key={p.id} value={p.id}>{p.methode.replaceAll("_", " ")} · {fcfa(p.montant_paye)}</option>)}
        </Choix>
        <Champ label="Montant (FCFA)" type="number" min={1} required value={montant} onChange={(e) => setMontant(e.target.value)} />
        <p className="text-sm text-muted">Ceci enregistre seulement le remboursement. Envoyez l’argent vous-même.</p>
      </Modal>
    </div>
  );
}
