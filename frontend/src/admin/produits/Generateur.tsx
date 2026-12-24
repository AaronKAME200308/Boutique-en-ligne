import { useState } from "react";
import { api } from "../../api";
import { Choix } from "../../ui";
import { Pastille } from "../../boutique/Pastille";
import { Modal } from "../composants/Modal";
import { useCharger } from "../composants/useCharger";

type Niveau = { attribut: string; valeurs: number[] };

export function Generateur({ article, fini }: { article: number; fini: () => Promise<unknown> }) {
  const { data: attributs } = useCharger<any[]>("/admin/attributs");
  const [niveaux, setNiveaux] = useState<Niveau[]>([{ attribut: "", valeurs: [] }]);
  const [stocks, setStocks] = useState<Record<string, string>>({});
  const trouver = (id: string) => attributs?.find((a) => String(a.id) === id);
  const nom = (id: number) => attributs?.flatMap((a) => a.valeurs).find((v: any) => v.id === id)?.valeur;
  const combos = niveaux.reduce<number[][]>((acc, n) => acc.flatMap((c) => n.valeurs.map((v) => [...c, v])), [[]]);
  const maj = (i: number, x: Partial<Niveau>) => setNiveaux(niveaux.map((n, j) => (j === i ? { ...n, ...x } : n)));

  return (
    <Modal bouton="Créer des variantes" titre="Créer les combinaisons" valider={async () => {
      if (niveaux.some((n) => !n.valeurs.length)) throw new Error("Cochez au moins une valeur par critère");
      if (combos.length > 100) throw new Error("100 combinaisons maximum à la fois");
      await api(`/admin/articles/${article}/declinaisons`, "POST", {
        attributs: niveaux.map((n) => Number(n.attribut)),
        combinaisons: combos.map((c) => ({ valeurs: c, stock: Number(stocks[c.join("-")]) || 0 })),
      });
      setNiveaux([{ attribut: "", valeurs: [] }]); setStocks({});
      await fini();
    }}>
      <div className="grid max-h-[55vh] gap-4 overflow-auto">
        {niveaux.map((n, i) => (
          <div key={i} className="grid gap-2">
            <Choix label={i === 0 ? "Critère parent" : `Niveau ${i + 1}`} value={n.attribut} onChange={(e) => maj(i, { attribut: e.target.value, valeurs: [] })}>
              <option value="">Choisir</option>
              {attributs?.filter((a) => String(a.id) === n.attribut || !niveaux.some((x) => x.attribut === String(a.id)))
                .map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}
            </Choix>
            <div className="flex flex-wrap gap-2">
              {trouver(n.attribut)?.valeurs.map((v: any) => (
                <Pastille key={v.id} nom={v.valeur} choisie={n.valeurs.includes(v.id)}
                  clic={() => maj(i, { valeurs: n.valeurs.includes(v.id) ? n.valeurs.filter((x) => x !== v.id) : [...n.valeurs, v.id] })} />
              ))}
            </div>
          </div>
        ))}
        {niveaux.length < 4 && <button type="button" onClick={() => setNiveaux([...niveaux, { attribut: "", valeurs: [] }])}>Ajouter un niveau</button>}
        {niveaux.every((n) => n.valeurs.length) && combos.slice(0, 100).map((c) => (
          <label key={c.join("-")} className="flex items-center justify-between gap-3 text-sm font-semibold">
            {c.map(nom).join(" / ")}
            <input type="number" min={0} placeholder="Stock" className="!w-28" value={stocks[c.join("-")] ?? ""}
              onChange={(e) => setStocks({ ...stocks, [c.join("-")]: e.target.value })} />
          </label>
        ))}
      </div>
    </Modal>
  );
}
