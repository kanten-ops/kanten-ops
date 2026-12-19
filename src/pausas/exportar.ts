// Exportación del informe de horas netas y pausas a Excel (con el motor propio src/lib/xlsx.ts, sin dependencias) y a CSV con las
// reglas de la planificación (comillas, protección frente a fórmulas). Puro: construye bytes; descargarlos es cosa de la pantalla.
import { escribirXlsx, type HojaXlsx, type OpcionesHoja } from "../lib/xlsx.ts";
import { aCsv, type Celda, type Tabla } from "../planificacion/exportar.ts";
import { ROTULO_MOTIVO } from "./textos.ts";
import type { InformePausas, MotivoPausa } from "./tipos.ts";

const horas = (min: number | null | undefined): number | null => (min === null || min === undefined ? null : Math.round((min / 60) * 100) / 100);

export interface MetaPausas { sedes: Record<string, string>; sede: string; generado: string }

const ESTADO_PAUSA: Record<string, string> = { cerrada: "Cerrada", abierta: "Abierta", cerrada_por_salida: "Cerrada por la salida", sin_cierre: "Sin cierre (la jornada terminó sin salida)" };

/** Tres tablas: una fila por persona, una por persona y día y una por pausa. */
export function tablasPausas(inf: InformePausas, meta: MetaPausas): { resumen: Tabla; dias: Tabla; pausas: Tabla } {
  const nombre = (ref: string): string => inf.personas.find((p) => p.worker_ref === ref)?.nombre ?? ref;
  const resumen: Tabla = {
    nombre: "Resumen",
    cabecera: ["Persona", "Sede", "Horas brutas", "Pausas pagadas (h)", "Pausas no pagadas (h)", "Horas netas", "Horas planificadas", "Balance (h)", "Pausas", "Incidencias abiertas"],
    filas: inf.personas.map((p) => [
      p.nombre ?? p.worker_ref, p.sede_id ? meta.sedes[p.sede_id] ?? "" : "", horas(p.brutas_min), horas(p.pausa_pagada_min), horas(p.pausa_no_pagada_min),
      horas(p.netas_min), horas(p.planificadas_min), horas(p.balance_min), p.n_pausas, p.incidencias_abiertas,
    ]),
  };
  const dias: Tabla = {
    nombre: "Por día",
    cabecera: ["Persona", "Fecha", "Horas brutas", "Pausas pagadas (h)", "Pausas no pagadas (h)", "Horas netas", "Pausas"],
    filas: inf.personas.flatMap((p) => p.dias.map((d): Celda[] => [p.nombre ?? p.worker_ref, d.fecha, horas(d.brutas_min), horas(d.pausa_pagada_min), horas(d.pausa_no_pagada_min), horas(d.netas_min), d.pausas])),
  };
  const pausas: Tabla = {
    nombre: "Pausas",
    cabecera: ["Persona", "Inicio", "Fin", "Minutos", "Motivo", "Pagada", "Máximo (min)", "Estado"],
    filas: inf.pausas.map((p): Celda[] => [nombre(p.worker_ref), p.inicio, p.fin, p.minutos, ROTULO_MOTIVO[p.motivo as MotivoPausa] ?? p.motivo, p.pagada, p.max_min, ESTADO_PAUSA[p.estado] ?? p.estado]),
  };
  return { resumen, dias, pausas };
}

/** Libro de Excel con las tres tablas y una hoja con los datos del informe. */
export function aXlsxPausas(inf: InformePausas, meta: MetaPausas): Uint8Array {
  const t = tablasPausas(inf, meta);
  const ancho = (x: Tabla) => x.cabecera.map((h, i) => Math.min(48, Math.max(10, Math.max(h.length, ...x.filas.map((f) => String(f[i] ?? "").length)) + 2)));
  const formatos = (x: Tabla): ("general" | "decimal2")[] => x.cabecera.map((h) => (/\(h\)|Horas|Balance/.test(h) ? "decimal2" : "general"));
  const info: HojaXlsx & OpcionesHoja = {
    nombre: "Informe", cabeceras: [1], anchos: [30, 80],
    filas: [
      ["Dato", "Valor"], ["Informe", "Horas netas, pausas y balance"], ["Sede", meta.sede], ["Desde", inf.desde], ["Hasta", inf.hasta], ["Generado", meta.generado],
      ["Cómo se calcula", "Horas netas = horas brutas de las jornadas válidas menos las pausas no pagadas. Balance = horas netas menos horas planificadas."],
      ["Personas", inf.totales.personas], ["Horas netas (total)", horas(inf.totales.netas_min)], ["Balance (total, h)", horas(inf.totales.balance_min)],
      ["Truncado", inf.truncado ? "Sí: solo las primeras 400 personas" : "No"],
    ],
  };
  return escribirXlsx([info, ...[t.resumen, t.dias, t.pausas].map((x): HojaXlsx & OpcionesHoja => ({ nombre: x.nombre, filas: [x.cabecera, ...x.filas], cabeceras: [1], congelar: 1, anchos: ancho(x), formatos: formatos(x) }))]);
}

export function csvPausas(inf: InformePausas, meta: MetaPausas): { resumen: string; dias: string; pausas: string } {
  const t = tablasPausas(inf, meta);
  return { resumen: aCsv(t.resumen), dias: aCsv(t.dias), pausas: aCsv(t.pausas) };
}

export function nombreArchivoPausas(inf: Pick<InformePausas, "desde" | "hasta">, sede: string, ext: "csv" | "xlsx"): string {
  const limpio = sede.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return `pausas-${limpio || "empresa"}-${inf.desde}-${inf.hasta}.${ext}`;
}
