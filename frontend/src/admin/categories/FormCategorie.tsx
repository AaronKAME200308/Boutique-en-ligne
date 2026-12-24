import { useState } from "react";
import { FolderPlus, Pencil } from "lucide-react";
import { api } from "../../api";
import { Champ, Choix } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";

const slug = (nom: string) => nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function FormCategorie({ categories, categorie, parent, fini }: {
  categories: any[]; categorie?: any; parent?: number; fini: () => Promise<unknown>;
}) {
  const depart = { nom: categorie?.nom ?? "", parent: String(categorie?.parent_id ?? parent ?? "") };
  const [f, setF] = useState(depart);
  return (
    <Modal titre={categorie ? "Modifier la catégorie" : parent ? "Nouvelle sous-catégorie" : "Nouvelle catégorie"}
      classe={categorie || parent ? "btn-link" : "btn-primary"}
      bouton={categorie ? <Icone I={Pencil} nom="Modifier" /> : parent ? <Icone I={FolderPlus} nom="Ajouter une sous-catégorie" /> : "Ajouter une catégorie"}
      valider={async () => {
        await api(categorie ? `/admin/categories/${categorie.id}` : "/admin/categories", categorie ? "PUT" : "POST",
          { nom: f.nom, slug: categorie && f.nom === categorie.nom ? categorie.slug : slug(f.nom), parent_id: Number(f.parent) || null });
        if (!categorie) setF(depart);
        await fini();
      }}>
      <Champ label="Nom" required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />
      <Choix label="Catégorie parente" value={f.parent} onChange={(e) => setF({ ...f, parent: e.target.value })}>
        <option value="">Aucune (catégorie principale)</option>
        {categories.filter((k) => k.id !== categorie?.id).map((k) => <option key={k.id} value={k.id}>{k.nom}</option>)}
      </Choix>
    </Modal>
  );
}
