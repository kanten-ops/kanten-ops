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

export function explicarMotivo(motivo: string | undefined): string {
  if (!motivo) return "El servidor no aceptó la solicitud.";
  return MOTIVOS[motivo] ?? `El servidor no aceptó la solicitud (${motivo}).`;
}

export function explicarError(e: ErrorApi): string {
  if (e.detalle === "modulo_no_contratado") return "Esta función no está contratada por tu empresa: la solicitud no se envió.";
  if (e.codigo === "42501") return e.message && e.message.length > 20 ? `No tienes permiso: ${e.message}` : "No tienes permiso para hacer esta solicitud.";
  if (e.codigo === "22023") return `Los datos de la solicitud no son válidos: ${e.message}`;
  return `El servidor rechazó la solicitud: ${e.message}`;
}
