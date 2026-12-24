import { useState } from "react";
import { PackagePlus } from "lucide-react";
import { api } from "../../api";
import { Champ } from "../../ui";
import { Icone } from "../composants/Icone";
import { Modal } from "../composants/Modal";

export function Ajustement({ article, ligne, fini }: { article: number; ligne: any; fini: () => Promise<unknown> }) {
  const [delta, setDelta] = useState("");
  const [motif, setMotif] = useState("");
  return (
    <Modal classe="btn-link" titre={`Ajuster : ${ligne.nom}`} bouton={<Icone I={PackagePlus} nom={`Ajuster ${ligne.nom}`} />}
      valider={async () => {
        await api("/admin/stocks/ajustements", "POST",
          { article_id: article, variante_id: ligne.variante_id, delta: Number(delta), motif });
        setDelta(""); setMotif("");
        await fini();
      }}>
      <p className="text-sm text-muted">{ligne.disponible} disponible(s) actuellement.</p>
      <Champ label="Quantité à ajouter (négative pour retirer)" type="number" required value={delta} onChange={(e) => setDelta(e.target.value)} />
      <Champ label="Motif" required value={motif} onChange={(e) => setMotif(e.target.value)} />
    </Modal>
  );
}
