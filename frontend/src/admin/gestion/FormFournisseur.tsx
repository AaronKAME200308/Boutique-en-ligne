import { useState } from "react";
import { Pencil } from "lucide-react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";

const champs = [["nom", "Nom"], ["telephone", "Téléphone"], ["email", "E-mail"], ["adresse", "Adresse"]];

export function FormFournisseur({ fournisseur, fini }: { fournisseur?: any; fini: () => Promise<unknown> }) {
  const depart: Record<string, string> = Object.fromEntries(champs.map(([k]) => [k, fournisseur?.[k] ?? ""]));
  const [f, setF] = useState(depart);
  return (
    <Modal titre={fournisseur ? "Modifier le fournisseur" : "Nouveau fournisseur"} classe={fournisseur ? "btn-link" : "btn-primary"}
      bouton={fournisseur ? <Icone I={Pencil} nom="Modifier" /> : "Ajouter un fournisseur"}
      valider={async () => {
        await api(fournisseur ? `/admin/fournisseurs/${fournisseur.id}` : "/admin/fournisseurs", fournisseur ? "PUT" : "POST", f);
        if (!fournisseur) setF(depart);
        await fini();
      }}>
      {champs.map(([k, nom]) => <Champ key={k} label={nom} required={k === "nom"} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />)}
    </Modal>
  );
}
