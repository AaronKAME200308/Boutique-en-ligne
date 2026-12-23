import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Modal } from "../composants/Modal";

export function FormZone({ zone, fini }: { zone?: any; fini: () => Promise<unknown> }) {
  const depart = { nom: zone?.nom ?? "", active: zone?.active ?? true,
    frais: zone?.montant_frais ?? "", gratuit: zone?.gratuit_a_partir_de ?? "" };
  const [f, setF] = useState(depart);
  const valider = async () => {
    const corps = { nom: f.nom, active: f.active };
    const z = zone ? await api(`/admin/zones/${zone.id}`, "PUT", corps) : await api("/admin/zones", "POST", corps);
    await api(`/admin/zones/${z.id}/tarif`, "PUT",
      { montant_frais: Number(f.frais), gratuit_a_partir_de: f.gratuit === "" ? null : Number(f.gratuit) });
    if (!zone) setF(depart);
    await fini();
  };
  return (
    <Modal titre={zone ? "Modifier la zone" : "Nouvelle zone"} valider={valider} classe={zone ? "btn-link" : "btn-primary gap-2"}
      bouton={zone ? <><Pencil aria-hidden className="size-5" /><span className="sr-only">Modifier</span></> : <><Plus aria-hidden className="size-5" />Ajouter une zone</>}>
      <Champ label="Nom" required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />
      <Champ label="Frais de livraison (FCFA)" type="number" min={0} required value={f.frais} onChange={(e) => setF({ ...f, frais: e.target.value })} />
      <Champ label="Gratuit à partir de (facultatif)" type="number" min={0} value={f.gratuit} onChange={(e) => setF({ ...f, gratuit: e.target.value })} />
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="!size-6 !min-h-0 accent-brand" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
        Zone active
      </label>
    </Modal>
  );
}
