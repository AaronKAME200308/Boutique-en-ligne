import { useState } from "react";
import { Ban, FileText, PackageCheck } from "lucide-react";
import { api } from "../../api";
import { Champ, Choix, Statut } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { FormAchat } from "./FormAchat";

export function Achats() {
  const { data, charger } = useCharger<any[]>("/admin/achats");
  const { data: noms, charger: chargerNoms } = useCharger<any[]>("/admin/options/lignes_achat");
  const [f, setF] = useState<Record<string, string>>({});
  const nom = (id: number) => noms?.find((n) => n.id === id)?.label ?? `Ligne ${id}`;
  const fini = async () => { setF({}); await charger(); await chargerNoms(); };
  const champ = (k: string, label: string, type = "text", requis = true) => (
    <Champ label={label} type={type} required={requis} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
  );
  return (
    <section className="grid gap-4">
      <div><FormAchat fini={fini} /></div>
      <Tableau lignes={data ?? []}
        colonnes={[{ titre: "Achat", rendu: (a) => <strong>n° {a.id}</strong> }, { titre: "Fournisseur", rendu: (a) => a.fournisseur },
          { titre: "Statut", rendu: (a) => <Statut valeur={a.statut} /> }]}
        detail={(a) => <ul>{a.lignes?.map((l: any) => <li key={l.id}>{nom(l.id)} ({l.cout_unitaire} FCFA l’unité)</li>)}</ul>}
        actions={(a) => (
          <>
            {["envoyee", "partielle"].includes(a.statut) && (
              <Modal classe="btn-link" titre="Réceptionner" bouton={<Icone I={PackageCheck} nom="Réceptionner" />} valider={async () => {
                await api(`/admin/achats/lignes/${f.ligne}/reception`, "POST", { quantite: Number(f.quantite) });
                await fini();
              }}>
                <Choix label="Article reçu" required value={f.ligne ?? ""} onChange={(e) => setF({ ...f, ligne: e.target.value })}>
                  <option value="">Choisir</option>
                  {a.lignes?.map((l: any) => <option key={l.id} value={l.id}>{nom(l.id)}</option>)}
                </Choix>
                {champ("quantite", "Quantité reçue", "number")}
              </Modal>
            )}
            {a.statut !== "annulee" && (
              <Modal classe="btn-link" titre="Facture fournisseur" bouton={<Icone I={FileText} nom="Ajouter la facture" />} valider={async () => {
                await api(`/admin/achats/${a.id}/factures`, "POST",
                  { numero: f.numero, total: Number(f.total), echeance: f.echeance || null });
                await fini();
              }}>
                {champ("numero", "Numéro")}{champ("total", "Total (FCFA)", "number")}{champ("echeance", "Échéance", "date", false)}
              </Modal>
            )}
            {a.statut === "envoyee" && (
              <Modal classe="btn-link" titre={`Annuler l’achat ${a.id} ?`} bouton={<Icone I={Ban} nom="Annuler" />}
                valider={async () => { await api(`/admin/achats/${a.id}/annuler`, "POST"); await fini(); }} />
            )}
          </>
        )} />
    </section>
  );
}
