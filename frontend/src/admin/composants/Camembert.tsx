const couleurs = ["#6e4570", "#d8bfd8", "#2a1b2e", "#a97bab", "#c9a227", "#4f7a6a"];

export function Camembert({ titre, parts }: { titre: string; parts: { label: string; valeur: number }[] }) {
  const visibles = parts.map((p) => ({ ...p, valeur: Math.max(0, Number(p.valeur)) })).filter((p) => p.valeur > 0);
  const total = visibles.reduce((s, p) => s + p.valeur, 0);
  let cumul = 0;
  const secteurs = visibles.map((p, i) => {
    const debut = cumul;
    cumul += (p.valeur / total) * 100;
    return `${couleurs[i % couleurs.length]} ${debut}% ${cumul}%`;
  });
  return (
    <figure className="card">
      <figcaption className="mb-4 font-bold">{titre}</figcaption>
      {!total ? <p className="text-muted">Pas encore de données.</p> : (
        <div className="flex flex-wrap items-center gap-6">
          <div aria-hidden className="size-36 rounded-full" style={{ background: `conic-gradient(${secteurs.join(",")})` }} />
          <ul className="grid gap-1.5 text-sm">
            {visibles.map((p, i) => (
              <li key={p.label} className="flex items-center gap-2">
                <span aria-hidden className="size-3 rounded-sm" style={{ background: couleurs[i % couleurs.length] }} />
                {p.label} : <strong>{Math.round((p.valeur / total) * 100)} %</strong>
                <span className="text-muted">({p.valeur.toLocaleString("fr-FR")})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </figure>
  );
}
