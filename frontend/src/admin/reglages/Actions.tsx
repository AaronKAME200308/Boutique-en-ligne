import { Pencil, Trash2 } from "lucide-react";
import { api } from "../../api";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";

export const bouton = (modif: boolean, texte: string) => ({
  classe: modif ? "btn-link" : "btn-primary",
  bouton: modif ? <Icone I={Pencil} nom="Modifier" /> : texte,
});

export function Supprimer({ chemin, nom, fini }: { chemin: string; nom: string; fini: () => Promise<unknown> }) {
  return (
    <Modal classe="btn-link" titre={`Supprimer « ${nom} » ?`} bouton={<Icone I={Trash2} nom="Supprimer" />}
      valider={async () => { await api(chemin, "DELETE"); await fini(); }} />
  );
}
