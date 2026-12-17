// Cliente de la superficie pública (esquema pub_visitas): sin sesión, solo con el enlace no adivinable.
// Usa un cliente propio sin persistencia de sesión: un informe público no debe depender de quién esté
// conectado en el navegador.
import { createClient } from "@supabase/supabase-js";
import { configuracionSupabase } from "../lib/supabase.ts";
import type { InformePublico, PortalPublico } from "../activos/tipos.ts";

function cliente() {
  const c = configuracionSupabase();
  if (!c) throw new Error("La aplicación no está configurada.");
  return createClient(c.url, c.claveAnonima, { db: { schema: "pub_visitas" }, auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T | null> {
  const r = await cliente().rpc(fn, args);
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? null) as T | null;
}

export const informePublico = (token: string) => rpc<InformePublico>("informe", { p_token: token });
export const archivoPublico = (token: string, id: string) => rpc<string>("archivo", { p_token: token, p_id: id });
export const portalPublico = (token: string) => rpc<PortalPublico>("portal", { p_token: token });
export const logoPortal = (token: string, id: string) => rpc<string>("archivo_portal", { p_token: token, p_id: id });
