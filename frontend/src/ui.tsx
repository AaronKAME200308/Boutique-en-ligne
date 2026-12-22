import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { motion } from "motion/react";

export const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

export function Titre({ children, sous }: { children: ReactNode; sous?: string }) {
  return (
    <header className="mb-8">
      <span aria-hidden className="mb-3 block h-1 w-8 rounded-full bg-brand" />
      <h1 className="text-3xl font-extrabold tracking-tight">{children}</h1>
      {sous && <p className="mt-1 text-sm text-muted">{sous}</p>}
    </header>
  );
}

export function Champ({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <input {...props} />
    </label>
  );
}

export function Choix({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <select {...props}>{children}</select>
    </label>
  );
}

const libelles: Record<string, string> = {
  en_attente: "En attente", confirmee: "Confirmée", en_preparation: "En préparation",
  terminee: "Terminée", annulee: "Annulée", non_paye: "Non payé", paye: "Payé",
  brouillon: "Brouillon", publie: "Publié", archive: "Archivé",
};

export function Statut({ valeur }: { valeur: string }) {
  const ton = ["en_attente", "non_paye"].includes(valeur) ? "bg-brand-soft text-brand-dark"
    : ["annulee", "archive", "brouillon"].includes(valeur) ? "bg-neutral-100 text-muted"
    : "bg-ink text-white";
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${ton}`}>
      {libelles[valeur] ?? valeur.replaceAll("_", " ")}
    </span>
  );
}

export function Vide({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-neutral-300 px-6 py-12 text-center text-muted">{children}</p>;
}

export function Message({ children }: { children: string }) {
  return (
    <motion.p role="status" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
      className="mb-6 rounded-lg border border-line border-l-4 border-l-brand bg-white px-4 py-3 text-sm font-medium shadow-sm">
      {children}
    </motion.p>
  );
}
