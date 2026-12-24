import { useState } from "react";
import { ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import { api } from "../../api";
import { Vide } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { useCharger } from "../composants/useCharger";
import { Detail } from "./Detail";
import { FormCategorie } from "./FormCategorie";

export function Arbre() {
  const { data, charger } = useCharger<any[]>("/admin/categories-arbre");
  const [ouvertes, setOuvertes] = useState<number[]>([]);
  const [choisie, setChoisie] = useState<number | null>(null);
  const liste = data ?? [];
  if (choisie) return <Detail id={choisie} categories={liste} ouvrir={setChoisie}
    retour={() => { setChoisie(null); charger(); }} majArbre={charger} />;

  const branche = (parent: number | null, niveau: number): React.ReactNode =>
    liste.filter((k) => k.parent_id === parent).map((k) => {
      const enfants = liste.some((x) => x.parent_id === k.id);
      const ouverte = ouvertes.includes(k.id);
      return (
        <li key={k.id} className="grid gap-2">
          <div className="card flex flex-wrap items-center gap-2 !p-2" style={{ marginLeft: `${Math.min(niveau, 4)}rem` }}>
            {enfants ? (
              <button className="btn-link" aria-expanded={ouverte}
                onClick={() => setOuvertes(ouverte ? ouvertes.filter((i) => i !== k.id) : [...ouvertes, k.id])}>
                <Icone I={ouverte ? ChevronDown : ChevronRight} nom={ouverte ? "Replier" : "Déplier"} />
              </button>
            ) : <span aria-hidden className="w-11" />}
            <button className="btn-link min-w-0 flex-1 !justify-start !text-ink" onClick={() => setChoisie(k.id)}>
              {k.nom} <span className="ml-2 text-xs text-muted">{k.produits} produit(s)</span>
            </button>
            <div className="ml-auto flex">
              <FormCategorie categories={liste} parent={k.id} fini={charger} />
              <FormCategorie key={JSON.stringify(k)} categories={liste} categorie={k} fini={charger} />
              <Modal classe="btn-link" titre={`Supprimer « ${k.nom} » ?`} bouton={<Icone I={Trash2} nom="Supprimer" />}
                valider={async () => { await api(`/admin/categories-arbre/${k.id}`, "DELETE"); await charger(); }}>
                <p>Les sous-catégories remontent d’un niveau et les produits sont conservés.</p>
              </Modal>
            </div>
          </div>
          {ouverte && <ul className="grid gap-2">{branche(k.id, niveau + 1)}</ul>}
        </li>
      );
    });

  return (
    <section className="grid gap-4">
      <div><FormCategorie categories={liste} fini={charger} /></div>
      {data && !data.length ? <Vide>Aucune catégorie.</Vide> : <ul className="grid gap-2">{branche(null, 0)}</ul>}
    </section>
  );
}
