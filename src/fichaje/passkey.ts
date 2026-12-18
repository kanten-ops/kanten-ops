// Llave del teléfono (WebAuthn) con @simplewebauthn/browser (MIT). La huella o el rostro desbloquean
// la llave DENTRO del teléfono: a OpskrOn solo llega la firma de un reto y la clave pública. Las
// verificaciones las hace la función de borde fichaje-passkey (supabase/functions/fichaje-passkey).
import { startAuthentication, startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { configuracionSupabase } from "../lib/supabase.ts";

export const soportaPasskey = (): boolean => typeof window !== "undefined" && browserSupportsWebAuthn();

async function pedir<T>(token: string, cuerpo: Record<string, unknown>): Promise<T> {
  const cfg = configuracionSupabase();
  if (!cfg) throw new Error("Falta la configuración del servidor");
  const r = await fetch(`${cfg.url}/functions/v1/fichaje-passkey`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: cfg.claveAnonima, authorization: `Bearer ${token}` },
    body: JSON.stringify(cuerpo),
  });
  const j = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`);
  return j as T;
}

/** Da de alta una llave en este teléfono. Pide la huella o el rostro. */
export async function registrarPasskey(token: string, nombre: string): Promise<void> {
  const o = await pedir<{ reto_id: string; opciones: Parameters<typeof startRegistration>[0]["optionsJSON"] }>(token, { accion: "registro_opciones" });
  const respuesta = await startRegistration({ optionsJSON: o.opciones });
  await pedir(token, { accion: "registro_verificar", reto_id: o.reto_id, respuesta, nombre });
}

/** Usa la llave: devuelve la prueba que api.fichar consume una vez (válida cinco minutos). */
export async function usarPasskey(token: string): Promise<{ prueba_id: string; verificacion_usuario: boolean }> {
  const o = await pedir<{ reto_id: string; opciones: Parameters<typeof startAuthentication>[0]["optionsJSON"] }>(token, { accion: "autenticacion_opciones" });
  const respuesta = await startAuthentication({ optionsJSON: o.opciones });
  return pedir(token, { accion: "autenticacion_verificar", reto_id: o.reto_id, respuesta });
}
