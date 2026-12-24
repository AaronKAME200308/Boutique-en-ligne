import { Titre } from "../../ui";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";

const date = (d: string) => new Date(d).toLocaleString("fr-FR");

export function Journal() {
  const { data } = useCharger<any[]>("/admin/audit");
  return (
    <>
      <Titre sous="200 dernières opérations">Journal d’audit</Titre>
      <Tableau lignes={data ?? []} actions={() => null}
        colonnes={[{ titre: "Date", rendu: (j) => date(j.cree_le) }, { titre: "Opération", rendu: (j) => <strong>{j.operation}</strong> },
          { titre: "Référence", rendu: (j) => j.reference }]}
        detail={(j) => <pre className="overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(j, null, 2)}</pre>} />
    </>
  );
}
