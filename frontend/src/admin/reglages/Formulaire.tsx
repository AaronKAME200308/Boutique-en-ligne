import { useState } from "react";
import { Champ } from "../../ui";
import { Modal } from "../composants/Modal";
import { bouton } from "./Actions";

// [clé, libellé, type]
export type Def = [string, string, ("text" | "number" | "date" | "checkbox" | "textarea")?];

export function Formulaire({ titre, champs, initial, ajout, envoyer }: {
  titre: string; champs: Def[]; initial?: any; ajout?: string; envoyer: (v: any) => Promise<unknown>;
}) {
  const depart = () => Object.fromEntries(champs.map(([k, , t]) => [k, initial?.[k] ?? (t === "checkbox" ? true : "")]));
  const [f, setF] = useState<Record<string, any>>(depart);
  return (
    <Modal titre={titre} {...bouton(!ajout, ajout ?? "")} valider={async () => { await envoyer(f); if (!initial) setF(depart()); }}>
      {champs.map(([k, nom, t = "text"]) => t === "checkbox" ? (
        <label key={k} className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="!size-6 !min-h-0 accent-brand" checked={!!f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />{nom}
        </label>
      ) : t === "textarea" ? (
        <label key={k} className="text-sm font-semibold">{nom}
          <textarea rows={8} className="mt-1 w-full rounded-lg border border-line p-3 font-normal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        </label>
      ) : (
        <Champ key={k} label={nom} type={t} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      ))}
    </Modal>
  );
}
