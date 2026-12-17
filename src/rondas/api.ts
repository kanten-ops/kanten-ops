// Llamadas del módulo de rondas que no son una función normal de PostgREST: la lectura de la placa NFC, que solo se verifica por la
// función de borde «ronda-lectura» (clave de envoltura de las placas), y el cliente de la superficie pública.
import { createClient } from "@supabase/supabase-js";
import { ErrorApi } from "../lib/api.ts";
import { configuracionSupabase, type ClienteKanten } from "../lib/supabase.ts";
import type { InformePublico } from "./tipos.ts";

/** Llama a una función de borde con la sesión de la persona. Sin red lanza un error «sin conexión» y la bandeja la reintenta. */
export async function llamarFuncion<T>(cliente: ClienteKanten, nombre: string, cuerpo: Record<string, unknown>): Promise<T> {
  const c = configuracionSupabase();
  if (!c) throw new ErrorApi("La aplicación no está configurada.");
  const { data } = await cliente.auth.getSession();
  if (!data.session) throw new ErrorApi("La sesión ha caducado. Vuelve a entrar.", "PGRST301");
  let r: Response;
  try {
    r = await fetch(`${c.url}/functions/v1/${nombre}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data.session.access_token}`, apikey: c.claveAnonima }, body: JSON.stringify(cuerpo) });
  } catch {
    throw new ErrorApi("Sin conexión con el servidor", null, null, true);
  }
  if (r.status === 401) throw new ErrorApi("La sesión ha caducado. Vuelve a entrar.", "PGRST301");
  // 5xx es pasajero (el servicio de confianza no responde): se trata como falta de red y se reintenta; 4xx es definitivo.
  if (r.status >= 500) throw new ErrorApi("El servicio de rondas no responde", null, null, true);
  const j = (await r.json().catch(() => null)) as T & { motivo?: string } | null;
  if (r.status >= 400) throw new ErrorApi(j?.motivo ? `Rechazado: ${j.motivo}` : `Rechazado (${r.status})`, String(r.status));
  return j as T;
}

function publico() {
  const c = configuracionSupabase();
  if (!c) throw new Error("La aplicación no está configurada.");
  return createClient(c.url, c.claveAnonima, { db: { schema: "pub_rondas" }, auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
export async function informePublicoRondas(token: string): Promise<InformePublico | null> {
  const r = await publico().rpc("informe", { p_token: token });
  if (r.error) throw new Error(r.error.code === "PT429" ? "Demasiados intentos. Espera unos minutos." : r.error.message);
  return (r.data ?? null) as InformePublico | null;
}
export async function archivoPublicoRondas(token: string, id: string): Promise<string | null> {
  const r = await publico().rpc("archivo", { p_token: token, p_id: id });
  if (r.error) return null;
  return (r.data ?? null) as string | null;
}
