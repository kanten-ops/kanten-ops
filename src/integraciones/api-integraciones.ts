// Llamadas de la consola a las funciones de gestión de claves y webhooks (migración 20270135000200). Los errores salen ya en castellano (src/lib/api.ts).
import { leer, llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";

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

export const integraciones = {
  claves: (c: ClienteOps) => leer<ClaveApi>(c.from("integ_claves").select("*").order("creada_en", { ascending: false })),
  crearClave: (c: ClienteOps, a: { nombre: string; alcances: Alcance[]; dias: number; limite: number }) =>
    llamar<{ id: string; prefijo: string; clave: string; caduca_en: string; aviso: string }>(c, "integ_clave_crear", { p_nombre: a.nombre, p_alcances: a.alcances, p_dias: a.dias, p_limite_min: a.limite }),
  revocarClave: (c: ClienteOps, id: string, motivo: string) => llamar<boolean>(c, "integ_clave_revocar", { p_id: id, p_motivo: motivo }),
  webhooks: (c: ClienteOps) => leer<Webhook>(c.from("integ_webhooks").select("*").order("creado_en", { ascending: false })),
  guardarWebhook: (c: ClienteOps, p: { id?: string; nombre: string; url: string; eventos: EventoWebhook[]; activo: boolean }) =>
    llamar<{ id: string; secreto?: string; aviso?: string }>(c, "integ_webhook_guardar", { p }),
  rotarSecreto: (c: ClienteOps, id: string, solapeHoras: number) => llamar<{ secreto: string; aviso: string }>(c, "integ_webhook_rotar_secreto", { p_id: id, p_solape_horas: solapeHoras }),
  probarWebhook: (c: ClienteOps, id: string) => llamar<string>(c, "integ_webhook_probar", { p_id: id }),
  entregas: (c: ClienteOps) => leer<EntregaWebhook>(c.from("integ_entregas").select("*").order("creada_en", { ascending: false }).limit(50)),
  reintentar: (c: ClienteOps, id: string) => llamar<boolean>(c, "integ_entrega_reintentar", { p_id: id }),
  accesos: (c: ClienteOps) => leer<AccesoApi>(c.from("integ_accesos").select("*").order("en", { ascending: false }).limit(50)),
};
