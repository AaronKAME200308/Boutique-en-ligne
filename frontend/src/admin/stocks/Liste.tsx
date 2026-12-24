import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Vide } from "../../ui";
import { Icone } from "../composants/Icone";
import { useCharger } from "../composants/useCharger";
import { Ajustement } from "./Ajustement";
import { Quantites } from "./Quantites";
import { Seuil } from "./Seuil";

export function Liste({ ouvrir }: { ouvrir: (id: number) => void }) {
  const { data, charger } = useCharger<any[]>("/admin/stocks-produits");
  const [q, setQ] = useState("");
  const [alertes, setAlertes] = useState(false);
  const [deplies, setDeplies] = useState<number[]>([]);
  const liste = (data ?? []).filter((p) => (!alertes || p.faible) && `${p.nom} ${p.reference}`.toLowerCase().includes(q.toLowerCase()));
  const nbFaibles = data?.filter((p) => p.faible).length ?? 0;
  return (
    <section className="grid gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input type="search" aria-label="Rechercher" placeholder="Nom ou référence" value={q} onChange={(e) => setQ(e.target.value)} />
        <button aria-pressed={alertes} className={`shrink-0 ${alertes ? "btn-primary" : ""}`} onClick={() => setAlertes(!alertes)}>
          Stock faible ({nbFaibles})
        </button>
      </div>
      {data && !liste.length && <Vide>Aucun produit.</Vide>}
      {liste.map((p) => {
        const variantes = p.lignes.some((l: any) => l.variante_id);
        const ouvert = deplies.includes(p.id);
        return (
          <div key={p.id} className="card !p-3">
            <div className="flex flex-wrap items-center gap-2">
              {variantes ? (
                <button className="btn-link" aria-expanded={ouvert} onClick={() => setDeplies(ouvert ? deplies.filter((i) => i !== p.id) : [...deplies, p.id])}>
                  <Icone I={ouvert ? ChevronDown : ChevronRight} nom={ouvert ? "Replier" : "Déplier"} />
                </button>
              ) : <span aria-hidden className="hidden w-11 sm:block" />}
              <button className="btn-link min-w-0 flex-1 !justify-start !text-ink" onClick={() => ouvrir(p.id)}>{p.nom}</button>
              {p.faible && <span className="rounded-full bg-brand-soft px-2 text-xs font-bold text-brand">Alerte</span>}
              <Quantites q={p} seuil={variantes ? -1 : p.seuil} />
              <div className="ml-auto flex">
                {!variantes && p.lignes[0] && <Ajustement article={p.id} ligne={p.lignes[0]} fini={charger} />}
                <Seuil key={p.seuil} produit={p} fini={charger} />
              </div>
            </div>
            {ouvert && p.lignes.map((l: any) => (
              <div key={l.id} className="mt-2 flex flex-wrap items-center gap-3 border-t border-line pt-2 sm:pl-14">
                <span className="flex-1 font-semibold">{l.nom}</span>
                <Quantites q={l} seuil={p.seuil} />
                <Ajustement article={p.id} ligne={l} fini={charger} />
              </div>
            ))}
          </div>
        );
      })}
    </section>
  );
}
