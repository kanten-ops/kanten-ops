// Lógica pura de la información sobre datos y de los derechos: validación de una solicitud, formato de fechas y estados. Sin DOM ni red,
// para probarla con node:test.
import { DERECHOS, type IdDerecho } from "./textos.ts";

export const DETALLE_MAX = 2000;
export const NOTA_MIN = 5;
export const NOTA_MAX = 1000;

export interface Lectura { leida: boolean; leida_en: string | null }

export type EstadoSolicitud = "recibida" | "en_tramite" | "prorrogada" | "resuelta" | "denegada";

export interface MiSolicitud {
  id: string;
  derecho: IdDerecho;
  detalle: string | null;
  recibida_en: string;
  vence_en: string;
  estado: EstadoSolicitud;
  nota: string | null;
}

export interface SolicitudEmpresa extends MiSolicitud {
  prorrogada: boolean;
  vencida: boolean;
  persona: string | null;
  con_ficha: boolean;
}

export interface ResumenPrivacidad { personas_con_cuenta: number; han_leido: number; solicitudes_abiertas: number }

export const esDerecho = (x: unknown): x is IdDerecho => typeof x === "string" && DERECHOS.some((d) => d.id === x);
export const esFinal = (e: EstadoSolicitud): boolean => e === "resuelta" || e === "denegada";

export interface ProblemasSolicitud { derecho?: string; detalle?: string }

/** Lo que el navegador comprueba antes de enviar; el servidor lo vuelve a comprobar todo. */
export function validarSolicitud(derecho: string, detalle: string): ProblemasSolicitud {
  const p: ProblemasSolicitud = {};
  if (!esDerecho(derecho)) p.derecho = "Elige qué quieres pedir.";
  if (detalle.length > DETALLE_MAX) p.detalle = `El texto es demasiado largo: máximo ${DETALLE_MAX} caracteres.`;
  return p;
}

/** Resolver una solicitud exige explicarlo a la persona; pasar a «en trámite» no. */
export function problemaDeResolucion(estado: EstadoSolicitud, nota: string): string | null {
  if (estado === "en_tramite" || estado === "recibida") return null;
  const n = nota.trim();
  if (n.length < NOTA_MIN) return `Explica la decisión en la nota (al menos ${NOTA_MIN} caracteres): la persona la leerá.`;
  if (n.length > NOTA_MAX) return `La nota es demasiado larga: máximo ${NOTA_MAX} caracteres.`;
  return null;
}

/** Decisiones que se ofrecen según el estado actual: una cerrada no se reabre y la prórroga se da una sola vez. */
export function decisionesPosibles(s: Pick<SolicitudEmpresa, "estado" | "prorrogada">): EstadoSolicitud[] {
  if (esFinal(s.estado)) return [];
  const d: EstadoSolicitud[] = [];
  if (s.estado !== "en_tramite") d.push("en_tramite");
  if (!s.prorrogada) d.push("prorrogada");
  d.push("resuelta", "denegada");
  return d;
}

const MS_DIA = 86_400_000;
/** Días enteros que faltan para el vencimiento; negativo si ya venció. */
export function diasHastaVencer(venceEn: string, ahora: number): number {
  return Math.ceil((new Date(venceEn).getTime() - ahora) / MS_DIA);
}

const formato = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
export const fechaLarga = (iso: string): string => formato.format(new Date(iso));
