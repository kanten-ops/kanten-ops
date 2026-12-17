// Cliente de la superficie pública (esquema pub_visitas): sin sesión, solo con el enlace no adivinable.
// Usa un cliente propio sin persistencia de sesión: un informe público no debe depender de quién esté
// conectado en el navegador.
import { createClient } from "@supabase/supabase-js";
import { configuracionSupabase } from "../lib/supabase.ts";
import type { InformePublico, PortalPublico } from "../activos/tipos.ts";
import { aDataUrl } from "../activos/almacen.ts";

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
/**
 * Los bytes de un archivo del informe salen de la función de borde publico-visita-archivo, que comprueba el enlace
 * y la huella y es la única vía anónima al cubo privado. Devuelve el archivo como data: o null si no existe.
 */
async function archivoPorFuncion(parametro: "t" | "p", token: string, id: string): Promise<string | null> {
  const c = configuracionSupabase();
  if (!c) throw new Error("La aplicación no está configurada.");
  const r = await fetch(`${c.url}/functions/v1/publico-visita-archivo?${parametro}=${encodeURIComponent(token)}&a=${encodeURIComponent(id)}`, { headers: { apikey: c.claveAnonima } });
  if (r.status === 404) return null;
  if (r.status === 429) throw new Error("Demasiados intentos. Espera unos minutos.");
  if (r.status === 422) throw new Error("El archivo se ha alterado.");
  if (!r.ok) throw new Error(`No se pudo cargar el archivo (${r.status})`);
  return aDataUrl(new Uint8Array(await r.arrayBuffer()), r.headers.get("content-type") ?? "image/jpeg");
}
export const archivoPublico = (token: string, id: string) => archivoPorFuncion("t", token, id);
export const portalPublico = (token: string) => rpc<PortalPublico>("portal", { p_token: token });
export const logoPortal = (token: string, id: string) => archivoPorFuncion("p", token, id);
