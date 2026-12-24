import { useState } from "react";
import { Pencil } from "lucide-react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";

export function PrixVariante({ variante, fini }: { variante: any; fini: () => Promise<unknown> }) {
  const [prix, setPrix] = useState(String(variante.prix));
  return (
    <Modal classe="btn-link" titre={`Prix : ${variante.sku}`} bouton={<Icone I={Pencil} nom="Modifier le prix" />}
      valider={async () => {
        await api(`/admin/variantes/${variante.id}`, "PATCH", { prix_vente: prix === "" ? null : Number(prix) });
        await fini();
      }}>
      <Champ label="Prix (vide : prix de l’article)" type="number" min={0} value={prix} onChange={(e) => setPrix(e.target.value)} />
    </Modal>
  );
}
