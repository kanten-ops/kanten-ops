// Lógica pura de la consola del dispatcher («Coordinación»): resumen del día, urgencias, turnos de hoy y rondas asignables. Sin DOM ni
// React, para probarla con node:test. El dispatcher no recibe nombres de personas (solo un código de ficha), no gestiona turnos ni
// ausencias y mira las incidencias de pausas sin resolverlas; esto no amplía ningún permiso: solo ordena lo que la base ya le entrega.
import type { DatosPanel } from "../paneles/datos.ts";
import { fechaLocal } from "../lib/tiempo.ts";
import type { Celda } from "../lib/tipos.ts";
import type { TurnoAbierto } from "../planificacion/tipos.ts";
import type { IncidenciaFila } from "../pausas/tipos.ts";
import type { Alerta, FilaSeguimiento, Severidad } from "../rondas/tipos.ts";

export interface ResumenCoordinacion {
  presentes: number | null;
  entradasHoy: number | null;
  salidasHoy: number | null;
  incidencias: number | null;
  alertas: number | null;
  alertasCriticas: number;
  rondasEnCurso: number | null;
  rondasRetrasadas: number | null;
  rondasSinAsignar: number | null;
  turnosSinCubrir: number | null;
  ausentesHoy: number | null;
}

const n = <T,>(l: readonly T[] | null | undefined): number | null => (l ? l.length : null);

/** Cifras de la pantalla de inicio. Un dato que no se pudo pedir (módulo no contratado o error) queda en null y la tarjeta lo dice. */
export function resumenCoordinacion(d: DatosPanel, abiertos: readonly TurnoAbierto[] | null, ahora: number): ResumenCoordinacion {
  const rondas = d.rondas?.rondas ?? null;
  const sinCubrir = abiertos ? abiertos.filter((t) => Date.parse(t.fin) > ahora).length : null;
  return {
    presentes: d.resumen ? d.resumen.presentes : null,
    entradasHoy: d.resumen ? d.resumen.fichajes_hoy.entradas : null,
    salidasHoy: d.resumen ? d.resumen.fichajes_hoy.salidas : null,
    incidencias: n(d.incidencias),
    alertas: n(d.alertas),
    alertasCriticas: d.alertas ? d.alertas.filter((a) => a.severidad === "critica").length : 0,
    rondasEnCurso: rondas ? rondas.filter((r) => r.situacion === "en_curso").length : null,
    rondasRetrasadas: rondas ? rondas.filter((r) => r.situacion === "retrasada").length : null,
    rondasSinAsignar: rondas ? rondas.filter(sinAsignarPendiente).length : null,
    turnosSinCubrir: sinCubrir,
    ausentesHoy: n(d.ausencias),
  };
}

/** Una ronda sin responsable que todavía no ha empezado: lo único que el dispatcher puede asignar. */
export const sinAsignarPendiente = (r: FilaSeguimiento): boolean => r.sin_asignar && (r.estado === "programada");
export const rondaAsignable = (r: FilaSeguimiento): boolean => r.estado === "programada";

const PESO_SEVERIDAD: Record<Severidad, number> = { critica: 0, alerta: 1, aviso: 2 };

export type Urgente =
  | { clase: "alerta"; id: string; instante: string; sedeId: string | null; severidad: Severidad; tipo: string }
  | { clase: "incidencia"; id: string; instante: string; sedeId: string | null; severidad: null; tipo: string };

/** Lo que pide atención primero: las alertas de rondas críticas y de alerta, luego las incidencias de fichaje, luego los avisos. */
export function urgentes(alertas: readonly Alerta[] | null, incidencias: readonly IncidenciaFila[] | null, limite = 6): Urgente[] {
  const a: Urgente[] = (alertas ?? []).filter((x) => x.estado === "abierta").map((x) => ({ clase: "alerta", id: `a${x.id}`, instante: x.creada_en, sedeId: x.sede_id, severidad: x.severidad, tipo: x.tipo }));
  const i: Urgente[] = (incidencias ?? []).filter((x) => x.estado === "abierta").map((x) => ({ clase: "incidencia", id: `i${x.id}`, instante: x.detectada_en, sedeId: x.sede_id, severidad: null, tipo: x.tipo }));
  const rango = (u: Urgente) => (u.severidad === null ? 1.5 : PESO_SEVERIDAD[u.severidad]);
  return [...a, ...i].sort((x, y) => rango(x) - rango(y) || y.instante.localeCompare(x.instante)).slice(0, limite);
}

export type SituacionTurno = "pendiente" | "en_curso" | "terminado";
export interface TurnoDia { id: string; sedeId: string; inicio: string; fin: string; workerRef: string | null; puestoId: string | null; situacion: SituacionTurno }

/** Turnos publicados que ocupan el día de hoy en la zona horaria de la sede (un turno de noche entra en el día en que empieza). */
export function turnosDeHoy(celdas: readonly Celda[], sedeId: string, tz: string, ahora: number): TurnoDia[] {
  const hoy = fechaLocal(new Date(ahora).toISOString(), tz);
  return celdas
    .filter((c) => c.estado === "publicado" && fechaLocal(c.inicio, tz) === hoy)
    .map((c) => ({
      id: c.id, sedeId, inicio: c.inicio, fin: c.fin, workerRef: c.worker_ref, puestoId: c.puesto_id,
      situacion: (ahora >= Date.parse(c.fin) ? "terminado" : ahora >= Date.parse(c.inicio) ? "en_curso" : "pendiente") as SituacionTurno,
    }))
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id.localeCompare(b.id));
}

export interface CoberturaSede { total: number; asignados: number; sinAsignar: number; enCurso: number; pendientes: number; terminados: number }
export function coberturaDe(turnos: readonly TurnoDia[]): CoberturaSede {
  const sinAsignar = turnos.filter((t) => t.workerRef === null).length;
  return {
    total: turnos.length, asignados: turnos.length - sinAsignar, sinAsignar,
    enCurso: turnos.filter((t) => t.situacion === "en_curso").length,
    pendientes: turnos.filter((t) => t.situacion === "pendiente").length,
    terminados: turnos.filter((t) => t.situacion === "terminado").length,
  };
}

/** El dispatcher no recibe nombres: «Ficha 1a2b3c» identifica a la persona sin decir quién es. */
export const fichaCorta = (workerRef: string | null, nombre?: string | null): string => (nombre ? nombre : workerRef ? `Ficha ${workerRef.replace(/-/g, "").slice(0, 6)}` : "Sin asignar");

/** Texto de una cifra que puede no haberse podido pedir. */
export const cifraONulo = (v: number | null): string | number => (v === null ? "—" : v);

/** «Hace 5 min», «hace 2 h» o «hace 3 días» respecto de ahora. */
export function haceCuanto(iso: string, ahora: number): string {
  const min = Math.max(0, Math.floor((ahora - Date.parse(iso)) / 60_000));
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}

/** Pantallas del dispatcher y el módulo que cada una necesita; sin módulo se ve siempre. */
export const PANTALLAS_COORDINACION = [
  { href: "/consola/coordinacion", texto: "Inicio", modulo: null as string | null },
  { href: "/consola/coordinacion/turnos", texto: "Turnos de hoy", modulo: null },
  { href: "/consola/coordinacion/incidencias", texto: "Incidencias", modulo: null },
  { href: "/consola/coordinacion/rondas", texto: "Rondas y partes", modulo: null },
  { href: "/consola/coordinacion/mensajes", texto: "Mensajes", modulo: "equipo" },
] as const;
