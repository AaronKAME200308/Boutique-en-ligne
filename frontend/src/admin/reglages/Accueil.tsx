import { Link } from "react-router";
import { FileText, History, Percent, ShieldCheck, Store } from "lucide-react";
import { Titre } from "../../ui";

const cartes = [
  ["boutique", "Infos boutique", "Contacts, horaires, Mobile Money", Store],
  ["roles", "Rôles et droits", "Ce que chaque employé peut faire", ShieldCheck],
  ["contenu", "Pages et bannières", "FAQ, CGV, mise en avant", FileText],
  ["taxes", "Taxes et fidélité", "Taux et programme de points", Percent],
  ["journal", "Journal d’audit", "Qui a fait quoi", History],
] as const;

export function ReglagesAccueil() {
  return (
    <>
      <Titre>Réglages</Titre>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cartes.map(([to, nom, texte, I]) => (
          <Link key={to} to={to} className="card transition hover:-translate-y-1 hover:border-brand">
            <I aria-hidden className="mb-3 size-7 text-brand" />
            <p className="font-bold">{nom}</p><p className="text-sm text-muted">{texte}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
