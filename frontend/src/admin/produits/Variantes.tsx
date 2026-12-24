import { api } from "../../api";
import { fcfa, Vide } from "../../ui";
import { Modal } from "../composants/Modal";
import { useCharger } from "../composants/useCharger";
import { Generateur } from "./Generateur";
import { PrixVariante } from "./PrixVariante";
import type { Onglet } from "./Fiche";

export function Variantes({ data, charger }: Onglet) {
  const base = `/admin/articles/${data.article.id}`;
  const d = useCharger<any>(`${base}/declinaisons`);
  const fini = async () => { await d.charger(); await charger(); };
  if (!d.data) return null;
  const { attributs, variantes } = d.data;
  const parent = attributs[0];
  const noms = (v: any) => attributs.slice(1).map((a: any) => a.valeurs.find((x: any) => x.id === v.valeurs[a.id])?.valeur).join(" / ");
  return (
    <section className="grid gap-4">
      <div><Generateur article={data.article.id} fini={fini} /></div>
      {!variantes.length && <Vide>Aucune variante.</Vide>}
      {parent?.valeurs.map((p: any) => {
        const siennes = variantes.filter((v: any) => v.valeurs[parent.id] === p.id);
        return (
          <div key={p.id} className="card grid gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {p.image && <img src={p.image} alt={p.valeur} className="size-14 rounded-lg object-cover" />}
              <h3 className="flex-1 text-lg font-bold">{p.valeur} · {siennes.reduce((t: number, v: any) => t + v.stock, 0)} en stock</h3>
              <div role="group" aria-label={`Image de ${p.valeur}`} className="flex flex-wrap gap-1">
                {data.images.map((i: any, n: number) => (
                  <button key={i.id} aria-pressed={p.image_id === i.id} aria-label={`Image ${n + 1}`} className={`!p-0.5 ${p.image_id === i.id ? "!border-2 !border-brand" : ""}`}
                    onClick={() => d.agir(async () => {
                      await api(`${base}/images-valeurs/${p.id}`, "PUT", { image_id: p.image_id === i.id ? null : i.id });
                      await d.charger();
                    })}><img src={i.url} alt="" className="size-10 rounded-full object-cover" /></button>
                ))}
              </div>
            </div>
            {siennes.map((v: any) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                <span><strong>{noms(v) || p.valeur}</strong> · {v.sku} · {fcfa(v.prix)} · {v.stock} en stock</span>
                <PrixVariante key={v.prix} variante={v} fini={fini} />
                <Modal bouton={v.disponible ? "Retirer" : "Remettre"} classe={v.disponible ? "btn-danger" : ""} titre={v.sku}
                  valider={async () => { await api(`/admin/variantes/${v.id}`, "PATCH", { disponible: !v.disponible }); await fini(); }} />
              </div>
            ))}
          </div>
        );
      })}
    </section>
  );
}
