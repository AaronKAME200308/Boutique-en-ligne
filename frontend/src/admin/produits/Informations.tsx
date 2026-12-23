import { api } from "../../api";
import { fcfa } from "../../ui";
import { Modal } from "../composants/Modal";
import { FormArticle } from "./FormArticle";
import type { Onglet } from "./Fiche";

export function Informations({ data, charger }: Onglet) {
  const a = data.article;
  return (
    <section className="card grid gap-3">
      <p>Référence : <strong>{a.reference}</strong></p>
      <p>Prix de vente : <strong>{fcfa(a.prix_vente)}</strong></p>
      <p>Prix d’achat : <strong>{a.prix_achat === null ? "Non renseigné" : fcfa(a.prix_achat)}</strong></p>
      <p className="text-muted">{a.description || "Aucune description."}</p>
      <div className="flex gap-2">
        <FormArticle article={a} fini={charger} />
        {a.statut !== "archive" && (
          <Modal bouton="Archiver" classe="btn-danger" titre="Archiver cet article ?" valider={async () => {
            await api(`/admin/articles/${a.id}`, "PATCH", { statut: "archive" });
            await charger();
          }}><p>Il ne sera plus en vente, mais l’historique est conservé.</p></Modal>
        )}
      </div>
    </section>
  );
}
