import { fcfa } from "../../ui";
import { Squelettes } from "../../etats";
import { Camembert } from "../composants/Camembert";
import { useCharger } from "../composants/useCharger";
import { Produits } from "./Produits";
import { FormCategorie } from "./FormCategorie";

export function Detail({ id, categories, ouvrir, retour, majArbre }: {
  id: number; categories: any[]; ouvrir: (id: number) => void; retour: () => void; majArbre: () => Promise<unknown>;
}) {
  const { data, charger } = useCharger<any>(`/admin/categories-arbre/${id}`);
  if (!data || data.categorie.id !== id) return <Squelettes />;
  const fini = async () => { await charger(); await majArbre(); };
  const parts = (k: "ca" | "vendus") => data.produits.map((p: any) => ({ label: p.nom, valeur: Number(p[k]) }));
  return (
    <section className="grid gap-6">
      <div><button className="btn-link" onClick={retour}>← Toutes les catégories</button></div>
      <h2 className="font-display text-3xl font-semibold">{data.categorie.nom}</h2>
      <Produits categorie={id} produits={data.produits} fini={fini} />
      <div className="grid gap-3">
        <h3 className="text-lg font-bold">Sous-catégories</h3>
        <div><FormCategorie key={id} categories={categories} parent={id} fini={fini} /> Ajouter une sous-catégorie</div>
        {!data.sous_categories.length && <p className="text-muted">Aucune.</p>}
        <div className="flex flex-wrap gap-2">
          {data.sous_categories.map((s: any) => <button key={s.id} onClick={() => ouvrir(s.id)}>{s.nom} ({s.produits})</button>)}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Camembert titre="Chiffre d’affaires par produit" parts={parts("ca")} />
        <Camembert titre="Unités vendues par produit" parts={parts("vendus")} />
      </div>
      <div className="grid gap-2">
        <h3 className="text-lg font-bold">Promotions ciblant la catégorie</h3>
        {!data.promotions.length && <p className="text-muted">Aucune. Elles se créent dans la page Promotions.</p>}
        {data.promotions.map((p: any) => (
          <p key={p.id} className="card !p-4">
            <strong>{p.nom}</strong> : {p.type_reduction === "pourcentage" ? `${p.valeur} %` : fcfa(p.valeur)},
            {!p.active ? " désactivée" : new Date(p.fin) < new Date() ? " terminée" : " active"}
          </p>
        ))}
      </div>
    </section>
  );
}
