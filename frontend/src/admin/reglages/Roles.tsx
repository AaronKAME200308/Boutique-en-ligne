import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { api } from "../../api";
import { Titre } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { Supprimer } from "./Actions";
import { Formulaire } from "./Formulaire";

const modules = ["catalogue", "stock", "commandes", "paiements", "utilisateurs", "livraison", "sav", "contenu", "promotions", "achats", "finance", "documents", "parametres"];
const actions = ["consulter", "creer", "modifier", "valider", "annuler", "exporter", "administrer"];

function Droits({ role, fini }: { role: any; fini: () => Promise<unknown> }) {
  const [choix, setChoix] = useState<string[]>(role.droits);
  return (
    <Modal classe="btn-link" titre={`Droits : ${role.nom}`} bouton={<Icone I={ShieldCheck} nom="Droits" />} valider={async () => {
      await api(`/admin/roles/${role.nom}/permissions`, "PUT", choix.map((d) => ({ module: d.split(":")[0], action: d.split(":")[1] })));
      await fini();
    }}>
      <div className="grid max-h-[50vh] gap-3 overflow-auto">
        {modules.map((m) => (
          <fieldset key={m} className="flex flex-wrap gap-x-4 border-b border-line pb-2">
            <legend className="font-bold">{m}</legend>
            {actions.map((a) => (
              <label key={a} className="flex min-h-11 items-center gap-1 text-sm">
                <input type="checkbox" className="!size-5 !min-h-0 accent-brand" checked={choix.includes(`${m}:${a}`)}
                  onChange={(e) => setChoix(e.target.checked ? [...choix, `${m}:${a}`] : choix.filter((x) => x !== `${m}:${a}`))} />{a}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </Modal>
  );
}

export function Roles() {
  const { data, charger } = useCharger<any[]>("/admin/roles");
  return (
    <>
      <Titre sous="Les rôles s’attribuent dans la page Utilisateurs">Rôles et droits</Titre>
      <div className="mb-4"><Formulaire titre="Nouveau rôle" ajout="Ajouter un rôle" champs={[["nom", "Nom (minuscules et _)"]]}
        envoyer={async (v) => { await api("/admin/roles", "POST", { nom: v.nom }); await charger(); }} /></div>
      <Tableau lignes={data ?? []}
        colonnes={[{ titre: "Rôle", rendu: (r) => <strong>{r.nom}</strong> }, { titre: "Membres", rendu: (r) => r.membres },
          { titre: "Droits", rendu: (r) => (r.nom === "super_admin" ? "Tous" : r.droits.length) }]}
        detail={(r) => <p>{r.nom === "super_admin" ? "Accès complet." : r.droits.join(", ") || "Aucun droit."}</p>}
        actions={(r) => !["super_admin", "client"].includes(r.nom) && (
          <>
            <Droits key={r.droits.join()} role={r} fini={charger} />
            {!["employe", "livreur"].includes(r.nom) && <Supprimer chemin={`/admin/roles/${r.id}`} nom={r.nom} fini={charger} />}
          </>
        )} />
    </>
  );
}
