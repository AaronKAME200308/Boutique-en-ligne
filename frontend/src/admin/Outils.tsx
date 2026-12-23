import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useAgir } from "./Layout";
import { Squelettes } from "../etats";

// [nom, libellé, type]. Type : texte HTML, liste fixe, ou { de: "zones" } chargé depuis l'API.
type Source = { de: string; multi?: boolean };
export type Champ = [string, string, (string | string[] | Source)?];
type Option = { id: string | number; label: string };

export function Selection({ de, multi, valeur, changer }: Source & { valeur: any; changer: (v: any) => void }) {
  const [options, setOptions] = useState<Option[] | null>(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => {
    const charger = () => api<Option[]>(`/admin/options/${de}`)
      .then((o) => { setOptions(o); setErreur(""); }, (e) => setErreur(e.message));
    charger();
    addEventListener("maj", charger);
    return () => removeEventListener("maj", charger);
  }, [de]);
  if (erreur) return <span role="alert" className="font-normal text-brand">{erreur}</span>;
  if (!options) return <select disabled><option>Chargement…</option></select>;
  if (multi) {
    const choisis: string[] = valeur ?? [];
    return (
      <span className="grid max-h-40 gap-1 overflow-auto rounded-lg border border-line p-2 font-normal">
        {options.map((o) => (
          <label key={o.id} className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="!size-5 !min-h-0 accent-brand" checked={choisis.includes(String(o.id))}
              onChange={(e) => changer(e.target.checked ? [...choisis, String(o.id)] : choisis.filter((x) => x !== String(o.id)))} />
            {o.label}
          </label>
        ))}
        {!options.length && "Aucun élément disponible"}
      </span>
    );
  }
  return (
    <select value={valeur ?? ""} onChange={(e) => changer(e.target.value)}>
      <option value="">{options.length ? "Choisir" : "Aucun élément disponible"}</option>
      {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}

const nombre = (x: string) => (/^\d+$/.test(x) ? Number(x) : x);

export function Formulaire({ titre, champs, envoyer }: {
  titre: string; champs: Champ[]; envoyer: (v: any) => Promise<unknown>;
}) {
  const agir = useAgir();
  const [v, setV] = useState<Record<string, any>>({});
  const maj = (nom: string, x: unknown) => setV((avant) => ({ ...avant, [nom]: x }));
  const valider = () => agir(async () => {
    const corps: Record<string, any> = {};
    for (const [nom, , type = "text"] of champs) {
      const x = v[nom];
      if (type === "checkbox") corps[nom] = !!x;
      else if (x === undefined || x === "") continue;
      else if (type === "number") corps[nom] = Number(x);
      else if (type === "datetime-local") corps[nom] = new Date(x).toISOString();
      else if (typeof type === "object" && !Array.isArray(type)) corps[nom] = Array.isArray(x) ? x.map(nombre) : nombre(x);
      else corps[nom] = x;
    }
    await envoyer(corps);
    setV({});
    dispatchEvent(new Event("maj")); // recharge les listes de choix
  }, "Enregistré");

  return (
    <fieldset className="card mb-5">
      <legend className="px-2 font-bold">{titre}</legend>
      <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {champs.map(([nom, label, type = "text"]) => {
          const source = typeof type === "object" && !Array.isArray(type) ? type : null;
          const Bloc = source?.multi ? "div" : "label";
          return (
            <Bloc key={nom} className="flex flex-col gap-1.5 text-sm font-semibold">
              {label}
              {source ? <Selection {...source} valeur={v[nom]} changer={(x) => maj(nom, x)} />
                : Array.isArray(type) ? (
                  <select value={v[nom] ?? ""} onChange={(e) => maj(nom, e.target.value)}>
                    <option value="">Choisir</option>
                    {type.map((o) => <option key={o} value={o}>{o.replaceAll("_", " ")}</option>)}
                  </select>
                ) : type === "checkbox" ? (
                  <input type="checkbox" className="!size-6 !min-h-0 accent-brand" checked={!!v[nom]} onChange={(e) => maj(nom, e.target.checked)} />
                ) : (
                  <input type={type as string} value={v[nom] ?? ""} onChange={(e) => maj(nom, e.target.value)} />
                )}
            </Bloc>
          );
        })}
        <button className="btn-primary" onClick={valider}>Valider</button>
      </div>
    </fieldset>
  );
}

export function Liste({ titre, path, version = 0 }: { titre: string; path: string; version?: number }) {
  const agir = useAgir();
  const [lignes, setLignes] = useState<any[]>([]);
  const charger = useCallback(async () => {
    const d = await api(path);
    setLignes(Array.isArray(d) ? d : [d]);
  }, [path]);
  const [attente, setAttente] = useState(true);
  useEffect(() => {
    const lancer = () => agir(charger).finally(() => setAttente(false));
    lancer();
    addEventListener("maj", charger);
    return () => removeEventListener("maj", charger);
  }, [agir, charger, version]);
  const colonnes = Object.keys(lignes[0] ?? {});
  const afficher = (x: unknown) => (x !== null && typeof x === "object" ? JSON.stringify(x) : String(x ?? ""));
  return (
    <section className="mb-6">
      <h2 className="mb-2 flex items-center justify-between gap-3 text-lg font-bold">{titre} <button onClick={() => agir(charger)}>Actualiser</button></h2>
      {attente ? <Squelettes n={3} forme="h-10" /> : !lignes.length ? <p className="text-muted">Rien à afficher.</p> : (
        <div className="max-h-80 overflow-auto rounded-2xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink"><tr>{colonnes.map((c) => <th key={c} className="px-4 py-3">{c}</th>)}</tr></thead>
            <tbody>
              {lignes.map((l, i) => (
                <tr key={i} className="border-t border-line">
                  {colonnes.map((c) => <td key={c} className="max-w-xs truncate px-4 py-3" title={afficher(l[c])}>{afficher(l[c])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
