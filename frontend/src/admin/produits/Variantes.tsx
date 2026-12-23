import { useState } from "react";
import { api } from "../../api";
import { Champ, fcfa, Vide } from "../../ui";
import { Modal } from "../composants/Modal";
import { Selection } from "../Outils";
import type { Onglet } from "./Fiche";

export function Variantes({ data, charger }: Onglet) {
  const [sku, setSku] = useState("");
  const [prix, setPrix] = useState("");
  const [valeurs, setValeurs] = useState<string[]>([]);
  return (
    <section className="grid gap-3">
      <div>
        <Modal bouton="Ajouter une variante" titre="Nouvelle variante" valider={async () => {
          if (!valeurs.length) throw new Error("Choisissez au moins une option");
          await api(`/admin/articles/${data.article.id}/variantes`, "POST",
            { sku, prix_vente: prix === "" ? null : Number(prix), valeurs: valeurs.map(Number) });
          setSku(""); setPrix(""); setValeurs([]);
          await charger();
        }}>
          <Champ label="SKU" required value={sku} onChange={(e) => setSku(e.target.value)} />
          <Champ label="Prix (vide : prix de l’article)" type="number" min={0} value={prix} onChange={(e) => setPrix(e.target.value)} />
          <Selection de="valeurs" multi valeur={valeurs} changer={setValeurs} />
        </Modal>
      </div>
      {!data.variantes.length && <Vide>Aucune variante.</Vide>}
      {data.variantes.map((v: any) => (
        <div key={v.id} className="card flex flex-wrap items-center justify-between gap-3">
          <span><strong>{v.sku}</strong> · {fcfa(v.prix_vente ?? data.article.prix_vente)}{v.disponible ? "" : " · retirée"}</span>
          <Modal bouton={v.disponible ? "Retirer de la vente" : "Remettre en vente"} classe={v.disponible ? "btn-danger" : ""}
            titre={`Variante ${v.sku}`} valider={async () => {
              await api(`/admin/variantes/${v.id}`, "PATCH", { disponible: !v.disponible });
              await charger();
            }} />
        </div>
      ))}
    </section>
  );
}
