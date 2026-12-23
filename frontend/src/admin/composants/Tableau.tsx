import { useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Vide } from "../../ui";

export type Colonne = { titre: string; rendu: (l: any) => ReactNode; tri?: string };

export function Tableau({ lignes, colonnes, actions, ouvrir, detail, tri, sens, trier }: {
  lignes: any[]; colonnes: Colonne[]; actions: (l: any) => ReactNode;
  ouvrir?: (l: any) => void; detail?: (l: any) => ReactNode;
  tri?: string; sens?: string; trier?: (t: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [choisie, setChoisie] = useState<any>(null);
  const voir = (l: any) => {
    if (ouvrir) return ouvrir(l);
    setChoisie(l);
    ref.current?.showModal();
  };
  const cliquable = (l: any) => ({
    tabIndex: 0, onClick: () => voir(l),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) voir(l); },
  });
  // Les clics sur les actions et leurs fenêtres n'ouvrent pas la ligne
  const zone = (l: any) => <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>{actions(l)}</div>;
  if (!lignes.length) return <Vide>Rien à afficher.</Vide>;
  return (
    <>
      <div className="hidden overflow-x-auto rounded-2xl border border-line md:block">
        <table className="w-full text-left text-sm tabular-nums">
          <thead className="border-b border-ink">
            <tr>
              {colonnes.map((c) => (
                <th key={c.titre} className="px-4 py-2" aria-sort={c.tri && c.tri === tri ? (sens === "asc" ? "ascending" : "descending") : undefined}>
                  {c.tri && trier
                    ? <button className="btn-link !px-0" onClick={() => trier(c.tri!)}>{c.titre}{c.tri === tri ? (sens === "asc" ? " ↑" : " ↓") : ""}</button>
                    : c.titre}
                </th>
              ))}
              <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {lignes.map((l) => (
              <tr key={l.id} {...cliquable(l)} className="cursor-pointer hover:bg-brand-soft">
                {colonnes.map((c) => <td key={c.titre} className="px-4 py-3">{c.rendu(l)}</td>)}
                <td className="px-4 py-2">{zone(l)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid gap-3 md:hidden">
        {lignes.map((l) => (
          <li key={l.id} {...cliquable(l)} className="card cursor-pointer !p-4">
            <dl className="grid gap-1 text-sm">
              {colonnes.map((c) => <div key={c.titre} className="flex justify-between gap-3"><dt className="text-muted">{c.titre}</dt><dd className="text-right font-semibold">{c.rendu(l)}</dd></div>)}
            </dl>
            <div className="mt-3 border-t border-line pt-2">{zone(l)}</div>
          </li>
        ))}
      </ul>
      <dialog ref={ref} aria-label="Détail" className="m-auto w-[min(32rem,92vw)] rounded-2xl p-6 backdrop:bg-ink/50">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold">Détail</h2>
          <button className="btn-link" aria-label="Fermer" onClick={() => ref.current?.close()}><X className="size-5" /></button>
        </div>
        {choisie && detail?.(choisie)}
      </dialog>
    </>
  );
}
