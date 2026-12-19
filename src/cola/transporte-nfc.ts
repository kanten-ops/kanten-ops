// Transporte de la cola con dos destinos. Un fichaje con etiqueta NFC lleva el mensaje de la etiqueta (clave «sdm») dentro del contenido y solo
// lo puede verificar el servicio de confianza (la función de borde «fichaje-nfc»); el resto de eventos va por la RPC de siempre. Se enruta
// evento a evento y en orden, y la cola mantiene lo que ya hacía: un resultado pasajero detiene el lote para no adelantar a los siguientes.
import { ErrorTransporte, type EventoSaliente, type ResultadoEvento, type TransporteEventos } from "./transporte.ts";

/** Verdadero si el contenido del evento lleva un mensaje de etiqueta NFC. Mira la clave sin reserializar nada. */
export function llevaMensajeDeEtiqueta(contenido: string): boolean {
  try {
    const j = JSON.parse(contenido) as Record<string, unknown>;
    return typeof j === "object" && j !== null && !Array.isArray(j) && "sdm" in j;
  } catch {
    return false;
  }
}

export function enrutarPorEtiqueta(general: TransporteEventos, conEtiqueta: TransporteEventos): TransporteEventos {
  return {
    async enviar(lote: readonly EventoSaliente[]): Promise<ResultadoEvento[]> {
      const resultados: ResultadoEvento[] = [];
      for (const ev of lote) {
        const destino = llevaMensajeDeEtiqueta(ev.contenido) ? conEtiqueta : general;
        let r: ResultadoEvento[];
        try {
          r = await destino.enviar([ev]);
        } catch (e) {
          // Sin red en el primer evento del lote: el error sube y la cola lo trata como lote pasajero. Con eventos ya contestados, se devuelven.
          if (resultados.length === 0) throw e instanceof ErrorTransporte ? e : new ErrorTransporte(String((e as Error)?.message ?? e));
          return resultados;
        }
        const x = r[0];
        if (!x) return resultados;
        resultados.push(x);
        if (x.resultado === "reintentar") break;
      }
      return resultados;
    },
  };
}
