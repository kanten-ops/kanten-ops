// Cobertura de las necesidades de personal por franja frente a los turnos del borrador. Puro y sin DOM.
// Se mide cada 15 minutos: el mínimo de personas presentes en la franja y el máximo dicen si falta o sobra gente.
import { diaSemana, instanteDe, sumarDias } from "../lib/tiempo.ts";
import type { NecesidadFila } from "./tipos.ts";

export interface CeldaCobertura { worker_ref: string | null; inicio: string; fin: string; puesto_id: string | null }

export interface FilaCobertura {
  necesidadId: string;
  fecha: string;
  inicio: string;
  fin: string;
  puestoId: string | null;
  previsto: number;
  minimo: number;
  maximo: number;
  deficit: number;
  exceso: number;
}

const PASO_MS = 15 * 60_000;

/** Necesidades que valen un día: recurrentes por día de la semana o de esa fecha, dentro de su vigencia. */
export function necesidadesDelDia(necesidades: NecesidadFila[], fecha: string): NecesidadFila[] {
  return necesidades.filter((n) => {
    if (n.vigente_desde && fecha < n.vigente_desde) return false;
    if (n.vigente_hasta && fecha > n.vigente_hasta) return false;
    return n.fecha !== null ? n.fecha === fecha : n.dia_semana === diaSemana(fecha);
  });
}

export function calcularCobertura(o: {
  necesidades: NecesidadFila[];
  celdas: CeldaCobertura[];
  dias: string[];
  tz: string;
  /** Con true cuentan también los turnos sin persona (para saber qué hay que asignar). Por defecto solo los asignados. */
  incluirSinAsignar?: boolean;
}): FilaCobertura[] {
  const out: FilaCobertura[] = [];
  const celdas = o.celdas
    .filter((c) => o.incluirSinAsignar || c.worker_ref !== null)
    .map((c) => ({ ...c, a: Date.parse(c.inicio), b: Date.parse(c.fin) }));
  for (const fecha of o.dias) {
    for (const n of necesidadesDelDia(o.necesidades, fecha)) {
      const ini = Date.parse(instanteDe(fecha, n.hora_inicio.slice(0, 5), o.tz));
      const fin = Date.parse(instanteDe(fecha, n.hora_fin.slice(0, 5), o.tz));
      if (!(fin > ini)) continue;
      let minimo = Number.POSITIVE_INFINITY;
      let maximo = 0;
      for (let t = ini; t < fin; t += PASO_MS) {
        const hasta = Math.min(t + PASO_MS, fin);
        let cuenta = 0;
        for (const c of celdas) {
          if (n.puesto_id && c.puesto_id !== n.puesto_id) continue;
          if (c.a < hasta && c.b > t) cuenta++;
        }
        if (cuenta < minimo) minimo = cuenta;
        if (cuenta > maximo) maximo = cuenta;
      }
      if (!Number.isFinite(minimo)) minimo = 0;
      out.push({
        necesidadId: n.id, fecha, inicio: new Date(ini).toISOString(), fin: new Date(fin).toISOString(), puestoId: n.puesto_id, previsto: n.personas,
        minimo, maximo, deficit: Math.max(0, n.personas - minimo), exceso: Math.max(0, maximo - n.personas),
      });
    }
  }
  return out;
}

/** Resumen por día para la fila de necesidades de la rejilla: peor déficit, mayor exceso y si todo está cubierto. */
export function resumenPorDia(filas: FilaCobertura[], dias: string[]): Record<string, { deficit: number; exceso: number; previsto: number; hay: boolean }> {
  const r: Record<string, { deficit: number; exceso: number; previsto: number; hay: boolean }> = {};
  for (const d of dias) r[d] = { deficit: 0, exceso: 0, previsto: 0, hay: false };
  for (const f of filas) {
    const x = r[f.fecha];
    if (!x) continue;
    x.hay = true;
    x.deficit = Math.max(x.deficit, f.deficit);
    x.exceso = Math.max(x.exceso, f.exceso);
    x.previsto = Math.max(x.previsto, f.previsto);
  }
  return r;
}

/**
 * Huecos por cubrir de una cobertura medida con los turnos existentes: cada hueco es un tramo continuo en el que
 * falta una persona más. Sirve para crear turnos nuevos desde las necesidades.
 */
export function huecosDeCobertura(o: { necesidades: NecesidadFila[]; celdas: CeldaCobertura[]; dias: string[]; tz: string }): { inicio: string; fin: string; puestoId: string | null; necesidadId: string }[] {
  const huecos: { inicio: string; fin: string; puestoId: string | null; necesidadId: string }[] = [];
  const celdas = o.celdas.map((c) => ({ ...c, a: Date.parse(c.inicio), b: Date.parse(c.fin) }));
  for (const fecha of o.dias) {
    for (const n of necesidadesDelDia(o.necesidades, fecha)) {
      const ini = Date.parse(instanteDe(fecha, n.hora_inicio.slice(0, 5), o.tz));
      const fin = Date.parse(instanteDe(fecha, n.hora_fin.slice(0, 5), o.tz));
      const pasos = Math.max(0, Math.round((fin - ini) / PASO_MS));
      const falta: number[] = [];
      for (let i = 0; i < pasos; i++) {
        const t = ini + i * PASO_MS;
        let cuenta = 0;
        for (const c of celdas) {
          if (n.puesto_id && c.puesto_id !== n.puesto_id) continue;
          if (c.a < t + PASO_MS && c.b > t) cuenta++;
        }
        falta.push(Math.max(0, n.personas - cuenta));
      }
      for (;;) {
        let i = falta.findIndex((x) => x > 0);
        if (i < 0) break;
        const desde = i;
        while (i < falta.length && (falta[i] ?? 0) > 0) { falta[i] = (falta[i] ?? 0) - 1; i++; }
        huecos.push({ inicio: new Date(ini + desde * PASO_MS).toISOString(), fin: new Date(ini + i * PASO_MS).toISOString(), puestoId: n.puesto_id, necesidadId: n.id });
      }
    }
  }
  return huecos;
}

export const diasSiguientes = (desde: string, n: number): string[] => Array.from({ length: n }, (_, i) => sumarDias(desde, i));
