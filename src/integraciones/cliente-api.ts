// Cliente mínimo de la API de lectura de OpskrOn para conectores (Node 22 o posterior, sin dependencias). Sigue la paginación por cursor y
// respeta el límite de ritmo: ante un 429 espera lo que diga Retry-After y reintenta un número acotado de veces. La clave nunca se escribe en
// mensajes de error ni en registros.
export type Parametros = Record<string, string | number | boolean | null | undefined>;

export class ErrorApi extends Error {
  estado: number;
  codigo: string;
  constructor(estado: number, codigo: string, mensaje: string) {
    super(`${estado} ${codigo}: ${mensaje}`);
    this.name = "ErrorApi";
    this.estado = estado;
    this.codigo = codigo;
  }
}

export interface OpcionesCliente {
  url: string;
  clave: string;
  fetch?: typeof fetch;
  /** Espera entre reintentos por 429; en pruebas se sustituye por una función inmediata. */
  dormir?: (ms: number) => Promise<void>;
  reintentos429?: number;
  esperaMaxMs?: number;
}

export class ClienteApi {
  private readonly o: Required<OpcionesCliente>;
  constructor(o: OpcionesCliente) {
    if (!/^https:\/\//.test(o.url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(o.url)) throw new Error("La dirección de la API debe ser https (http solo para localhost).");
    if (!/^opk_[0-9a-f]{8}_[0-9a-f]{64}$/.test(o.clave)) throw new Error("La clave de API no tiene la forma opk_<8 hex>_<64 hex>.");
    this.o = { fetch: globalThis.fetch, dormir: (ms) => new Promise((r) => setTimeout(r, ms)), reintentos429: 3, esperaMaxMs: 65_000, ...o, url: o.url.replace(/\/+$/, "") };
  }

  async get<T = unknown>(ruta: string, params: Parametros = {}): Promise<{ cuerpo: T; ritmo: { limite: number; restante: number; reinicio_s: number } | null }> {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
    const url = `${this.o.url}${ruta}${q.size ? `?${q}` : ""}`;
    for (let intento = 0; ; intento++) {
      const r = await this.o.fetch(url, { headers: { authorization: `Bearer ${this.o.clave}`, accept: "application/json" }, redirect: "manual" });
      const texto = await r.text();
      let cuerpo: unknown = null;
      try { cuerpo = texto ? JSON.parse(texto) : null; } catch { /* respuesta que no es JSON */ }
      if (r.status === 429 && intento < this.o.reintentos429) {
        const s = Number(r.headers.get("retry-after"));
        await this.o.dormir(Math.min(this.o.esperaMaxMs, (Number.isFinite(s) && s > 0 ? s : 5) * 1000));
        continue;
      }
      if (!r.ok) {
        const e = (cuerpo as { error?: { codigo?: string; mensaje?: string } } | null)?.error;
        throw new ErrorApi(r.status, e?.codigo ?? "error_desconocido", e?.mensaje ?? `Respuesta ${r.status} sin detalle.`);
      }
      const lim = Number(r.headers.get("x-ratelimit-limit"));
      return { cuerpo: cuerpo as T, ritmo: Number.isFinite(lim) && r.headers.has("x-ratelimit-limit")
        ? { limite: lim, restante: Number(r.headers.get("x-ratelimit-remaining")), reinicio_s: Number(r.headers.get("x-ratelimit-reset")) } : null };
    }
  }

  /** Todas las páginas de una lista, en orden. Corta si el servidor devuelve el mismo cursor dos veces (evita un bucle infinito). */
  async todas<T = unknown>(ruta: string, params: Parametros = {}, maxPaginas = 1000): Promise<T[]> {
    const out: T[] = [];
    let cursor: string | null = null;
    const vistos = new Set<string>();
    for (let i = 0; i < maxPaginas; i++) {
      const r: { cuerpo: { datos: T[]; siguiente: string | null } } = await this.get<{ datos: T[]; siguiente: string | null }>(ruta, { ...params, cursor });
      out.push(...r.cuerpo.datos);
      const sig = r.cuerpo.siguiente;
      if (!sig) return out;
      if (vistos.has(sig)) throw new Error("La API repitió un cursor: se corta para no entrar en un bucle.");
      vistos.add(sig);
      cursor = sig;
    }
    throw new Error(`Más de ${maxPaginas} páginas: se corta.`);
  }
}
