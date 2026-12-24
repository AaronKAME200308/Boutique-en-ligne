import { useState } from "react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Modal } from "../composants/Modal";

const vide = { code: "", limite_totale: "", limite_par_client: "", minimum_commande: "" };

export function FormCode({ promotion, fini }: { promotion: number; fini: () => Promise<unknown> }) {
  const [f, setF] = useState(vide);
  const champ = (k: keyof typeof vide, label: string, type = "number") => (
    <Champ label={label} type={type} required={k === "code"} min={type === "number" ? 1 : undefined}
      value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
  );
  return (
    <Modal bouton="Ajouter un code" titre="Nouveau code promo" valider={async () => {
      await api(`/admin/promotions/${promotion}/codes`, "POST", {
        code: f.code, limite_totale: Number(f.limite_totale) || null, limite_par_client: Number(f.limite_par_client) || null,
        minimum_commande: Number(f.minimum_commande) || 0,
      });
      setF(vide);
      await fini();
    }}>
      {champ("code", "Code (lettres et chiffres)", "text")}
      {champ("limite_totale", "Utilisations au total (facultatif)")}
      {champ("limite_par_client", "Utilisations par client (facultatif)")}
      {champ("minimum_commande", "Commande minimale en FCFA (facultatif)")}
    </Modal>
  );
}
