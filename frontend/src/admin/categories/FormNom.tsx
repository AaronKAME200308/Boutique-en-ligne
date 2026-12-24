import { useState, type ReactNode } from "react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Modal } from "../composants/Modal";

export function FormNom({ titre, bouton, classe = "btn-link", chemin, methode, cle = "nom", depart = "", fini }: {
  titre: string; bouton: ReactNode; classe?: string; chemin: string; methode: "POST" | "PUT";
  cle?: "nom" | "valeur"; depart?: string; fini: () => Promise<unknown>;
}) {
  const [valeur, setValeur] = useState(depart);
  return (
    <Modal titre={titre} bouton={bouton} classe={classe} valider={async () => {
      await api(chemin, methode, { [cle]: valeur });
      if (methode === "POST") setValeur("");
      await fini();
    }}>
      <Champ label="Nom" required value={valeur} onChange={(e) => setValeur(e.target.value)} />
    </Modal>
  );
}
