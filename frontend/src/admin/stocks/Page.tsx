import { useState } from "react";
import { Titre } from "../../ui";
import { Detail } from "./Detail";
import { Liste } from "./Liste";

export function Stocks() {
  const [choisi, setChoisi] = useState<number | null>(null);
  return (
    <>
      <Titre>Stocks</Titre>
      {choisi ? <Detail id={choisi} retour={() => setChoisi(null)} /> : <Liste ouvrir={setChoisi} />}
    </>
  );
}
