import { Tableau } from "../composants/Tableau";

const date = (d: string) => new Date(d).toLocaleString("fr-FR");

export function Mouvements({ mouvements }: { mouvements: any[] }) {
  return (
    <div className="grid gap-3">
      <h3 className="text-lg font-bold">Historique des mouvements</h3>
      <Tableau lignes={mouvements} actions={() => null}
        colonnes={[{ titre: "Date", rendu: (m) => date(m.cree_le) }, { titre: "Variante", rendu: (m) => m.variante },
          { titre: "Type", rendu: (m) => m.type }, { titre: "Quantité", rendu: (m) => <strong>{m.quantite}</strong> }]}
        detail={(m) => <p>{m.type} de {m.quantite}, le {date(m.cree_le)}.<br />Référence ou motif : {m.reference ?? "aucun"}<br />Par : {m.acteur ?? "système ou compte sans nom"}</p>} />
    </div>
  );
}
