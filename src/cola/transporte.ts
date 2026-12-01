// Transporte de eventos hacia el servidor. La cola no sabe de HTTP: entrega lotes y recibe, por
// cada evento, uno de cuatro resultados.
//
//   creado     el servidor lo guardó ahora
//   duplicado  ya lo tenía (un reintento tras una respuesta perdida): para la cola es un éxito
//   rechazado  no lo aceptará nunca tal cual (contenido inválido, sin permiso): no se reintenta,
//              queda guardado en el teléfono con el motivo y no bloquea a los siguientes
//   reintentar no se sabe o falló de forma pasajera (red, 5xx, 409, 429, sesión caducada)
//
// Un evento del lote sin resultado se trata como «reintentar». Si `enviar` lanza un error, todo el
// lote se trata igual. Reintentar siempre es seguro porque el servidor deduplica por event_id.

export type ResultadoServidor = "creado" | "duplicado" | "rechazado" | "reintentar";

export interface EventoSaliente {
  event_id: string;
  /** El texto exacto que se guardó al encolar. No se reserializa nunca. */
  contenido: string;
}

export interface ResultadoEvento {
  event_id: string;
  resultado: ResultadoServidor;
  motivo?: string;
  /** Posición en el libro del cliente, si el servidor la da. */
  seq?: number;
}

export interface TransporteEventos {
  enviar(lote: readonly EventoSaliente[]): Promise<ResultadoEvento[]>;
}

export class ErrorTransporte extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorTransporte";
  }
}

const recortar = (s: string, n = 200) => (s.length > n ? `${s.slice(0, n)}…` : s);

/**
 * Traduce una respuesta HTTP de ledger.ingerir_evento (vía PostgREST o una función de borde que
 * devuelva lo mismo) a un resultado de la cola. Contrato leído en
 * supabase/migrations/20261127000100_libro_inmutable.sql:
 *  - 200 con {"estado":"creado"|"duplicado","seq":n} o {"estado":"rechazado","motivo":"evento_repetido_distinto"};
 *  - errores con código SQLSTATE en el cuerpo de PostgREST ({"code","message"}): 22023 es contenido
 *    inválido (definitivo) y 42501 es falta de permiso (PostgREST lo da como 401 sin sesión y 403 con sesión).
 */
export function interpretarRespuesta(eventId: string, status: number, cuerpo: unknown): ResultadoEvento {
  const c = (cuerpo ?? {}) as { estado?: unknown; motivo?: unknown; seq?: unknown; code?: unknown; message?: unknown };
  const seq = typeof c.seq === "number" ? c.seq : undefined;
  if (status >= 200 && status < 300) {
    if (c.estado === "creado" || c.estado === "duplicado") return { event_id: eventId, resultado: c.estado, seq };
    if (c.estado === "rechazado") return { event_id: eventId, resultado: "rechazado", motivo: recortar(String(c.motivo ?? "rechazado")) };
    return { event_id: eventId, resultado: "reintentar", motivo: "respuesta_desconocida" };
  }
  // PostgREST da {"code","message"}; la función de borde de la 1.3 da {"estado":"rechazado","motivo"}.
  const texto = typeof c.message === "string" ? c.message : typeof c.motivo === "string" ? c.motivo : null;
  const detalle = texto ? `: ${recortar(texto)}` : "";
  // Pasajeros: sesión caducada, tiempo agotado, conflicto de concurrencia, límite de peticiones y 5xx.
  if (status === 401 || status === 408 || status === 409 || status === 425 || status === 429 || status >= 500) {
    return { event_id: eventId, resultado: "reintentar", motivo: `http_${status}${detalle}` };
  }
  if (c.code === "22023") return { event_id: eventId, resultado: "rechazado", motivo: `contenido_invalido${detalle}` };
  if (status === 403 || c.code === "42501") return { event_id: eventId, resultado: "rechazado", motivo: `sin_permiso${detalle}` };
  return { event_id: eventId, resultado: "rechazado", motivo: `http_${status}${detalle}` };
}

export interface OpcionesTransporteFetch {
  /** URL completa del punto de ingestión, p. ej. `${SUPABASE_URL}/rest/v1/rpc/ingerir_evento`. */
  url: string;
  /** Clave pública del proyecto (cabecera apikey). No es un secreto. */
  claveApi?: string;
  /** Token de sesión del usuario (JWT). Se pide en cada lote, para usar el renovado. */
  token?: () => Promise<string | null> | string | null;
  /**
   * Perfil de PostgREST (cabecera Content-Profile). El esquema ledger no está en los esquemas
   * expuestos de supabase/config.toml a 1-12-2026: la 1.3 decide si se expone o si una función de
   * borde hace de puerta. `null` no envía la cabecera.
   */
  perfil?: string | null;
  fetch?: typeof fetch;
  tiempoMaximoMs?: number;
  /**
   * Cuerpo de cada petición. Por defecto el de la RPC, {"p_contenido": texto}. La función de borde
   * de la 1.3 (supabase/functions/_shared/firma.ts, en construcción por otro agente a 1-12-2026)
   * pide {"dispositivo_id", "contenido", "firma"}: se conecta aquí en el paso 3, con la firma.
   */
  componerCuerpo?: (ev: EventoSaliente) => unknown | Promise<unknown>;
}

/**
 * Envía los eventos del lote uno a uno, en orden, porque ledger.ingerir_evento recibe un evento por
 * llamada. Se detiene en el primer resultado pasajero para no adelantar eventos posteriores (orden
 * FIFO del dispositivo): los que no se intentaron vuelven sin resultado, es decir, «reintentar».
 */
export function crearTransporteFetch(o: OpcionesTransporteFetch): TransporteEventos {
  const f = o.fetch ?? globalThis.fetch.bind(globalThis);
  const perfil = o.perfil === undefined ? "ledger" : o.perfil;
  return {
    async enviar(lote) {
      const token = typeof o.token === "function" ? await o.token() : null;
      const cabeceras: Record<string, string> = { "content-type": "application/json", accept: "application/json" };
      if (o.claveApi) cabeceras.apikey = o.claveApi;
      if (token) cabeceras.authorization = `Bearer ${token}`;
      if (perfil) cabeceras["content-profile"] = perfil;

      const resultados: ResultadoEvento[] = [];
      for (const ev of lote) {
        let r: Response;
        const control = new AbortController();
        const reloj = setTimeout(() => control.abort(), o.tiempoMaximoMs ?? 15_000);
        try {
          const cuerpo = o.componerCuerpo ? await o.componerCuerpo(ev) : { p_contenido: ev.contenido };
          r = await f(o.url, { method: "POST", headers: cabeceras, body: JSON.stringify(cuerpo), signal: control.signal });
        } catch (e) {
          clearTimeout(reloj);
          if (resultados.length === 0) throw new ErrorTransporte(`Sin conexión con el servidor: ${(e as Error).message}`);
          return resultados;
        }
        let cuerpo: unknown = null;
        try {
          cuerpo = await r.json();
        } catch {
          cuerpo = null;
        } finally {
          clearTimeout(reloj);
        }
        const res = interpretarRespuesta(ev.event_id, r.status, cuerpo);
        resultados.push(res);
        if (res.resultado === "reintentar") break;
      }
      return resultados;
    },
  };
}

/** Transporte para cuando no hay servidor configurado: todo queda pendiente en el teléfono. */
export const transporteSinDestino: TransporteEventos = {
  async enviar() {
    throw new ErrorTransporte("No hay servidor de ingestión configurado");
  },
};
