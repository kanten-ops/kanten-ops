// Explicación en castellano del rechazo que el servidor da a una escritura que estaba en cola. La
// persona la ve cuando recupera la red y descubre que su solicitud no se aceptó.
import type { ErrorApi } from "../lib/api.ts";

const MOTIVOS: Record<string, string> = {
  categoria_sin_saldo: "Ese tipo de ausencia no tiene saldo en tu empresa.",
  fecha_pasada_requiere_administrador: "Cuando la solicitud llegó, las fechas ya habían pasado. Con fechas pasadas solo registra el administrador: habla con él.",
  ausencia_fecha_pasada: "Cuando la solicitud llegó, las fechas ya habían pasado. Con fechas pasadas solo registra el administrador: habla con él.",
  saldo_insuficiente: "No tienes saldo suficiente para esos días.",
  solapada: "Ya tienes una ausencia en esas fechas.",
};

const MOTIVOS_TURNO: Record<string, string> = {
  descanso_insuficiente: "No se pudo aceptar: se cruzaría con tus turnos o no respetaría tu descanso entre jornadas. Si quieres ese turno, propón un cambio por el tuyo del mismo día.",
  oferta_cerrada: "Esa oferta ya no estaba abierta cuando llegó tu respuesta: otra persona la aceptó o su autora la retiró.",
  periodo_cerrado: "Ese periodo ya está cerrado: ya no se pueden cambiar sus turnos.",
  turno_no_publicado: "Ese turno ya no está publicado: lo cambió quien planifica antes de que llegara tu oferta.",
  turno_pasado: "Ese turno ya ha empezado o ha pasado: no se puede ofrecer.",
};

/** Texto que ve la persona cuando el servidor rechazó una escritura que se hizo sin red. */
export function explicarMotivo(motivo: string | undefined, tipo: "solicitar_ausencia" | "ofrecer_turno" | "aceptar_oferta" = "solicitar_ausencia"): string {
  const que = tipo === "solicitar_ausencia" ? "la solicitud" : tipo === "ofrecer_turno" ? "tu oferta" : "tu respuesta";
  if (!motivo) return `El servidor no aceptó ${que}.`;
  if (tipo !== "solicitar_ausencia" && MOTIVOS_TURNO[motivo]) return MOTIVOS_TURNO[motivo]!;
  return MOTIVOS[motivo] ?? `El servidor no aceptó ${que} (${motivo}).`;
}

export function explicarError(e: ErrorApi): string {
  if (e.detalle === "modulo_no_contratado") return "Esta función no está contratada por tu empresa: la solicitud no se envió.";
  if (e.codigo === "42501") return e.message && e.message.length > 20 ? `No tienes permiso: ${e.message}` : "No tienes permiso para hacer esta solicitud.";
  if (e.codigo === "22023") return `Los datos de la solicitud no son válidos: ${e.message}`;
  return `El servidor rechazó la solicitud: ${e.message}`;
}
