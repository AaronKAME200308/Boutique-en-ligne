import { api } from "../../api";
import { fcfa, Titre } from "../../ui";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { Formulaire, type Def } from "./Formulaire";

const taxe: Def[] = [["nom", "Nom"], ["taux", "Taux (%)", "number"], ["debut", "Début", "date"], ["fin", "Fin (pour désactiver)", "date"]];

export function Taxes() {
  const taxes = useCharger<any[]>("/admin/taxes");
  const fid = useCharger<any[]>("/admin/fidelite");
  const sauver = async (v: any, id?: number) => {
    const corps = { nom: v.nom, taux: Number(v.taux), debut: v.debut, fin: v.fin || null };
    await api(id ? `/admin/taxes/${id}` : "/admin/taxes", id ? "PUT" : "POST", corps);
    await taxes.charger();
  };
  const p = fid.data?.[0];
  return (
    <div className="grid gap-6">
      <Titre sous="Les taxes s’ajoutent aux prix saisis">Taxes et fidélité</Titre>
      <div><Formulaire titre="Nouvelle taxe" ajout="Ajouter une taxe" champs={taxe} envoyer={(v) => sauver(v)} /></div>
      <Tableau lignes={taxes.data ?? []}
        colonnes={[{ titre: "Nom", rendu: (t) => <strong>{t.nom}</strong> }, { titre: "Taux", rendu: (t) => `${Number(t.taux)} %` },
          { titre: "Période", rendu: (t) => `${t.debut} → ${t.fin ?? "sans fin"}` }]}
        detail={(t) => <p>{t.nom} : {Number(t.taux)} %, depuis le {t.debut}.</p>}
        actions={(t) => <Formulaire key={JSON.stringify(t)} titre={`Modifier ${t.nom}`} champs={taxe} initial={t} envoyer={(v) => sauver(v, t.id)} />} />
      <div className="card flex items-center gap-3">
        <div className="flex-1">
          <h2 className="font-bold">Programme de fidélité</h2>
          <p className="text-sm text-muted">{p ? `1 point par ${fcfa(p.fcfa_par_point)}, valeur ${fcfa(p.valeur_point)}, ${p.actif ? "actif" : "désactivé"}` : "Non configuré"}</p>
        </div>
        {fid.data && <Formulaire key={JSON.stringify(p)} titre="Programme de fidélité" initial={p}
          champs={[["fcfa_par_point", "FCFA dépensés pour 1 point", "number"], ["valeur_point", "Valeur d’un point (FCFA)", "number"], ["actif", "Actif", "checkbox"]]}
          envoyer={async (v) => {
            await api("/admin/fidelite", "PUT", { fcfa_par_point: Number(v.fcfa_par_point), valeur_point: Number(v.valeur_point),
              validite_jours: p?.validite_jours ?? null, actif: v.actif === "" ? true : v.actif });
            await fid.charger();
          }} />}
      </div>
    </div>
  );
}
