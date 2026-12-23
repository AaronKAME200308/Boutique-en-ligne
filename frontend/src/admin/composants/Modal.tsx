import { useRef, useState, type ReactNode } from "react";

export function Modal({ bouton, titre, valider, children, classe = "btn-primary" }: {
  bouton: ReactNode; titre: string; valider: () => Promise<unknown>; children?: ReactNode; classe?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  return (
    <>
      <button type="button" className={classe} onClick={() => { setErreur(""); ref.current?.showModal(); }}>{bouton}</button>
      <dialog ref={ref} aria-label={titre} className="m-auto w-[min(32rem,92vw)] rounded-2xl p-0 text-left backdrop:bg-ink/50">
        <form className="grid gap-4 p-6" onSubmit={async (e) => {
          e.preventDefault();
          setEnvoi(true);
          try { await valider(); ref.current?.close(); }
          catch (x) { setErreur((x as Error).message); }
          finally { setEnvoi(false); }
        }}>
          <h2 className="font-display text-2xl font-semibold">{titre}</h2>
          {children}
          {erreur && <p role="alert" className="text-sm font-semibold text-brand">{erreur}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()}>Annuler</button>
            <button type="submit" className="btn-primary" disabled={envoi}>{envoi ? "Envoi…" : "Confirmer"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
