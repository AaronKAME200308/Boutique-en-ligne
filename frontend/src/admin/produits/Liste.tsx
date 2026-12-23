import { useState } from "react";
import { useNavigate } from "react-router";
import { Trash2 } from "lucide-react";
import { api } from "../../api";
import { Modal } from "../composants/Modal";
import { Tableau } from "../composants/Tableau";
import { fcfa, Statut, Titre } from "../../ui";
import { useCharger } from "../composants/useCharger";
import { Selection } from "../Outils";
import { FormArticle } from "./FormArticle";

const colonnes = [["nom", "Produit"], ["prix", "Prix"], ["stock", "Stock"], ["vendus", "Vendus"], ["ca", "Chiffre d’affaires"], ["marge", "Marge"]];

function cellule(k: string, p: any) {
  if (k === "nom") return <><strong>{p.nom}</strong><br /><span className="text-muted">{p.reference}</span></>;
  if (k === "stock") return p.stock <= 5 ? <strong className="text-brand">{p.stock} · faible</strong> : p.stock;
  if (k === "vendus") return p.vendus;
  return fcfa(Number(k === "prix" ? p.prix_vente : p[k]));
}

export function ListeProduits() {
  const naviguer = useNavigate();
  const [f, setF] = useState({ q: "", statut: "", categorie: "", tri: "nouveaute", sens: "desc", page: 1 });
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== "").map(([k, v]) => [k, String(v)]));
  const { data, charger } = useCharger<any[]>(`/admin/produits?${params}`);
  const filtrer = (x: object) => setF({ ...f, page: 1, ...x });
  const trier = (tri: string) => filtrer({ tri, sens: f.tri === tri && f.sens === "desc" ? "asc" : "desc" });
  return (
    <>
      <Titre>Produits</Titre>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_12rem_12rem_auto]">
        <input type="search" aria-label="Rechercher" placeholder="Nom ou référence" value={f.q} onChange={(e) => filtrer({ q: e.target.value })} />
        <select aria-label="Statut" value={f.statut} onChange={(e) => filtrer({ statut: e.target.value })}>
          <option value="">Tous les statuts</option><option value="brouillon">Brouillon</option>
          <option value="publie">Publié</option><option value="archive">Archivé</option>
        </select>
        <Selection de="categories" valeur={f.categorie} changer={(categorie) => filtrer({ categorie })} />
        <FormArticle fini={charger} />
      </div>
      <select className="mb-3 md:hidden" aria-label="Trier par" value={f.tri} onChange={(e) => filtrer({ tri: e.target.value })}>
        <option value="nouveaute">Nouveauté</option>
        {colonnes.map(([k, nom]) => <option key={k} value={k}>{nom}</option>)}
      </select>
      <button className="btn-link mb-2" onClick={() => filtrer({ tri: "nouveaute", sens: "desc" })}>Trier par nouveauté</button>
      <Tableau lignes={data ?? []} tri={f.tri} sens={f.sens} trier={trier}
        ouvrir={(p) => naviguer(`/admin/articles/${p.id}`)}
        colonnes={colonnes.map(([k, titre]) => ({ titre, tri: k, rendu: (p: any) => cellule(k, p) }))
          .concat({ titre: "Statut", tri: "", rendu: (p: any) => <Statut valeur={p.statut} /> })}
        actions={(p) => (
          <>
            <FormArticle key={JSON.stringify(p)} article={p} fini={charger} />
            {p.statut !== "archive" && (
              <Modal classe="btn-link" titre={`Archiver « ${p.nom} » ?`}
                bouton={<><Trash2 aria-hidden className="size-5" /><span className="sr-only">Archiver</span></>}
                valider={async () => { await api(`/admin/articles/${p.id}`, "PATCH", { statut: "archive" }); await charger(); }}>
                <p>Il ne sera plus en vente. L’historique des commandes est conservé.</p>
              </Modal>
            )}
          </>
        )} />
      <div className="mt-4 flex items-center justify-center gap-3">
        <button disabled={f.page === 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Précédent</button>
        Page {f.page}
        <button disabled={(data?.length ?? 0) < 20} onClick={() => setF({ ...f, page: f.page + 1 })}>Suivant</button>
      </div>
    </>
  );
}
