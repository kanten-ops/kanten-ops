// Lógica pura de la pantalla de soporte de la empresa: el administrador elige un agente, abre y cierra sesiones de soporte (api.soporte_agentes,
// api.soporte_abrir, api.soporte_cerrar) y las lista (api.soporte_sesiones_empresa). Sin DOM ni React, para probarla con node:test. El servidor repite todas estas comprobaciones: aquí solo se avisa antes.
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
  if (!UUID.test(d.agente.trim())) e.agente = "Elige el agente de soporte.";
  if (!textoValido(d.ticket, TICKET_MIN, TICKET_MAX)) e.ticket = `El ticket debe tener entre ${TICKET_MIN} y ${TICKET_MAX} caracteres, en una sola línea.`;
  if (!textoValido(d.motivo, MOTIVO_MIN, MOTIVO_MAX)) e.motivo = `Cuenta el motivo en ${MOTIVO_MIN} a ${MOTIVO_MAX} caracteres, en una sola línea.`;
  if (!Number.isInteger(d.horas) || d.horas < HORAS_MIN || d.horas > HORAS_MAX) e.horas = `La sesión dura de ${HORAS_MIN} a ${HORAS_MAX} horas.`;
  return e;
}

const DETALLES: Record<string, string> = {
  consentimiento_del_cliente: "Solo el administrador de la empresa, con segundo factor, puede abrir una sesión de soporte.",
  duracion_no_valida: `Una sesión de soporte dura de ${HORAS_MIN} a ${HORAS_MAX} horas.`,
  agente_no_valido: "Ese agente ya no es un agente de soporte de la plataforma. Actualiza la lista y elige otro.",
  limite_sesiones: "Tu empresa ya abrió 20 sesiones de soporte en 24 horas. Espera antes de abrir otra.",
};
export function mensajeSoporte(codigo: string | null, detalle: string | null, mensaje: string): string {
  if (detalle && DETALLES[detalle]) return DETALLES[detalle]!;
  if (codigo === "42501") return "Solo el administrador de la empresa, con segundo factor, puede hacer esto.";
  return mensaje;
}

// ---- Sesiones de la empresa, tal como las lista el servidor --------------------------------------------------------------------------
// api.soporte_sesiones_empresa las da, abiertas y cerradas, de la más reciente a la más antigua y paginadas. Nada se recuerda en el navegador:
// el registro es el del servidor (core.sesion_soporte, de solo inserción) y la cadena de auditoría de la empresa.

/** Una fila de api.soporte_sesiones_empresa. No lleva ninguna cuenta de personas de la empresa: solo si la abrió quien pregunta. */
export interface SesionEmpresa {
  id: string;
  agente_id: string;
  /** Nombre visible del agente; nulo si todavía no se ha registrado. */
  agente_nombre: string | null;
  ticket: string;
  motivo: string;
  inicio: string;
  fin: string;
  estado: EstadoSesionEmpresa;
  cerrada_en: string | null;
  cerrada_por: "empresa" | "agente" | null;
  abierta_por_mi: boolean;
}
export type EstadoSesionEmpresa = "abierta" | "caducada" | "cerrada" | "futura";
export interface PaginaSesiones { total: number; filas: SesionEmpresa[] }

/** api.soporte_agentes: solo el nombre visible y el identificador de cada agente registrado y disponible. */
export interface AgenteSoporte { id: string; nombre_visible: string }

/** Sesiones por página que pide la pantalla (el servidor admite hasta 200). */
export const SESIONES_POR_PAGINA = 10;

export const paginasDeSesiones = (total: number, tamano: number = SESIONES_POR_PAGINA): number => Math.max(1, Math.ceil(total / tamano));

/** La hora de la pantalla se refresca cada 30 s y va por detrás del reloj del servidor: una sesión recién abierta no es «futura». */
export const TOLERANCIA_RELOJ_MS = 30_000;
/** Estado de una sesión con el reloj de la pantalla: una sesión que estaba abierta al cargar caduca sola sin volver a pedir nada. */
export function estadoSesion(s: Pick<SesionEmpresa, "inicio" | "fin" | "cerrada_en">, ahora: number): EstadoSesionEmpresa {
  if (s.cerrada_en) return "cerrada";
  if (ahora >= Date.parse(s.fin)) return "caducada";
  if (ahora + TOLERANCIA_RELOJ_MS < Date.parse(s.inicio)) return "futura";
  return "abierta";
}
export const ROTULO_ESTADO_SESION: Record<EstadoSesionEmpresa, string> = { abierta: "Abierta", caducada: "Caducada", cerrada: "Cerrada", futura: "Aún no empieza" };

export const minutosQueQuedan = (s: Pick<SesionEmpresa, "inicio" | "fin" | "cerrada_en">, ahora: number): number =>
  estadoSesion(s, ahora) === "abierta" ? Math.max(0, Math.ceil((Date.parse(s.fin) - ahora) / 60_000)) : 0;

/** Quién cerró la sesión, en una frase corta. */
export const quienCerro = (s: Pick<SesionEmpresa, "cerrada_en" | "cerrada_por">): string =>
  !s.cerrada_en ? "" : s.cerrada_por === "agente" ? "cerrada por el agente" : "cerrada por la empresa";

/** El agente al que se le abre la sesión debe ser uno de los que ofrece el servidor. Con la lista vacía no se puede abrir ninguna. */
export const agenteOfrecido = (lista: readonly AgenteSoporte[], id: string): boolean => lista.some((a) => a.id === id);
