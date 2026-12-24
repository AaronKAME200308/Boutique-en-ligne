import { PackageCheck, Trash2 } from "lucide-react";
import { api } from "../../api";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";

export function Inspection({ ligne, fini }: { ligne: any; fini: () => Promise<unknown> }) {
  const choisir = (resultat: string) => async () => {
    await api(`/admin/sav/lignes/${ligne.id}/inspection`, "POST", { resultat });
    await fini();
  };
  return (
    <div className="flex gap-1">
      <Modal classe="btn-link" titre="Remettre en stock ?" bouton={<Icone I={PackageCheck} nom="Remettre en stock" />} valider={choisir("remis_en_stock")} />
      <Modal classe="btn-link" titre="Mettre au rebut ?" bouton={<Icone I={Trash2} nom="Mettre au rebut" />} valider={choisir("rebut")} />
    </div>
  );
}
