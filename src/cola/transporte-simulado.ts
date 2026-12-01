// Servidor y transporte simulados para las pruebas de la cola. Imitan lo que importa de
// ledger.ingerir (supabase/migrations/20261127000100_libro_inmutable.sql): idempotencia por
// event_id (mismo contenido, «duplicado»; contenido distinto, «rechazado» con motivo
// evento_repetido_distinto) y el contrato cerrado del contenido. Además reproducen, a voluntad o al
// azar con semilla, los fallos de una red móvil: caída antes de enviar, caída a mitad del lote,
// respuesta perdida tras procesar, errores 5xx antes y después de procesar, conflictos 409,
// respuestas desordenadas y un cierre de la app con el envío en vuelo (la promesa no vuelve nunca).
//
// No se usa en la app. Solo en src/**/*.test.ts.
import { CLAVES_PERMITIDAS } from "./contenido.ts";
import { sha256Hex } from "./identificadores.ts";
import { ErrorTransporte, type EventoSaliente, type ResultadoEvento, type TransporteEventos } from "./transporte.ts";

/** Generador congruencial lineal con semilla: mismas pruebas, mismos fallos. */
export function crearAzar(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Guardado {
  contenido: string;
  seq: number;
}

export class ServidorSimulado {
  readonly eventos = new Map<string, Guardado>();
  /** event_id de cada evento guardado por primera vez, en orden de llegada. */
  readonly llegadas: string[] = [];
  recibidos = 0;
  duplicados = 0;
  rechazados = 0;
  rechazar?: (contenido: Record<string, unknown>) => string | undefined;

  procesar(ev: EventoSaliente): ResultadoEvento {
    this.recibidos++;
    let j: Record<string, unknown>;
    try {
      j = JSON.parse(ev.contenido) as Record<string, unknown>;
    } catch {
      this.rechazados++;
      return { event_id: ev.event_id, resultado: "rechazado", motivo: "contenido_invalido: no es JSON" };
    }
    if (j.event_id !== ev.event_id || Object.keys(j).some((k) => !(CLAVES_PERMITIDAS as readonly string[]).includes(k))) {
      this.rechazados++;
      return { event_id: ev.event_id, resultado: "rechazado", motivo: "contenido_invalido" };
    }
    const previo = this.eventos.get(ev.event_id);
    if (previo) {
      if (previo.contenido === ev.contenido) {
        this.duplicados++;
        return { event_id: ev.event_id, resultado: "duplicado", seq: previo.seq };
      }
      this.rechazados++;
      return { event_id: ev.event_id, resultado: "rechazado", motivo: "evento_repetido_distinto" };
    }
    const motivo = this.rechazar?.(j);
    if (motivo) {
      this.rechazados++;
      return { event_id: ev.event_id, resultado: "rechazado", motivo };
    }
    const seq = this.eventos.size + 1;
    this.eventos.set(ev.event_id, { contenido: ev.contenido, seq });
    this.llegadas.push(ev.event_id);
    return { event_id: ev.event_id, resultado: "creado", seq };
  }

  /**
   * Comprueba la cadena de cada dispositivo como el verificador: device_seq consecutivos desde 1
   * y device_prev_hash igual al SHA-256 del texto del anterior. Devuelve los problemas encontrados.
   */
  async problemasDeCadena(): Promise<string[]> {
    const porDispositivo = new Map<string, Map<number, string>>();
    for (const { contenido } of this.eventos.values()) {
      const j = JSON.parse(contenido) as { device_id: string; device_seq: number };
      let m = porDispositivo.get(j.device_id);
      if (!m) porDispositivo.set(j.device_id, (m = new Map()));
      if (m.has(j.device_seq)) return [`bifurcación en ${j.device_id}/${j.device_seq}`];
      m.set(j.device_seq, contenido);
    }
    const problemas: string[] = [];
    for (const [dispositivo, m] of porDispositivo) {
      for (let s = 1; s <= m.size; s++) {
        const c = m.get(s);
        if (c === undefined) {
          problemas.push(`${dispositivo}: falta device_seq ${s}`);
          continue;
        }
        const prev = (JSON.parse(c) as { device_prev_hash: string }).device_prev_hash;
        const esperado = s === 1 ? "0".repeat(64) : await sha256Hex(m.get(s - 1) ?? "");
        if (prev !== esperado) problemas.push(`${dispositivo}: cadena rota en ${s}`);
      }
    }
    return problemas;
  }
}

export type Fallo =
  | "ninguno"
  | "red_caida" // no llega nada al servidor
  | "caida_a_mitad" // el servidor procesa una parte y la conexión se corta
  | "respuesta_perdida" // el servidor procesa todo y la respuesta no llega
  | "error_5xx" // un evento devuelve 5xx sin procesarse
  | "error_5xx_tras_procesar" // un evento se procesa y aun así devuelve 5xx (pasarela)
  | "conflicto_409" // un evento devuelve 409 sin procesarse
  | "colgar"; // el servidor procesa una parte y la app se cierra: la promesa no vuelve nunca

export interface ProbabilidadesFallo {
  red_caida?: number;
  caida_a_mitad?: number;
  respuesta_perdida?: number;
  error_5xx?: number;
  error_5xx_tras_procesar?: number;
  conflicto_409?: number;
  /** Probabilidad de devolver los resultados del lote desordenados. */
  desordenar?: number;
}

export class TransporteSimulado implements TransporteEventos {
  readonly servidor: ServidorSimulado;
  readonly azar: () => number;
  probabilidades: ProbabilidadesFallo = {};
  /** Fallos forzados para los próximos lotes, en orden. Tienen prioridad sobre las probabilidades. */
  readonly guion: Fallo[] = [];
  /** Lotes recibidos, para comprobar el orden de envío. */
  readonly lotes: string[][] = [];
  lotesColgados = 0;

  constructor(servidor: ServidorSimulado, semilla = 1) {
    this.servidor = servidor;
    this.azar = crearAzar(semilla);
  }

  #elegir(): Fallo {
    const forzado = this.guion.shift();
    if (forzado) return forzado;
    const p = this.probabilidades;
    for (const f of ["red_caida", "caida_a_mitad", "respuesta_perdida", "error_5xx", "error_5xx_tras_procesar", "conflicto_409"] as const) {
      if (this.azar() < (p[f] ?? 0)) return f;
    }
    return "ninguno";
  }

  async enviar(lote: readonly EventoSaliente[]): Promise<ResultadoEvento[]> {
    this.lotes.push(lote.map((e) => e.event_id));
    const fallo = this.#elegir();
    if (fallo === "red_caida") throw new ErrorTransporte("Sin conexión (simulada)");
    const corte = lote.length > 1 ? 1 + Math.floor(this.azar() * (lote.length - 1)) : 1;
    if (fallo === "caida_a_mitad") {
      for (const ev of lote.slice(0, corte)) this.servidor.procesar(ev);
      throw new ErrorTransporte("Conexión cortada a mitad del lote (simulada)");
    }
    if (fallo === "colgar") {
      for (const ev of lote.slice(0, corte)) this.servidor.procesar(ev);
      this.lotesColgados++;
      return new Promise<ResultadoEvento[]>(() => {});
    }
    const malo = Math.floor(this.azar() * lote.length);
    const resultados: ResultadoEvento[] = lote.map((ev, i) => {
      if (i === malo && fallo === "error_5xx") return { event_id: ev.event_id, resultado: "reintentar", motivo: "http_503" };
      if (i === malo && fallo === "conflicto_409") return { event_id: ev.event_id, resultado: "reintentar", motivo: "http_409" };
      const r = this.servidor.procesar(ev);
      if (i === malo && fallo === "error_5xx_tras_procesar") return { event_id: ev.event_id, resultado: "reintentar", motivo: "http_502" };
      return r;
    });
    if (fallo === "respuesta_perdida") throw new ErrorTransporte("Respuesta perdida tras procesar (simulada)");
    if (this.azar() < (this.probabilidades.desordenar ?? 0)) {
      for (let i = resultados.length - 1; i > 0; i--) {
        const j = Math.floor(this.azar() * (i + 1));
        [resultados[i], resultados[j]] = [resultados[j]!, resultados[i]!];
      }
    }
    return resultados;
  }
}
