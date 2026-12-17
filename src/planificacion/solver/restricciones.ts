// Evaluación de las restricciones de UNA persona sobre sus turnos (los del cuadrante y los publicados alrededor).
// Casi todas las restricciones de un cuadrante dependen solo de los turnos de cada persona, así que cambiar un turno de
// persona obliga a reevaluar solo a dos. Las penalizaciones se miden en minutos, como en Timefold.
import { diaSemana, fechaLocal, instanteDe, sumarDias } from "../../lib/tiempo.ts";

export interface TurnoCalc {
  clave: string;
  inicio: number;
  fin: number;
  puestoId: string | null;
  descansoMin: number;
  /** Fecha local de inicio. */
  dia: string;
  /** Cuenta para las restricciones propias del cuadrante (los publicados de alrededor solo sirven de contexto). */
  enCuadrante: boolean;
}

export interface VentanaAusencia { desde: number; hasta: number }

export interface ParamsPersona {
  workerRef: string;
  descansoMin: number;
  pausaMin: number;
  jornadaMaxMin: number;
  objetivoSemanaMin: number | null;
  competencias: Set<string> | null;
  evitar: Set<number>;
  preferir: Set<number>;
  ausencias: VentanaAusencia[];
  tz: string;
  desde: string;
  hasta: string;
}

export interface ResultadoPersona {
  duras: number;
  blandas: number;
  /** Minutos de trabajo (sin descanso) de los turnos del cuadrante. */
  minutos: number;
  hallazgos: { restriccion: string; tipo: "dura" | "blanda"; puntos: number; detalle: string; claves: string[] }[];
}

export const PESO_SIN_CUBRIR = 1000;
const PESO_COMPETENCIA = 600;
const PESO_DIA_CONSECUTIVO = 480;

const min = (ms: number) => ms / 60_000;
const hhmm = (ms: number, tz: string) => new Date(ms).toLocaleTimeString("es-ES", { timeZone: tz, hour: "2-digit", minute: "2-digit" });

export function ventanasDeAusencia(a: { desde: string; hasta: string; clase: string; franja: string; hora_desde: string | null; hora_hasta: string | null }, tz: string): VentanaAusencia[] {
  const out: VentanaAusencia[] = [];
  if (a.franja === "dia_completo") {
    out.push({ desde: Date.parse(instanteDe(a.desde, "00:00", tz)), hasta: Date.parse(instanteDe(sumarDias(a.hasta, 1), "00:00", tz)) });
  } else if (a.franja === "manana") {
    out.push({ desde: Date.parse(instanteDe(a.desde, "00:00", tz)), hasta: Date.parse(instanteDe(a.desde, "14:00", tz)) });
  } else if (a.franja === "tarde") {
    out.push({ desde: Date.parse(instanteDe(a.desde, "14:00", tz)), hasta: Date.parse(instanteDe(sumarDias(a.desde, 1), "00:00", tz)) });
  } else if (a.franja === "horas" && a.hora_desde && a.hora_hasta) {
    out.push({ desde: Date.parse(instanteDe(a.desde, a.hora_desde.slice(0, 5), tz)), hasta: Date.parse(instanteDe(a.desde, a.hora_hasta.slice(0, 5), tz)) });
  }
  return out;
}

export const turnoCalc = (clave: string, inicio: string, fin: string, puestoId: string | null, descansoMin: number, tz: string, enCuadrante: boolean): TurnoCalc => ({
  clave, inicio: Date.parse(inicio), fin: Date.parse(fin), puestoId, descansoMin, dia: fechaLocal(inicio, tz), enCuadrante,
});

