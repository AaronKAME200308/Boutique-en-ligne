import { useState } from "react";
import { BellRing } from "lucide-react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";

export function Seuil({ produit, fini }: { produit: any; fini: () => Promise<unknown> }) {
  const [seuil, setSeuil] = useState(String(produit.seuil));
  return (
    <Modal classe="btn-link" titre={`Seuil d’alerte : ${produit.nom}`} bouton={<Icone I={BellRing} nom="Régler le seuil" />}
      valider={async () => {
        await api(`/admin/stocks-produits/${produit.id}/seuil`, "PUT", { seuil: Number(seuil) });
        await fini();
      }}>
      <Champ label="Alerter quand le disponible est inférieur ou égal à" type="number" min={0} required value={seuil} onChange={(e) => setSeuil(e.target.value)} />
    </Modal>
  );
}
