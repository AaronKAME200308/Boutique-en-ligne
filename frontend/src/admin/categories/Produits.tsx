import { useState } from "react";
import { useNavigate } from "react-router";
import { X } from "lucide-react";
import { api } from "../../api";
import { fcfa, Statut } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { Selection } from "../Outils";

export function Produits({ categorie, produits, fini }: { categorie: number; produits: any[]; fini: () => Promise<unknown> }) {
  const naviguer = useNavigate();
  const [choix, setChoix] = useState<string[]>([]);
  return (
    <div className="grid gap-3">
      <h3 className="text-lg font-bold">Produits</h3>
      <div>
        <Modal bouton="Ajouter des produits" titre="Ajouter à la catégorie" valider={async () => {
          if (!choix.length) throw new Error("Choisissez au moins un produit");
          for (const a of choix) await api(`/admin/articles/${a}/categories/${categorie}`, "PUT");
          setChoix([]);
          await fini();
        }}><Selection de="articles" multi valeur={choix} changer={setChoix} /></Modal>
      </div>
      <Tableau lignes={produits} ouvrir={(p) => naviguer(`/admin/articles/${p.id}`)}
        colonnes={[{ titre: "Produit", rendu: (p) => <strong>{p.nom}</strong> }, { titre: "Prix", rendu: (p) => fcfa(p.prix_vente) },
          { titre: "Vendus", rendu: (p) => p.vendus }, { titre: "Statut", rendu: (p) => <Statut valeur={p.statut} /> }]}
        actions={(p) => (
          <Modal classe="btn-link" titre={`Retirer « ${p.nom} » ?`} bouton={<Icone I={X} nom="Retirer de la catégorie" />}
            valider={async () => { await api(`/admin/produits/${p.id}/categories/${categorie}`, "DELETE"); await fini(); }} />
        )} />
    </div>
  );
}
