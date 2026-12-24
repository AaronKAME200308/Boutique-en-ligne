import { api } from "../../api";
import { Titre } from "../../ui";
import { useCharger } from "../composants/useCharger";
import { Supprimer } from "./Actions";
import { Formulaire } from "./Formulaire";

const infos = [["nom_boutique", "Nom de la boutique"], ["telephone", "Téléphone"], ["email", "E-mail"], ["adresse", "Adresse"],
  ["horaires", "Horaires"], ["numero_mtn", "Numéro MTN MoMo"], ["numero_orange", "Numéro Orange Money"]];

export function Boutique() {
  const { data, charger } = useCharger<any[]>("/admin/parametres");
  return (
    <>
      <Titre sous="Ces informations sont publiques">Infos boutique</Titre>
      <div className="grid gap-3">
        {data && infos.map(([cle, nom]) => {
          const valeur = data.find((p) => p.cle === cle)?.valeur;
          return (
            <div key={cle} className="card flex items-center gap-2 !p-4">
              <div className="min-w-0 flex-1"><p className="text-sm text-muted">{nom}</p><p className="break-words font-semibold">{valeur ?? "Non renseigné"}</p></div>
              <Formulaire key={String(valeur)} titre={nom} champs={[["valeur", nom]]} initial={{ valeur }}
                envoyer={async (v) => { await api(`/admin/parametres/${cle}`, "PUT", { valeur: v.valeur, public: true }); await charger(); }} />
              {valeur && <Supprimer chemin={`/admin/parametres/${cle}`} nom={nom} fini={charger} />}
            </div>
          );
        })}
      </div>
    </>
  );
}
