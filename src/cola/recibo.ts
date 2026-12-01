// Recibo corto de un evento, con el mismo formato que la maqueta del sitio
// (sitio/src/componentes/MaquetaFichaje.tsx): «Guardado en tu móvil, enviado a las HH:MM» o
// «Guardado en tu móvil, pendiente de envío», y un código de seis caracteres con un guion tras los
// dos primeros (por ejemplo «K7-M2QX»). El alfabeto excluye los caracteres que se confunden al
// leerlos en voz alta o en una pantalla pequeña: I, O, 0 y 1.
//
// A diferencia de la maqueta, el código no es aleatorio: sale de los últimos seis bytes del
// event_id, que son aleatorios tanto en UUID v4 como en v7. Así el mismo evento tiene siempre el
// mismo código en el teléfono y, en el futuro, en el portal y en el verificador.
import { bytesDeUuid } from "./identificadores.ts";

export const ALFABETO_RECIBO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** 32 símbolos: cada byte módulo 32 es uniforme (256 es múltiplo de 32), sin sesgo. */
export function codigoRecibo(eventId: string): string {
  const b = bytesDeUuid(eventId).subarray(10, 16);
  const c = Array.from(b, (n) => ALFABETO_RECIBO[n % ALFABETO_RECIBO.length]).join("");
  return `${c.slice(0, 2)}-${c.slice(2)}`;
}

/**
 * «retenido»: el servidor lo guardó aparte para revisión humana (contador de placa menor, evento
 * anterior a una revocación) y no está todavía en el libro. No bloquea la cola ni se reenvía solo.
 */
export type EstadoEvento = "pendiente" | "enviando" | "enviado" | "rechazado" | "retenido";

export interface Recibo {
  event_id: string;
  codigo: string;
  event_type: string;
  estado: EstadoEvento;
  /** Hora local de guardado en el teléfono, en milisegundos Unix. */
  guardado_en: number;
  /** Hora local en que el servidor confirmó la recepción, o null. */
  enviado_en: number | null;
  motivo: string | null;
}

export interface TextosRecibo {
  guardado: string;
  enviado: string;
  pendiente: string;
  rechazado: string;
  retenido: string;
}

/** Textos de messages/es.json (espacio Cola), repetidos aquí para usar el recibo fuera de React. */
export const TEXTOS_RECIBO_ES: TextosRecibo = {
  guardado: "Guardado en tu móvil",
  enviado: "enviado a las",
  pendiente: "pendiente de envío",
  rechazado: "no aceptado por el servidor",
  retenido: "en revisión en el servidor",
};

export function horaMinuto(ms: number, zonaHoraria?: string): string {
  return new Date(ms).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: zonaHoraria });
}

export function textoRecibo(r: Recibo, textos: TextosRecibo = TEXTOS_RECIBO_ES, zonaHoraria?: string): string {
  if (r.estado === "enviado" && r.enviado_en !== null) return `${textos.guardado}, ${textos.enviado} ${horaMinuto(r.enviado_en, zonaHoraria)}`;
  if (r.estado === "rechazado") return `${textos.guardado}, ${textos.rechazado}`;
  if (r.estado === "retenido") return `${textos.guardado}, ${textos.retenido}`;
  return `${textos.guardado}, ${textos.pendiente}`;
}
