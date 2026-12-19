// Lógica pura de la pantalla de soporte de la empresa: el administrador abre y cierra sesiones de soporte (api.soporte_abrir y
// api.soporte_cerrar). Sin DOM ni React, para probarla con node:test. El servidor repite todas estas comprobaciones: aquí solo se avisa antes.
// El consentimiento es de la empresa (D-100): la plataforma no se abre una sesión a sí misma.

export const MOTIVO_MIN = 10;
export const MOTIVO_MAX = 500;
export const TICKET_MIN = 3;
export const TICKET_MAX = 60;
export const HORAS_MIN = 1;
export const HORAS_MAX = 8;
export const HORAS_POR_DEFECTO = 2;
/** Una empresa no abre más de 20 sesiones en 24 horas. */
export const MAX_SESIONES_DIA = 20;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Los mismos caracteres que rechaza el servidor (plataforma.texto_limpio): controles, espacios raros y marcas invisibles. */
const RARO = /[\u0000-\u001F\u007F-\u00A0\u00AD\u061C\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u3000\uFEFF\uFFF9-\uFFFB]/;

export interface DatosApertura { agente: string; ticket: string; motivo: string; horas: number }

const textoValido = (t: string, min: number, max: number): boolean => { const v = t.replace(/^ +| +$/g, ""); return v.length >= min && v.length <= max && !RARO.test(v); };

/** Problemas del formulario, por campo. Vacío si se puede enviar. */
export function validarApertura(d: DatosApertura): Partial<Record<keyof DatosApertura, string>> {
  const e: Partial<Record<keyof DatosApertura, string>> = {};
  if (!UUID.test(d.agente.trim())) e.agente = "Indica el identificador del agente de soporte: 36 caracteres con guiones.";
  if (!textoValido(d.ticket, TICKET_MIN, TICKET_MAX)) e.ticket = `El ticket debe tener entre ${TICKET_MIN} y ${TICKET_MAX} caracteres, en una sola línea.`;
  if (!textoValido(d.motivo, MOTIVO_MIN, MOTIVO_MAX)) e.motivo = `Cuenta el motivo en ${MOTIVO_MIN} a ${MOTIVO_MAX} caracteres, en una sola línea.`;
  if (!Number.isInteger(d.horas) || d.horas < HORAS_MIN || d.horas > HORAS_MAX) e.horas = `La sesión dura de ${HORAS_MIN} a ${HORAS_MAX} horas.`;
  return e;
}

const DETALLES: Record<string, string> = {
  consentimiento_del_cliente: "Solo el administrador de la empresa, con segundo factor, puede abrir una sesión de soporte.",
  duracion_no_valida: `Una sesión de soporte dura de ${HORAS_MIN} a ${HORAS_MAX} horas.`,
  agente_no_valido: "Ese identificador no es el de un agente de soporte de la plataforma. Pídele el correcto desde su pantalla de Soporte.",
  limite_sesiones: "Tu empresa ya abrió 20 sesiones de soporte en 24 horas. Espera antes de abrir otra.",
};
export function mensajeSoporte(codigo: string | null, detalle: string | null, mensaje: string): string {
  if (detalle && DETALLES[detalle]) return DETALLES[detalle]!;
  if (codigo === "42501") return "Solo el administrador de la empresa, con segundo factor, puede hacer esto.";
  return mensaje;
}

// ---- Sesiones abiertas desde este navegador --------------------------------------------------------------------------------------
// El servidor no ofrece todavía una función que liste las sesiones de la propia empresa: la pantalla recuerda en este navegador las que
// abrió desde él para poder cerrarlas. Es una comodidad de quien las abrió, no un registro: el registro es la cadena de auditoría de la empresa.

export interface SesionRecordada { id: string; ticket: string; motivo: string; inicio: string; fin: string; cerradaEn: string | null }
export type EstadoRecordada = "abierta" | "caducada" | "cerrada";

export const claveSesiones = (tenantId: string): string => `ops.soporte.sesiones.${tenantId}`;

const esRecordada = (x: unknown): x is SesionRecordada => {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" && UUID.test(o.id) && typeof o.ticket === "string" && typeof o.motivo === "string"
    && typeof o.inicio === "string" && !Number.isNaN(Date.parse(o.inicio)) && typeof o.fin === "string" && !Number.isNaN(Date.parse(o.fin))
    && (o.cerradaEn === null || typeof o.cerradaEn === "string");
};

/** Lee la lista guardada. Un texto roto, que falte o que no sea una lista da una lista vacía; las filas no válidas se descartan. */
export function leerRecordadas(texto: string | null): SesionRecordada[] {
  if (!texto) return [];
  try {
    const v: unknown = JSON.parse(texto);
    return Array.isArray(v) ? v.filter(esRecordada) : [];
  } catch { return []; }
}

/** Añade una sesión recién abierta y conserva solo las de los últimos dos días (las más recientes primero, hasta 40). */
export function anadirRecordada(lista: readonly SesionRecordada[], nueva: SesionRecordada, ahora: number): SesionRecordada[] {
  const limite = ahora - 2 * 86_400_000;
  return [nueva, ...lista.filter((s) => s.id !== nueva.id)].filter((s) => Date.parse(s.fin) >= limite).sort((a, b) => b.inicio.localeCompare(a.inicio)).slice(0, 40);
}

export function estadoRecordada(s: Pick<SesionRecordada, "fin" | "cerradaEn">, ahora: number): EstadoRecordada {
  if (s.cerradaEn) return "cerrada";
  return ahora >= Date.parse(s.fin) ? "caducada" : "abierta";
}
export const ROTULO_RECORDADA: Record<EstadoRecordada, string> = { abierta: "Abierta", caducada: "Caducada", cerrada: "Cerrada" };

export const minutosQueQuedan = (s: Pick<SesionRecordada, "fin" | "cerradaEn">, ahora: number): number =>
  estadoRecordada(s, ahora) === "abierta" ? Math.max(0, Math.ceil((Date.parse(s.fin) - ahora) / 60_000)) : 0;

/** Marca como cerrada una sesión de la lista. Las que no están no cambian. */
export const marcarCerrada = (lista: readonly SesionRecordada[], id: string, cuando: string): SesionRecordada[] =>
  lista.map((s) => (s.id === id && !s.cerradaEn ? { ...s, cerradaEn: cuando } : s));
