// Textos de la planificación que dependen de datos de la base: reglas de descanso y categorías de ausencia.
import type { Infraccion } from "./tipos.ts";
import { diaMes, formatearDuracion, horaLocal, fechaLocal } from "./tiempo.ts";

export const CATEGORIA_AUSENCIA: Record<string, string> = {
  vacaciones: "Vacaciones",
  permiso_retribuido: "Permiso retribuido",
  asuntos_propios: "Asuntos propios",
  ausencia_justificada: "Ausencia justificada",
  baja: "Baja",
  no_disponible: "No disponible",
};

export const ESTADO_AUSENCIA: Record<string, string> = {
  declarada: "Declarada",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
};

/** Frase para una persona de la regla de descanso que se incumple. Los avisos son orientativos. */
export function textoInfraccion(i: Infraccion, tz: string): string {
  const cuando = i.inicio ? `${diaMes(fechaLocal(i.inicio, tz))} ${horaLocal(i.inicio, tz)}` : "";
  switch (i.regla) {
    case "solapamiento":
      return `Dos turnos se solapan (el segundo empieza el ${cuando}).`;
    case "pausa_insuficiente":
      return `Pausa de ${formatearDuracion(Math.round(i.minutos ?? 0))} entre dos turnos del mismo día; el mínimo es ${formatearDuracion(Math.round(i.minimo_min ?? 0))}.`;
    case "descanso_insuficiente":
      return `Solo ${formatearDuracion(Math.round((i.horas ?? 0) * 60))} de descanso antes del turno del ${cuando}; el mínimo es ${i.minimo_h ?? 0} h.`;
    case "jornada_excesiva":
      return `El ${i.dia ? diaMes(i.dia) : "día"} suma ${formatearDuracion(Math.round((i.horas ?? 0) * 60))}; el máximo es ${i.maximo_h ?? 0} h.`;
    default:
      return "Incumple una regla de descanso.";
  }
}
