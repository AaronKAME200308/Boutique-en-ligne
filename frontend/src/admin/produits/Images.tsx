import { useState } from "react";
import { api, supabase } from "../../api";
import { Vide } from "../../ui";
import { Modal } from "../composants/Modal";
import type { Onglet } from "./Fiche";

async function envoyer(id: number, fichier: File) {
  const { data } = await supabase.auth.getSession();
  const corps = new FormData();
  corps.append("fichier", fichier);
  const base = import.meta.env.VITE_API_URL || "http://localhost:8000";
  const r = await fetch(`${base}/api/v1/admin/articles/${id}/images`, {
    method: "POST", body: corps, headers: { Authorization: `Bearer ${data.session?.access_token}` },
  });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.detail ?? "Envoi impossible");
}

export function Images({ data, charger }: Onglet) {
  const [fichier, setFichier] = useState<File | null>(null);
  return (
    <section className="grid gap-4">
      <div>
        <Modal bouton="Ajouter une image" titre="Nouvelle image" valider={async () => {
          if (!fichier) throw new Error("Choisissez une image");
          await envoyer(data.article.id, fichier);
          setFichier(null);
          await charger();
        }}>
          <input type="file" aria-label="Image (5 Mo maximum)" accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
        </Modal>
      </div>
      {!data.images.length && <Vide>Aucune image.</Vide>}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {data.images.map((i: any) => (
          <figure key={i.id} className="grid gap-2">
            <img src={i.url} alt={data.article.nom} className="aspect-square rounded-2xl object-cover" />
            <Modal bouton="Supprimer" classe="btn-danger" titre="Supprimer cette image ?" valider={async () => {
              await api(`/admin/images/${i.id}`, "DELETE");
              await charger();
            }} />
          </figure>
        ))}
      </div>
    </section>
  );
}
