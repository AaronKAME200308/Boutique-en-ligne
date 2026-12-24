export function Pastille({ nom, choisie, inactive, clic }: { nom: string; choisie: boolean; inactive?: boolean; clic: () => void }) {
  const style = choisie ? "!border-brand !bg-brand !text-white"
    : inactive ? "!border-line !bg-neutral-100 !text-muted line-through"
    : "!border-brand !bg-brand-soft !text-brand-dark";
  return (
    <button type="button" aria-pressed={choisie} disabled={inactive} className={style} onClick={clic}>{nom}</button>
  );
}
