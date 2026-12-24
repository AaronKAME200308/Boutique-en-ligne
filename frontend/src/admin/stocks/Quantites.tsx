export function Quantites({ q, seuil }: { q: { physique: number; reserve: number; disponible: number }; seuil: number }) {
  return (
    <span className="text-sm tabular-nums">
      {q.physique} en rayon · {q.reserve} réservé ·{" "}
      <strong className={q.disponible <= seuil ? "text-brand" : ""}>{q.disponible} disponible{q.disponible <= seuil ? " (faible)" : ""}</strong>
    </span>
  );
}
