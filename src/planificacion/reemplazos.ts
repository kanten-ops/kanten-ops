// Sugerencias de reemplazo: cuando un turno se queda sin persona (hueco) o su persona está ausente, ordena a quién se
// le puede dar. Usa las mismas restricciones que la propuesta automática (solver/restricciones.ts, adaptadas de Timefold,
// Apache-2.0): para cada candidato mide qué cambia al añadirle el turno, y lo explica con razones legibles. Una restricción
// dura nueva (solape, descanso, ausencia, competencia, jornada máxima) hace al candidato no apto; las blandas ordenan.
// Puro y determinista: no escribe nada, la decisión es de quien planifica.
import { diaSemana, fechaLocal } from "../lib/tiempo.ts";
import { evaluarPersona, turnoCalc, ventanasDeAusencia, type ParamsPersona, type TurnoCalc } from "./solver/restricciones.ts";
import type { DatosCelda, DatosSolver } from "./solver/modelo.ts";

export interface Razon { tipo: "bloquea" | "aviso" | "ventaja"; texto: string }

export interface Candidato {
  worker_ref: string;
  nombre: string | null;
  apto: boolean;
  /** Menor es mejor. Entre aptos ordena por coste blando; los no aptos van detrás, de menor a mayor gravedad. */
  puntos: number;
  razones: Razon[];
  /** Minutos de trabajo que ya tiene en el cuadrante y con el turno añadido. */
  minutos_antes: number;
  minutos_despues: number;
  objetivo_semana_min: number | null;
}

export interface Hueco {
  celda_id: string;
  motivo: "sin_asignar" | "ausencia";
  worker_ref: string | null;
  nombre: string | null;
  inicio: string;
  fin: string;
  puesto_id: string | null;
}

const ms = (iso: string) => Date.parse(iso);

function paramsDe(datos: DatosSolver, ref: string): { p: ParamsPersona; nombre: string | null } | null {
  const w = datos.trabajadores.find((x) => x.worker_ref === ref);
  if (!w) return null;
  const tz = datos.cuadrante.zona_horaria;
  const dias = Math.round((ms(`${datos.cuadrante.hasta}T00:00:00Z`) - ms(`${datos.cuadrante.desde}T00:00:00Z`)) / 86_400_000) + 1;
  return {
    nombre: w.nombre,
    p: {
      workerRef: ref,
      descansoMin: datos.politica.descanso_min_entre_jornadas_h * 60,
      pausaMin: datos.politica.pausa_min_misma_jornada_min,
      jornadaMaxMin: datos.politica.jornada_max_h * 60,
      objetivoSemanaMin: w.contrato && !w.contrato.anualizado ? Math.round(w.contrato.horas_semana * 60 * (dias / 7)) : null,
      competencias: w.competencias.length > 0 ? new Set(w.competencias) : null,
      evitar: new Set(w.preferencias.filter((x) => x.tipo === "evitar").map((x) => x.dia_semana)),
      preferir: new Set(w.preferencias.filter((x) => x.tipo === "preferir").map((x) => x.dia_semana)),
      ausencias: datos.ausencias.filter((a) => a.worker_ref === ref).flatMap((a) => ventanasDeAusencia(a, tz)),
      tz, desde: datos.cuadrante.desde, hasta: datos.cuadrante.hasta,
    },
  };
}

function turnosDe(datos: DatosSolver, ref: string, excluir: string): TurnoCalc[] {
  const tz = datos.cuadrante.zona_horaria;
  const propios = datos.celdas.filter((c) => c.worker_ref === ref && c.id !== excluir).map((c) => turnoCalc(c.id, c.inicio, c.fin, c.puesto_id, c.descanso_min, tz, true));
  const contexto = datos.contexto.filter((c) => c.worker_ref === ref).map((c) => turnoCalc(`ctx:${c.inicio}`, c.inicio, c.fin, null, c.descanso_min, tz, false));
  return [...propios, ...contexto].sort((a, b) => a.inicio - b.inicio);
}

/** Turnos que necesitan a alguien: los sin persona y los de personas con una ausencia que se cruza. */
export function huecosPorCubrir(datos: DatosSolver): Hueco[] {
  const tz = datos.cuadrante.zona_horaria;
  const out: Hueco[] = [];
  for (const c of datos.celdas) {
    if (c.worker_ref === null) {
      out.push({ celda_id: c.id, motivo: "sin_asignar", worker_ref: null, nombre: null, inicio: c.inicio, fin: c.fin, puesto_id: c.puesto_id });
      continue;
    }
    const info = paramsDe(datos, c.worker_ref);
    if (!info) continue;
    const ini = ms(c.inicio);
    const fin = ms(c.fin);
    if (info.p.ausencias.some((v) => Math.min(fin, v.hasta) - Math.max(ini, v.desde) > 0)) {
      out.push({ celda_id: c.id, motivo: "ausencia", worker_ref: c.worker_ref, nombre: info.nombre, inicio: c.inicio, fin: c.fin, puesto_id: c.puesto_id });
    }
  }
  void tz;
  return out.sort((a, b) => ms(a.inicio) - ms(b.inicio));
}

