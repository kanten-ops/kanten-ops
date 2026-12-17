// Cliente de la función de borde «acceso»: presentar el dispositivo en la sesión, canjear un código de un gestor y
// usar la llave del teléfono (WebAuthn con @simplewebauthn/browser, MIT) como segundo factor.
import { startAuthentication, startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { configuracionSupabase } from "../lib/supabase.ts";
import { firmarConPar, olvidarPar, parDeDispositivo } from "./clave-dispositivo.ts";
import { aBase64, mensajeVinculo, plataformaCorta, sessionIdDeToken } from "./mensaje.ts";
import type { RespuestaVinculo } from "./tipos.ts";

export const soportaLlave = (): boolean => typeof window !== "undefined" && browserSupportsWebAuthn();

async function pedir<T>(token: string, ruta: string, cuerpo: Record<string, unknown>): Promise<T> {
  const cfg = configuracionSupabase();
  if (!cfg) throw new Error("Falta la configuración del servidor");
  const r = await fetch(`${cfg.url}/functions/v1/acceso${ruta}`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: cfg.claveAnonima, authorization: `Bearer ${token}` },
    body: JSON.stringify(cuerpo),
  });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string; motivo?: string };
  if (!r.ok && !(j as { estado?: string }).estado) throw new Error(j.error ?? `Error ${r.status}`);
  return j;
}

const nonce = () => aBase64(crypto.getRandomValues(new Uint8Array(18))).replace(/[+/=]/g, "x");

async function cuerpoDePosesion(token: string, usuario: string): Promise<Record<string, unknown>> {
  const sid = sessionIdDeToken(token);
  if (!sid) throw new Error("La sesión no trae identificador");
  const par = (await parDeDispositivo(usuario))!;
  const instante = new Date().toISOString();
  const n = nonce();
  const firma = await firmarConPar(par, mensajeVinculo(sid, instante, n, par.spki));
  return { spki: aBase64(par.spki), firma: aBase64(firma), instante, nonce: n, nombre: plataformaCorta(navigator.userAgent), plataforma: plataformaCorta(navigator.userAgent) };
}

/** Presenta la clave de este móvil en la sesión. La respuesta dice si queda vinculada, pendiente de aprobación o revocada. */
export async function presentarDispositivo(token: string, usuario: string, regenerar = false): Promise<RespuestaVinculo> {
  return pedir<RespuestaVinculo>(token, "/vincular", { ...(await cuerpoDePosesion(token, usuario)), regenerar });
}

export async function canjearCodigo(token: string, usuario: string, codigo: string): Promise<RespuestaVinculo> {
  return pedir<RespuestaVinculo>(token, "/canjear", { ...(await cuerpoDePosesion(token, usuario)), codigo });
}

export { olvidarPar };

/** Da de alta una llave en este teléfono. Pide la huella o el rostro. */
export async function registrarLlaveAcceso(token: string, nombre: string): Promise<void> {
  const o = await pedir<{ reto_id: string; opciones: Parameters<typeof startRegistration>[0]["optionsJSON"] }>(token, "/llave/registro_opciones", {});
  const respuesta = await startRegistration({ optionsJSON: o.opciones });
  await pedir(token, "/llave/registro_verificar", { reto_id: o.reto_id, respuesta, nombre });
}

/** Comprueba la llave: es el segundo factor de esta sesión y la confirmación reciente. */
export async function usarLlaveAcceso(token: string): Promise<void> {
  const o = await pedir<{ reto_id: string; opciones: Parameters<typeof startAuthentication>[0]["optionsJSON"] }>(token, "/llave/autenticacion_opciones", {});
  const respuesta = await startAuthentication({ optionsJSON: o.opciones });
  await pedir(token, "/llave/autenticacion_verificar", { reto_id: o.reto_id, respuesta });
}
