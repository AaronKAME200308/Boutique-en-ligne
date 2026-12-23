import type { LucideIcon } from "lucide-react";

export const Icone = ({ I, nom }: { I: LucideIcon; nom: string }) => (
  <><I aria-hidden className="size-5" /><span className="sr-only">{nom}</span></>
);
