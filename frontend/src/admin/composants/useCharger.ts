import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import { useAgir } from "../Layout";

export function useCharger<T>(path: string) {
  const agir = useAgir();
  const [data, setData] = useState<T | null>(null);
  const charger = useCallback(async () => setData(await api<T>(path)), [path]);
  useEffect(() => { agir(charger); }, [agir, charger]);
  return { data, charger, agir };
}
