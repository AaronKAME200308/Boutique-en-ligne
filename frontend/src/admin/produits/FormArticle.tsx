import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { api } from "../../api";
import { Champ, Choix } from "../../ui";
import { Modal } from "../composants/Modal";
import { Selection } from "../Outils";

export function FormArticle({ article, fini }: { article?: any; fini: () => Promise<unknown> }) {
  const depart = { nom: article?.nom ?? "", description: article?.description ?? "",
    prix_vente: article?.prix_vente ?? "", prix_achat: article?.prix_achat ?? "", statut: article?.statut ?? "brouillon" };
  const [f, setF] = useState<Record<string, any>>(depart);
  const [categorie, setCategorie] = useState("");
  const champ = (k: string, label: string, type = "text", requis = false) => (
    <Champ label={label} type={type} required={requis} min={type === "number" ? 0 : undefined}
      value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
  );
  const valider = async () => {
    const corps = { ...f, prix_vente: Number(f.prix_vente), prix_achat: f.prix_achat === "" ? null : Number(f.prix_achat) };
    if (article) await api(`/admin/articles/${article.id}`, "PATCH", corps);
    else { await api("/admin/articles", "POST", { ...corps, categorie_id: Number(categorie) || null }); setF(depart); setCategorie(""); }
    await fini();
  };
  return (
    <Modal classe={article ? "btn-link" : "btn-primary gap-2"}
      bouton={article ? <><Pencil aria-hidden className="size-5" /><span className="sr-only">Modifier</span></> : <><Plus aria-hidden className="size-5" />Ajouter un article</>} titre={article ? "Modifier l’article" : "Nouvel article"} valider={valider}>
      {!article && <div className="text-sm font-semibold">Catégorie (donne le préfixe de la référence)<Selection de="categories" valeur={categorie} changer={setCategorie} /></div>}
      {champ("nom", "Nom", "text", true)}
      {champ("description", "Description")}
      {champ("prix_vente", "Prix de vente", "number", true)}
      {champ("prix_achat", "Prix d’achat", "number")}
      <Choix label="Statut" value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}>
        <option value="brouillon">Brouillon</option><option value="publie">Publié</option><option value="archive">Archivé</option>
      </Choix>
    </Modal>
  );
}
