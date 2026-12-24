import { useState } from "react";
import { Ticket, Trash2 } from "lucide-react";
import { api } from "../../api";
import { fcfa, Titre } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { Codes } from "./Codes";
import { FormPromotion } from "./FormPromotion";

const remise = (p: any) => (p.type_reduction === "pourcentage" ? `${p.valeur} %` : fcfa(p.valeur));
const date = (d: string) => new Date(d).toLocaleDateString("fr-FR");
function etat(p: any) {
  if (!p.active) return "Désactivée";
  if (new Date(p.fin) < new Date()) return "Terminée";
  return new Date(p.debut) > new Date() ? "Programmée" : "En cours";
}

export function Promotions() {
  const { data, charger } = useCharger<any[]>("/admin/promotions-liste");
  const [choisie, setChoisie] = useState<any>(null);
  if (choisie) return <Codes promo={choisie} retour={() => { setChoisie(null); charger(); }} />;
  return (
    <section className="grid gap-4">
      <Titre>Promotions</Titre>
      <div><FormPromotion fini={charger} /></div>
      <Tableau lignes={data ?? []} ouvrir={setChoisie}
        colonnes={[{ titre: "Nom", rendu: (p) => <strong>{p.nom}</strong> }, { titre: "Remise", rendu: remise },
          { titre: "Période", rendu: (p) => `${date(p.debut)} au ${date(p.fin)}` },
          { titre: "Codes", rendu: (p) => p.nb_codes }, { titre: "État", rendu: etat }]}
        actions={(p) => (
          <>
            <button className="btn-link" onClick={() => setChoisie(p)}><Icone I={Ticket} nom="Codes promo" /></button>
            <FormPromotion key={JSON.stringify(p)} promo={p} fini={charger} />
            <Modal classe="btn-link" titre={`Supprimer « ${p.nom} » ?`} bouton={<Icone I={Trash2} nom="Supprimer" />}
              valider={async () => { await api(`/admin/promotions/${p.id}`, "DELETE"); await charger(); }}>
              <p>Une promotion déjà utilisée est seulement désactivée.</p>
            </Modal>
          </>
        )} />
    </section>
  );
}
