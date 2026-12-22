import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_KEY,
);
const BASE = (import.meta.env.VITE_API_URL || "http://localhost:8000") + "/api/v1";

export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = {};
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  if (body) headers["Content-Type"] = "application/json";
  const r = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 204) return undefined as T;
  const json = await r.json().catch(() => null);
  if (!r.ok) {
    const d = json?.detail;
    throw new Error(typeof d === "string" ? d : `Erreur ${r.status} : vérifiez les champs`);
  }
  return json;
}
