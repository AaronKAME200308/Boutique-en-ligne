import { Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../../api";
import { Vide } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";
import { useCharger } from "../composants/useCharger";
import { FormNom } from "./FormNom";

export function Attributs() {
  const { data, charger } = useCharger<any[]>("/admin/attributs");
  const supprimer = (chemin: string, nom: string) => (
    <Modal classe="btn-link" titre={`Supprimer « ${nom} » ?`} bouton={<Icone I={Trash2} nom={`Supprimer ${nom}`} />}
      valider={async () => { await api(chemin, "DELETE"); await charger(); }} />
  );
  return (
    <section className="grid gap-4">
      <div><FormNom titre="Nouvel attribut" bouton="Ajouter un attribut" classe="btn-primary" chemin="/admin/attributs" methode="POST" fini={charger} /></div>
      {data && !data.length && <Vide>Aucun attribut (taille, couleur…).</Vide>}
      {data?.map((a) => (
        <div key={a.id} className="card grid gap-3">
          <div className="flex items-center gap-1">
            <h3 className="flex-1 text-lg font-bold">{a.nom}</h3>
            <FormNom titre="Ajouter une valeur" bouton={<Icone I={Plus} nom="Ajouter une valeur" />} chemin={`/admin/attributs/${a.id}/valeurs`} methode="POST" cle="valeur" fini={charger} />
            <FormNom key={a.nom} titre="Renommer" bouton={<Icone I={Pencil} nom="Renommer" />} chemin={`/admin/attributs/${a.id}`} methode="PUT" depart={a.nom} fini={charger} />
            {supprimer(`/admin/attributs/${a.id}`, a.nom)}
          </div>
          <ul className="flex flex-wrap gap-2">
            {a.valeurs.map((v: any) => (
              <li key={v.id} className="flex items-center rounded-full border border-line pl-4">
                {v.valeur}
                <FormNom key={v.valeur} titre="Renommer la valeur" bouton={<Icone I={Pencil} nom={`Renommer ${v.valeur}`} />} chemin={`/admin/valeurs/${v.id}`} methode="PUT" depart={v.valeur} fini={charger} />
                {supprimer(`/admin/valeurs/${v.id}`, v.valeur)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