/** Evalúa los turnos de una persona, ya ordenados por inicio. Con detalle devuelve cada hallazgo, para explicar la propuesta. */
export function evaluarPersona(turnos: TurnoCalc[], p: ParamsPersona, detalle: boolean): ResultadoPersona {
  let duras = 0;
  let blandas = 0;
  let minutos = 0;
  const hallazgos: ResultadoPersona["hallazgos"] = [];
  const nota = (restriccion: string, tipo: "dura" | "blanda", puntos: number, texto: string, claves: string[]) => {
    if (detalle && puntos !== 0) hallazgos.push({ restriccion, tipo, puntos, detalle: texto, claves });
  };

  // Solapamiento y descanso, contra el turno anterior de mayor fin.
  let previo: TurnoCalc | null = null;
  const porDia = new Map<string, number>();
  const dias = new Set<string>();
  for (const t of turnos) {
    if (previo && (t.enCuadrante || previo.enCuadrante)) {
      if (t.inicio < previo.fin) {
        const sol = min(Math.min(t.fin, previo.fin) - t.inicio);
        duras += sol;
        nota("solapamiento", "dura", sol, `Dos turnos se solapan ${Math.round(sol)} min (${hhmm(t.inicio, p.tz)}).`, [previo.clave, t.clave]);
      } else {
        const hueco = min(t.inicio - previo.fin);
        if (t.dia === previo.dia) {
          if (hueco < p.pausaMin) {
            duras += p.pausaMin - hueco;
            nota("pausa_misma_jornada", "dura", p.pausaMin - hueco, `Pausa de ${Math.round(hueco)} min entre dos turnos del mismo día; el mínimo es ${p.pausaMin}.`, [previo.clave, t.clave]);
          }
        } else if (hueco < p.descansoMin) {
          duras += p.descansoMin - hueco;
          nota("descanso_entre_jornadas", "dura", p.descansoMin - hueco, `Solo ${Math.round(hueco / 6) / 10} h de descanso antes del turno de las ${hhmm(t.inicio, p.tz)}; el mínimo es ${p.descansoMin / 60} h.`, [previo.clave, t.clave]);
        }
      }
    }
    if (!previo || t.fin > previo.fin) previo = t;
    porDia.set(t.dia, (porDia.get(t.dia) ?? 0) + min(t.fin - t.inicio));
    if (!t.enCuadrante) continue;

    minutos += Math.max(0, min(t.fin - t.inicio) - t.descansoMin);
    dias.add(t.dia);
    // Competencia de puesto.
    if (p.competencias && t.puestoId && !p.competencias.has(t.puestoId)) {
      duras += PESO_COMPETENCIA;
      nota("competencia_puesto", "dura", PESO_COMPETENCIA, "No tiene marcado el puesto de este turno entre sus competencias.", [t.clave]);
    }
    // Indisponibilidad: ausencias y no disponible.
    for (const v of p.ausencias) {
      const sol = min(Math.min(t.fin, v.hasta) - Math.max(t.inicio, v.desde));
      if (sol > 0) {
        duras += sol;
        nota("no_disponible", "dura", sol, `Está ausente o no disponible ${Math.round(sol)} min de este turno.`, [t.clave]);
      }
    }
    // Preferencias de día.
    const dow = diaSemana(t.dia);
    const dur = min(t.fin - t.inicio);
    if (p.evitar.has(dow)) {
      blandas += dur;
      nota("dia_a_evitar", "blanda", dur, "Prefiere no trabajar este día de la semana.", [t.clave]);
    } else if (p.preferir.has(dow)) {
      blandas -= dur * 0.5;
      nota("dia_preferido", "blanda", -dur * 0.5, "Prefiere trabajar este día de la semana.", [t.clave]);
    }
  }
  // Jornada máxima por día (turnos que empiezan ese día).
  for (const [dia, total] of porDia) {
    if (dia < p.desde || dia > p.hasta) continue;
    if (total > p.jornadaMaxMin) {
      duras += total - p.jornadaMaxMin;
      nota("jornada_maxima", "dura", total - p.jornadaMaxMin, `El ${dia} suma ${Math.round(total / 6) / 10} h; el máximo es ${p.jornadaMaxMin / 60} h.`, []);
    }
  }
  // Días seguidos de trabajo (cuadrante y alrededores).
  const ordenados = [...new Set(turnos.map((t) => t.dia))].sort();
  let racha = 0;
  let anterior: string | null = null;
  for (const d of ordenados) {
    racha = anterior && sumarDias(anterior, 1) === d ? racha + 1 : 1;
    anterior = d;
    if (racha > 6 && d >= p.desde && d <= p.hasta) {
      blandas += PESO_DIA_CONSECUTIVO;
      nota("dias_consecutivos", "blanda", PESO_DIA_CONSECUTIVO, `Lleva ${racha} días seguidos trabajando.`, []);
    }
  }
  // Horas de contrato de la semana: pasarse pesa el doble que quedarse corto.
  if (p.objetivoSemanaMin !== null) {
    const dif = minutos - p.objetivoSemanaMin;
    const pun = dif > 0 ? dif * 2 : -dif;
    blandas += pun;
    nota("horas_de_contrato", "blanda", pun, `${Math.round(minutos / 6) / 10} h planificadas frente a ${Math.round(p.objetivoSemanaMin / 6) / 10} h de contrato.`, []);
  }
  return { duras, blandas, minutos, hallazgos };
}

/** Desigualdad de carga (como el loadBalance de Timefold): raíz de la suma de cuadrados de las desviaciones, en minutos. */
export function desequilibrio(minutosPorPersona: number[]): number {
  const n = minutosPorPersona.length;
  if (n === 0) return 0;
  const media = minutosPorPersona.reduce((a, b) => a + b, 0) / n;
  let s = 0;
  for (const m of minutosPorPersona) s += (m - media) ** 2;
  return Math.sqrt(s);
}
