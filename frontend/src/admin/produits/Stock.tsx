import { useState } from "react";
import { api } from "../../api";
import { Champ, Choix, Vide } from "../../ui";
import { Modal } from "../composants/Modal";
import type { Onglet } from "./Fiche";

export function Stock({ data, charger }: Onglet) {
  const [f, setF] = useState({ variante: "", delta: "", motif: "" });
  const choix = data.variantes.length ? data.variantes : null;
  return (
    <section className="grid gap-3">
      <div>
        <Modal bouton="Ajouter un mouvement" titre="Ajuster le stock" valider={async () => {
          if (choix && !f.variante) throw new Error("Choisissez une variante");
          await api("/admin/stocks/ajustements", "POST", { article_id: data.article.id,
            variante_id: Number(f.variante) || null, delta: Number(f.delta), motif: f.motif });
          setF({ variante: "", delta: "", motif: "" });
          await charger();
        }}>
          {choix && (
            <Choix label="Variante" value={f.variante} onChange={(e) => setF({ ...f, variante: e.target.value })}>
              <option value="">Choisir</option>
              {choix.map((v: any) => <option key={v.id} value={v.id}>{v.sku}</option>)}
            </Choix>
          )}
          <Champ label="Quantité (négative pour retirer)" type="number" required value={f.delta} onChange={(e) => setF({ ...f, delta: e.target.value })} />
          <Champ label="Motif" required value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })} />
        </Modal>
      </div>
      {!data.stocks.length && <Vide>Aucun stock.</Vide>}
      {data.stocks.map((s: any) => (
        <div key={s.id} className="card">
          <strong>{s.nom}</strong> : {s.quantite_physique} en rayon, {s.quantite_reservee} réservé, {s.quantite_disponible} disponible
        </div>
      ))}
    </section>
  );
}
