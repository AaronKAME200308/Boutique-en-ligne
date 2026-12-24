import { useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router";
import { api } from "../api";
import type { Contexte } from "../App";
import { Squelettes } from "../etats";
import { fcfa, Titre } from "../ui";
import { Pastille } from "./Pastille";

export function Produit() {
  const { id } = useParams();
  const { agir, session } = useOutletContext<Contexte>();
  const [d, setD] = useState<any>(null);
  const [choix, setChoix] = useState<number[]>([]); // une valeur par niveau

  useEffect(() => {
    setD(null); setChoix([]);
    agir(async () => {
      const [p, images, c] = await Promise.all(
        [`/produits/${id}`, `/articles/${id}/images`, `/articles/${id}/choix`].map((u) => api(u)));
      setD({ p, images, ...c });
    });
  }, [id, agir]);

  if (!d) return <Squelettes />;
  const { p, images, attributs, variantes } = d;
  const correspond = (v: any, valeurs: number[]) => valeurs.every((x, i) => v.valeurs[attributs[i].id] === x);
  const variante = attributs.length && choix.length === attributs.length
    ? variantes.find((v: any) => correspond(v, choix) && v.stock > 0) : null;
  const image = attributs.flatMap((a: any, i: number) => a.valeurs.filter((v: any) => v.id === choix[i] && v.image))[0]?.image;
  const aVariantes = p.variantes.length > 0;

  return (
    <div className="grid items-start gap-8 md:grid-cols-2">
      <div className="flex snap-x gap-3 overflow-x-auto rounded-2xl bg-brand-soft">
        {(image ? [{ id: "choix", url: image }] : images).map((i: any) => (
          <img key={i.id} src={i.url} alt={p.nom} className="aspect-square w-full shrink-0 snap-center object-cover" />
        ))}
      </div>
      <div className="grid gap-5">
        <Titre>{p.nom}</Titre>
        <p className="text-muted">{p.description}</p>
        <p className="text-3xl font-extrabold tabular-nums">{fcfa(variante?.prix ?? p.prix_vente)}</p>
        {attributs.map((a: any, niveau: number) => niveau <= choix.length && (
          <fieldset key={a.id}>
            <legend className="mb-2 text-sm font-bold">{a.nom}</legend>
            <div className="flex flex-wrap gap-2">
              {a.valeurs.map((v: any) => (
                <Pastille key={v.id} nom={v.valeur} choisie={choix[niveau] === v.id}
                  inactive={!variantes.some((x: any) => x.stock > 0 && correspond(x, [...choix.slice(0, niveau), v.id]))}
                  clic={() => setChoix([...choix.slice(0, niveau), v.id])} />
              ))}
            </div>
          </fieldset>
        ))}
        {variante && <p className="text-sm text-muted">{variante.stock <= 5 ? `Plus que ${variante.stock} en stock` : "En stock"}</p>}
        <button className="btn-primary" disabled={!session || (aVariantes && !variante)} onClick={() => agir(() =>
          api("/moi/panier", "PUT", { article_id: p.id, variante_id: variante?.id ?? null, quantite: 1 }), "Ajouté au panier")}>
          {!session ? "Connectez-vous pour acheter" : aVariantes && !variante ? "Choisissez vos options" : "Ajouter au panier"}
        </button>
      </div>
    </div>
  );
}
