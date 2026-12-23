import { useState } from "react";
import { api } from "../../api";
import { Vide } from "../../ui";
import { Modal } from "../composants/Modal";
import { Selection } from "../Outils";
import type { Onglet } from "./Fiche";

export function Categories({ data, charger }: Onglet) {
  const [choix, setChoix] = useState("");
  const base = `/admin/articles/${data.article.id}/categories`;
  return (
    <section className="grid gap-3">
      <div>
        <Modal bouton="Ajouter une catégorie" titre="Classer le produit" valider={async () => {
          if (!choix) throw new Error("Choisissez une catégorie");
          await api(`${base}/${choix}`, "PUT");
          setChoix("");
          await charger();
        }}><Selection de="categories" valeur={choix} changer={setChoix} /></Modal>
      </div>
      {!data.categories.length && <Vide>Aucune catégorie.</Vide>}
      {data.categories.map((k: any) => (
        <div key={k.id} className="card flex items-center justify-between">
          {k.nom}
          <Modal bouton="Retirer" classe="btn-danger" titre={`Retirer « ${k.nom} » ?`} valider={async () => {
            await api(`/admin/produits/${data.article.id}/categories/${k.id}`, "DELETE");
            await charger();
          }} />
        </div>
      ))}
    </section>
  );
}