const TEXTO_BLOQUEO: Record<string, string> = {
  solapamiento: "ya tiene otro turno a esa hora",
  pausa_misma_jornada: "no le quedaría pausa entre dos turnos del mismo día",
  descanso_entre_jornadas: "no tendría el descanso mínimo entre jornadas",
  competencia_puesto: "no tiene el puesto entre sus competencias",
  no_disponible: "está ausente o no disponible",
  jornada_maxima: "pasaría la jornada máxima del día",
};

/** Candidatos para un turno del cuadrante (una celda), ordenados de mejor a peor. */
export function sugerirReemplazos(datos: DatosSolver, celdaId: string, o: { max?: number } = {}): { turno: DatosCelda; candidatos: Candidato[] } | null {
  const celda = datos.celdas.find((c) => c.id === celdaId);
  if (!celda) return null;
  const tz = datos.cuadrante.zona_horaria;
  const nuevo = turnoCalc(celda.id, celda.inicio, celda.fin, celda.puesto_id, celda.descanso_min, tz, true);
  const dow = diaSemana(fechaLocal(celda.inicio, tz));
  const candidatos: Candidato[] = [];
  for (const w of datos.trabajadores) {
    if (w.worker_ref === celda.worker_ref) continue;
    const info = paramsDe(datos, w.worker_ref);
    if (!info) continue;
    const base = turnosDe(datos, w.worker_ref, celdaId);
    const antes = evaluarPersona(base, info.p, false);
    const despues = evaluarPersona([...base, nuevo].sort((a, b) => a.inicio - b.inicio), info.p, true);
    const razones: Razon[] = [];
    const durasNuevas = Math.max(0, despues.duras - antes.duras);
    for (const h of despues.hallazgos) {
      if (h.tipo === "dura" && (h.claves.includes(celdaId) || h.claves.length === 0)) razones.push({ tipo: "bloquea", texto: `${TEXTO_BLOQUEO[h.restriccion] ?? h.restriccion}: ${h.detalle}` });
    }
    // Lo que ya incumplía sin el turno no es culpa de este turno.
    if (durasNuevas === 0) razones.splice(0, razones.length);
    const apto = durasNuevas === 0;
    if (apto) {
      const dBlanda = despues.blandas - antes.blandas;
      if (info.p.preferir.has(dow)) razones.push({ tipo: "ventaja", texto: "prefiere trabajar ese día" });
      if (info.p.evitar.has(dow)) razones.push({ tipo: "aviso", texto: "prefiere no trabajar ese día" });
      if (info.p.objetivoSemanaMin !== null) {
        const falta = info.p.objetivoSemanaMin - antes.minutos;
        const dur = Math.max(0, (nuevo.fin - nuevo.inicio) / 60_000 - nuevo.descansoMin);
        if (falta >= dur) razones.push({ tipo: "ventaja", texto: `le faltan ${Math.round(falta / 6) / 10} h para su contrato de la semana` });
        else if (antes.minutos >= info.p.objetivoSemanaMin) razones.push({ tipo: "aviso", texto: `ya cubre las ${Math.round(info.p.objetivoSemanaMin / 6) / 10} h de su contrato: serían horas extra` });
      }
      if (despues.hallazgos.some((h) => h.restriccion === "dias_consecutivos")) razones.push({ tipo: "aviso", texto: "acumularía más de seis días seguidos" });
      candidatos.push({ worker_ref: w.worker_ref, nombre: info.nombre, apto, puntos: dBlanda + antes.minutos / 10, razones, minutos_antes: antes.minutos, minutos_despues: despues.minutos, objetivo_semana_min: info.p.objetivoSemanaMin });
    } else {
      candidatos.push({ worker_ref: w.worker_ref, nombre: info.nombre, apto, puntos: 1e6 + durasNuevas, razones, minutos_antes: antes.minutos, minutos_despues: despues.minutos, objetivo_semana_min: info.p.objetivoSemanaMin });
    }
  }
  candidatos.sort((a, b) => a.puntos - b.puntos || (a.nombre ?? a.worker_ref).localeCompare(b.nombre ?? b.worker_ref, "es"));
  return { turno: celda, candidatos: o.max ? candidatos.slice(0, o.max) : candidatos };
}
