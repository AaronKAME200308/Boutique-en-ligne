import { useState } from "react";
import { Eye } from "lucide-react";
import { Statut } from "../../ui";
import { Icone } from "../composants/Icone";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { Detail } from "./Detail";

export function Demandes() {
  const { data, charger } = useCharger<any[]>("/admin/sav-liste");
  const [choisie, setChoisie] = useState<number | null>(null);
  if (choisie) return <Detail id={choisie} retour={() => { setChoisie(null); charger(); }} />;
  return (
    <Tableau lignes={data ?? []} ouvrir={(d) => setChoisie(d.id)}
      colonnes={[{ titre: "Demande", rendu: (d) => <strong>n° {d.id}</strong> }, { titre: "Client", rendu: (d) => d.client },
        { titre: "Commande", rendu: (d) => d.commande_id }, { titre: "Type", rendu: (d) => d.type },
        { titre: "Statut", rendu: (d) => <Statut valeur={d.statut} /> }]}
      actions={(d) => <button className="btn-link" onClick={() => setChoisie(d.id)}><Icone I={Eye} nom="Ouvrir" /></button>} />
  );
}
