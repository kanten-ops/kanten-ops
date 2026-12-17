// Ayudas puras para mostrar las alertas de Estatuto y de convenio (api.alertas_cuadrante, api.alertas_turno).
// Los avisos son orientativos: no certifican cumplimiento legal ni bloquean el guardado del turno.
import type { AlertaLegal, ReglaLegal } from "./tipos.ts";

export const ETIQUETA_REGLA: Record<ReglaLegal, string> = {
  solape: "Turnos solapados",
  descanso_entre_jornadas: "Descanso entre jornadas",
  jornada_maxima: "Jornada máxima diaria",
  semana_maxima: "Horas máximas semanales",
  descanso_semanal: "Descanso semanal",
  trabajo_nocturno: "Trabajo nocturno",
};

/** Agrupa por turno (celda del borrador). Las alertas sin turno concreto (descanso semanal) no cuelgan de ninguna celda. */
export function alertasPorTurno(alertas: AlertaLegal[]): Record<string, AlertaLegal[]> {
  const out: Record<string, AlertaLegal[]> = {};
  for (const a of alertas) if (a.turno_ref) (out[a.turno_ref] ??= []).push(a);
  return out;
}

export interface ResumenAlertas { total: number; personas: number; porRegla: Partial<Record<ReglaLegal, number>> }

export function resumenAlertas(alertas: AlertaLegal[]): ResumenAlertas {
  const porRegla: Partial<Record<ReglaLegal, number>> = {};
  for (const a of alertas) porRegla[a.regla] = (porRegla[a.regla] ?? 0) + 1;
  return { total: alertas.length, personas: new Set(alertas.map((a) => a.worker_ref)).size, porRegla };
}

/** Texto corto para el atributo title de un turno con alertas. */
export const textoAlertas = (alertas: AlertaLegal[]): string => alertas.map((a) => a.texto).join("\n");

/** Una alerta por regla y por persona y día, sin repetir el mismo texto (la semana máxima se repite en cada turno de la semana). */
export function alertasDistintas(alertas: AlertaLegal[]): AlertaLegal[] {
  const visto = new Set<string>();
  const out: AlertaLegal[] = [];
  for (const a of alertas) {
    const clave = `${a.worker_ref}|${a.regla}|${a.regla === "semana_maxima" || a.regla === "descanso_semanal" ? "" : a.dia}|${a.regla === "semana_maxima" || a.regla === "descanso_semanal" ? a.texto : a.turno_ref ?? a.texto}`;
    if (visto.has(clave)) continue;
    visto.add(clave);
    out.push(a);
  }
  return out;
}
