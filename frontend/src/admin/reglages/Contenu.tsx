import { api } from "../../api";
import { Titre } from "../../ui";
import { Tableau } from "../composants/Tableau";
import { useCharger } from "../composants/useCharger";
import { Supprimer } from "./Actions";
import { Formulaire, type Def } from "./Formulaire";

const page: Def[] = [["titre", "Titre"], ["slug", "Adresse (ex. faq)"], ["contenu", "Contenu", "textarea"], ["publiee", "Publiée", "checkbox"]];
const banniere: Def[] = [["chemin_image", "Adresse de l’image"], ["lien", "Lien (https:// ou /)"], ["ordre", "Ordre", "number"], ["active", "Active", "checkbox"]];

export function Contenu() {
  const pages = useCharger<any[]>("/admin/pages");
  const ban = useCharger<any[]>("/admin/bannieres");
  const sauverPage = async (v: any) => {
    await api(`/admin/pages/${encodeURIComponent(v.slug)}`, "PUT", { titre: v.titre, contenu: v.contenu, publiee: v.publiee });
    await pages.charger();
  };
  const sauverBanniere = async (v: any, id?: number) => {
    await api(id ? `/admin/bannieres/${id}` : "/admin/bannieres", id ? "PUT" : "POST",
      { chemin_image: v.chemin_image, lien: v.lien || null, ordre: Number(v.ordre) || 0, active: v.active });
    await ban.charger();
  };
  return (
    <div className="grid gap-6">
      <Titre>Pages et bannières</Titre>
      <div><Formulaire titre="Nouvelle page" ajout="Ajouter une page" champs={page} envoyer={sauverPage} /></div>
      <Tableau lignes={pages.data ?? []}
        colonnes={[{ titre: "Titre", rendu: (p) => <strong>{p.titre}</strong> }, { titre: "Adresse", rendu: (p) => p.slug },
          { titre: "État", rendu: (p) => (p.publiee ? "Publiée" : "Brouillon") }]}
        detail={(p) => <p className="max-h-80 overflow-auto whitespace-pre-wrap">{p.contenu}</p>}
        actions={(p) => (<>
          {/* L’adresse ne se modifie pas : elle identifie la page */}
          <Formulaire key={JSON.stringify(p)} titre={`Modifier ${p.titre}`} champs={page.filter(([k]) => k !== "slug")} initial={p}
            envoyer={(v) => sauverPage({ ...v, slug: p.slug })} />
          <Supprimer chemin={`/admin/pages/${p.id}`} nom={p.titre} fini={pages.charger} />
        </>)} />
      <div><Formulaire titre="Nouvelle bannière" ajout="Ajouter une bannière" champs={banniere} envoyer={(v) => sauverBanniere(v)} /></div>
      <Tableau lignes={ban.data ?? []}
        colonnes={[{ titre: "Image", rendu: (b) => <img src={b.chemin_image} alt="" className="h-10 w-20 rounded object-cover" /> },
          { titre: "Ordre", rendu: (b) => b.ordre }, { titre: "État", rendu: (b) => (b.active ? "Active" : "Désactivée") }]}
        detail={(b) => <img src={b.chemin_image} alt="Bannière" className="rounded-xl" />}
        actions={(b) => (<>
          <Formulaire key={JSON.stringify(b)} titre="Modifier la bannière" champs={banniere} initial={b} envoyer={(v) => sauverBanniere(v, b.id)} />
          <Supprimer chemin={`/admin/bannieres/${b.id}`} nom="cette bannière" fini={ban.charger} />
        </>)} />
    </div>
  );
}
