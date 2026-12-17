// Rótulos de pausas e incidencias. Vocabulario neutro: sede, zona, trabajador, evento.
import type { EstadoIncidencia, EstadoMovimiento, MotivoPausa, TipoIncidencia } from "./tipos.ts";

export const ROTULO_MOTIVO: Record<MotivoPausa, string> = { descanso: "Descanso", comida: "Comida", gestion: "Gestión", otro: "Otro" };
export const AYUDA_MOTIVO: Record<MotivoPausa, string> = {
  descanso: "Un descanso corto, por ejemplo el café.",
  comida: "La pausa de la comida.",
  gestion: "Una gestión del trabajo fuera del puesto.",
  otro: "Otro motivo.",
};

export const ROTULO_TIPO: Record<TipoIncidencia, string> = {
  sin_entrada: "No fichó la entrada a tiempo",
  sin_salida: "Olvidó fichar la salida",
  pausa_excedida: "Pausa excedida",
  fuera_de_zona: "Fichaje fuera de zona",
  sin_descanso: "Jornada sin descanso mínimo",
  duplicado: "Fichaje duplicado",
};
export const ROTULO_TIPO_CORTO: Record<TipoIncidencia, string> = {
  sin_entrada: "Entrada", sin_salida: "Salida", pausa_excedida: "Pausa", fuera_de_zona: "Zona", sin_descanso: "Descanso", duplicado: "Duplicado",
};

/** Lo que ve el trabajador en su app. */
export const TEXTO_TRABAJADOR: Record<TipoIncidencia, string> = {
  sin_entrada: "No consta tu fichaje de entrada del turno previsto.",
  sin_salida: "Tu jornada sigue abierta: no consta tu fichaje de salida.",
  pausa_excedida: "Una pausa tuya duró más de lo permitido.",
  fuera_de_zona: "Un fichaje tuyo se hizo fuera de la zona de la sede.",
  sin_descanso: "Tu jornada no alcanzó el descanso mínimo.",
  duplicado: "Hay un fichaje repetido en tu jornada.",
};

export const ROTULO_ESTADO: Record<EstadoIncidencia, string> = { abierta: "Abierta", justificada: "Justificada", resuelta: "Resuelta" };
export const ROTULO_MOVIMIENTO: Record<EstadoMovimiento, string> = { comentada: "Comentario", justificada: "Justificada", resuelta: "Resuelta", reabierta: "Reabierta" };
export const ROTULO_ORIGEN: Record<string, string> = { manual: "Un gestor", automatico: "El sistema", trabajador: "La persona" };

/** Motivos de rechazo del servidor que solo existen para las pausas. */
export const TEXTO_MOTIVO_PAUSA: Record<string, string> = {
  pausa_sin_jornada: "Para pausar tienes que haber fichado la entrada.",
  ya_en_pausa: "Ya estás en pausa.",
  sin_pausa_abierta: "No estás en pausa: no hay nada que reanudar.",
  motivo_no_permitido: "Tu empresa no permite ese motivo de pausa.",
  motivo_no_valido: "Ese motivo de pausa no existe.",
  motivo_obligatorio: "Tu empresa pide indicar el motivo de la pausa.",
  demasiadas_pausas: "Has llegado al máximo de pausas de la jornada.",
};

/** Rótulo de un evento del libro en los recibos del móvil. */
export function rotuloEvento(tipo: string): string {
  switch (tipo) {
    case "entrada": return "Entrada";
    case "salida": return "Salida";
    case "pausa_inicio": return "Pausa";
    case "pausa_fin": return "Reanudación";
    default: return tipo;
  }
}

const ESTADO_DETALLE: Record<TipoIncidencia, (d: Record<string, unknown>, hora: (iso: string) => string) => string> = {
  sin_entrada: (d, h) => `Turno de ${typeof d.turno_inicio === "string" ? h(d.turno_inicio) : "?"} a ${typeof d.turno_fin === "string" ? h(d.turno_fin) : "?"}`,
  sin_salida: (d, h) => (typeof d.salida_automatica === "string" ? `Entrada a las ${h(String(d.entrada))}; el sistema cerró la jornada a las ${h(d.salida_automatica)}` : `Entrada a las ${typeof d.entrada === "string" ? h(d.entrada) : "?"}`),
  pausa_excedida: (d) => `${ROTULO_MOTIVO[(d.motivo as MotivoPausa) ?? "otro"] ?? "Pausa"}: ${String(d.minutos ?? "?")} min con un máximo de ${String(d.max_min ?? "?")}${d.abierta ? " (seguía abierta)" : ""}`,
  fuera_de_zona: (d, h) => `${d.evento === "entrada" ? "Entrada" : d.evento === "salida" ? "Salida" : d.evento === "pausa_inicio" ? "Pausa" : d.evento === "pausa_fin" ? "Reanudación" : "Fichaje"} a las ${typeof d.hora === "string" ? h(d.hora) : "?"}`,
  sin_descanso: (d) => `Jornada de ${String(d.jornada_min ?? "?")} min con ${String(d.descanso_min ?? 0)} min de descanso; se piden ${String(d.requerido_min ?? "?")}`,
  duplicado: (d, h) => `Repetido a las ${typeof d.hora === "string" ? h(d.hora) : "?"}`,
};

/** Frase corta con el detalle de una incidencia. */
export function detalleIncidencia(tipo: TipoIncidencia, detalle: Record<string, unknown>, hora: (iso: string) => string): string {
  return ESTADO_DETALLE[tipo](detalle ?? {}, hora);
}
