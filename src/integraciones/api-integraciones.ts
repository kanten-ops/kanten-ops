// Llamadas de la consola a las funciones de gestión de claves y webhooks (migración 20270135000200). Los errores salen ya en castellano (src/lib/api.ts).
import { aErrorApi, ErrorApi, leer, llamar } from "../lib/api.ts";
import { configuracionSupabase, type ClienteOps } from "../lib/supabase.ts";

export type Alcance = "fichajes" | "ausencias" | "horas";
export const ALCANCES: { id: Alcance; titulo: string; ayuda: string }[] = [
  { id: "fichajes", titulo: "Fichajes", ayuda: "Jornadas de entrada y salida con las correcciones aprobadas." },
  { id: "ausencias", titulo: "Ausencias", ayuda: "Vacaciones, permisos, asuntos propios, ausencias justificadas y bajas (sin diagnóstico)." },
  { id: "horas", titulo: "Horas de nómina", ayuda: "Variables de los periodos cerrados, con la huella del cierre." },
];

export type EventoWebhook = "periodo.cerrado" | "periodo.reabierto" | "ausencia.aprobada" | "ausencia.cancelada" | "fichaje.corregido";
export const EVENTOS: { id: EventoWebhook; titulo: string }[] = [
  { id: "periodo.cerrado", titulo: "Se cierra un periodo de nómina" },
  { id: "periodo.reabierto", titulo: "Se reabre un periodo cerrado" },
  { id: "ausencia.aprobada", titulo: "Se aprueba una ausencia" },
  { id: "ausencia.cancelada", titulo: "Se cancela una ausencia" },
  { id: "fichaje.corregido", titulo: "Se aprueba la corrección de un fichaje" },
];

export interface ClaveApi {
  id: string; nombre: string; prefijo: string; alcances: Alcance[]; limite_min: number; caduca_en: string; creada_en: string;
  revocada_en: string | null; motivo_revocacion: string | null; ultimo_uso: string | null; usos: number;
}
export interface Webhook { id: string; nombre: string; url: string; eventos: EventoWebhook[]; activo: boolean; creado_en: string }
export interface EntregaWebhook {
  id: string; webhook_id: string; evento: string; objeto_id: string; payload: Record<string, unknown>; estado: "pendiente" | "entregada" | "agotada";
  intentos: number; proximo_intento: string; ultimo_status: number | null; ultimo_error: string | null; creada_en: string; entregada_en: string | null;
}
export interface AccesoApi { id: number; clave_id: string; en: string; ruta: string; resultado: string; n_filas: number | null }

/**
 * El alta de un webhook y la rotación de su secreto pasan por la función de borde «webhooks-gestion»: el secreto de firma se guarda cifrado con una clave
 * de envoltura que la base no tiene y que solo conoce esa función (D-113). El resto de la gestión va directo a la base.
 */
export async function llamarGestionWebhooks<T>(c: ClienteOps, ruta: "/webhook/guardar" | "/webhook/rotar", cuerpo: Record<string, unknown>,
  enviar: typeof fetch = (...a) => fetch(...a)): Promise<T> {
  const cfg = configuracionSupabase();
  if (!cfg) throw new ErrorApi("La aplicación no está configurada.");
  const { data } = await c.auth.getSession();
  if (!data.session) throw new ErrorApi("La sesión ha caducado. Vuelve a entrar.", "PGRST301");
  let r: Response;
  try {
    r = await enviar(`${cfg.url.replace(/\/+$/, "")}/functions/v1/webhooks-gestion${ruta}`, {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data.session.access_token}`, apikey: cfg.claveAnonima }, body: JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi("Sin conexión con el servidor", null, null, true);
  }
  const j = (await r.json().catch(() => null)) as (T & { mensaje?: string; codigo?: string; motivo?: string }) | null;
  if (r.ok) return j as T;
  if (r.status === 401) throw new ErrorApi("La sesión ha caducado. Vuelve a entrar.", "PGRST301");
  if (r.status === 503) throw new ErrorApi("El servicio de webhooks no está disponible en este momento. Inténtalo más tarde.", "503");
  throw aErrorApi({ message: j?.mensaje ?? "No se pudo completar la operación.", code: j?.codigo ?? undefined, details: j?.motivo ?? null });
}

export const integraciones = {
  claves: (c: ClienteOps) => leer<ClaveApi>(c.from("integ_claves").select("*").order("creada_en", { ascending: false })),
  crearClave: (c: ClienteOps, a: { nombre: string; alcances: Alcance[]; dias: number; limite: number }) =>
    llamar<{ id: string; prefijo: string; clave: string; caduca_en: string; aviso: string }>(c, "integ_clave_crear", { p_nombre: a.nombre, p_alcances: a.alcances, p_dias: a.dias, p_limite_min: a.limite }),
  revocarClave: (c: ClienteOps, id: string, motivo: string) => llamar<boolean>(c, "integ_clave_revocar", { p_id: id, p_motivo: motivo }),
  webhooks: (c: ClienteOps) => leer<Webhook>(c.from("integ_webhooks").select("*").order("creado_en", { ascending: false })),
  guardarWebhook: (c: ClienteOps, p: { id?: string; nombre: string; url: string; eventos: EventoWebhook[]; activo: boolean }) =>
    llamarGestionWebhooks<{ id: string; secreto?: string; aviso?: string }>(c, "/webhook/guardar", p),
  rotarSecreto: (c: ClienteOps, id: string, solapeHoras: number) => llamarGestionWebhooks<{ secreto: string; aviso: string }>(c, "/webhook/rotar", { id, solape_horas: solapeHoras }),
  probarWebhook: (c: ClienteOps, id: string) => llamar<string>(c, "integ_webhook_probar", { p_id: id }),
  entregas: (c: ClienteOps) => leer<EntregaWebhook>(c.from("integ_entregas").select("*").order("creada_en", { ascending: false }).limit(50)),
  reintentar: (c: ClienteOps, id: string) => llamar<boolean>(c, "integ_entrega_reintentar", { p_id: id }),
  accesos: (c: ClienteOps) => leer<AccesoApi>(c.from("integ_accesos").select("*").order("en", { ascending: false }).limit(50)),
};
