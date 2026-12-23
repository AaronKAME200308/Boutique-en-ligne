import { useState } from "react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Modal } from "../composants/Modal";
import { Selection } from "../Outils";

const vide = { stock_id: "", quantite: "", cout_unitaire: "" };

export function FormAchat({ fini }: { fini: () => Promise<unknown> }) {
  const [fournisseur, setFournisseur] = useState("");
  const [lignes, setLignes] = useState([vide]);
  const changer = (i: number, x: object) => setLignes(lignes.map((l, j) => (j === i ? { ...l, ...x } : l)));
  return (
    <Modal bouton="Ajouter un achat" titre="Commande d’achat" valider={async () => {
      if (!fournisseur || lignes.some((l) => !l.stock_id)) throw new Error("Choisissez le fournisseur et les articles");
      await api("/admin/achats", "POST", { fournisseur_id: Number(fournisseur), lignes: lignes.map((l) =>
        ({ stock_id: Number(l.stock_id), quantite: Number(l.quantite), cout_unitaire: Number(l.cout_unitaire) })) });
      setFournisseur(""); setLignes([vide]);
      await fini();
    }}>
      <Selection de="fournisseurs" valeur={fournisseur} changer={setFournisseur} />
      <div className="grid max-h-72 gap-3 overflow-auto">
        {lignes.map((l, i) => (
          <div key={i} className="grid gap-2 border-b border-line pb-3">
            <Selection de="stocks" valeur={l.stock_id} changer={(stock_id) => changer(i, { stock_id })} />
            <Champ label="Quantité" type="number" min={1} required value={l.quantite} onChange={(e) => changer(i, { quantite: e.target.value })} />
            <Champ label="Coût unitaire" type="number" min={0} required value={l.cout_unitaire} onChange={(e) => changer(i, { cout_unitaire: e.target.value })} />
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setLignes([...lignes, vide])}>Ajouter une ligne</button>
    </Modal>
  );
}
