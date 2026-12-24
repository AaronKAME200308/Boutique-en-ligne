import { useState } from "react";
import { Pencil } from "lucide-react";
import { api } from "../../api";
import { Champ, Choix } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Selection } from "../Outils";

// Date ISO vers le format du champ datetime-local (heure de l'appareil)
const local = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function FormPromotion({ promo, fini }: { promo?: any; fini: () => Promise<unknown> }) {
  const depart = {
    nom: promo?.nom ?? "", type_reduction: promo?.type_reduction ?? "pourcentage", valeur: String(promo?.valeur ?? ""),
    debut: local(promo?.debut), fin: local(promo?.fin), active: !!promo?.active, cumulable: !!promo?.cumulable,
    articles: (promo?.articles ?? []).map(String) as string[], categories: (promo?.categories ?? []).map(String) as string[],
  };
  const [f, setF] = useState(depart);
  const maj = (x: Partial<typeof depart>) => setF((avant) => ({ ...avant, ...x }));

  const valider = async () => {
    const { articles, categories, ...reste } = f;
    await api(promo ? `/admin/promotions/${promo.id}` : "/admin/promotions", promo ? "PUT" : "POST", {
      ...reste, valeur: Number(f.valeur), debut: new Date(f.debut).toISOString(), fin: new Date(f.fin).toISOString(),
      // réglages sans champ à l'écran : on les conserve
      priorite: promo?.priorite ?? 0, plafond: promo?.plafond ?? null, limite_utilisations: promo?.limite_utilisations ?? null,
      toute_boutique: !articles.length && !categories.length,
      cibles: [...articles.map((i) => ({ article_id: Number(i) })), ...categories.map((i) => ({ categorie_id: Number(i) }))],
    });
    if (!promo) setF(depart);
    await fini();
  };

  const coche = (k: "active" | "cumulable", label: string) => (
    <label className="flex items-center gap-2 text-sm font-semibold">
      <input type="checkbox" className="!size-6 !min-h-0 accent-brand" checked={f[k]} onChange={(e) => maj({ [k]: e.target.checked })} />{label}
    </label>
  );
  return (
    <Modal titre={promo ? "Modifier la promotion" : "Nouvelle promotion"} valider={valider} classe={promo ? "btn-link" : "btn-primary"}
      bouton={promo ? <Icone I={Pencil} nom="Modifier" /> : "Ajouter une promotion"}>
      <Champ label="Nom" required value={f.nom} onChange={(e) => maj({ nom: e.target.value })} />
      <Choix label="Type" value={f.type_reduction} onChange={(e) => maj({ type_reduction: e.target.value })}>
        <option value="pourcentage">Pourcentage</option><option value="montant">Montant fixe (FCFA)</option>
      </Choix>
      <Champ label="Valeur" type="number" min={1} max={f.type_reduction === "pourcentage" ? 100 : undefined} required value={f.valeur} onChange={(e) => maj({ valeur: e.target.value })} />
      <Champ label="Début" type="datetime-local" required value={f.debut} onChange={(e) => maj({ debut: e.target.value })} />
      <Champ label="Fin" type="datetime-local" required value={f.fin} onChange={(e) => maj({ fin: e.target.value })} />
      <p className="text-sm text-muted">Sans article ni catégorie cochés, la promotion vise toute la boutique.</p>
      <div className="text-sm font-semibold">Articles<Selection de="articles" multi valeur={f.articles} changer={(articles) => maj({ articles })} /></div>
      <div className="text-sm font-semibold">Catégories<Selection de="categories" multi valeur={f.categories} changer={(categories) => maj({ categories })} /></div>
      {coche("active", "Active")}{coche("cumulable", "Cumulable avec les autres")}
    </Modal>
  );
}
