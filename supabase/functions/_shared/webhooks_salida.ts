// Webhooks salientes de OpskrOn: firma, verificación, comprobación de la dirección y reparto de una tanda de entregas.
// La lógica pura vive aquí y se prueba con node --test (webhooks_salida.test.ts); la función de borde «webhooks-entrega» solo conecta con
// Postgres y con la red. Contrato para quien recibe (documentado en docs/integraciones/openapi.yaml):
//   POST a la dirección del webhook, cuerpo JSON {id, evento, creado_en, datos}, cabeceras
//     X-OpskrOn-Evento: el evento                       X-OpskrOn-Entrega: el id de la entrega (idempotencia: puede llegar más de una vez)
//     X-OpskrOn-Firma: t=<segundos Unix>,v1=<hex>[,v1=<hex>]   con v1 = HMAC-SHA256(secreto, t + "." + cuerpo) en hexadecimal.
//   Con un secreto recién rotado llegan dos v1 durante el solape; basta con que uno coincida. Se recomienda rechazar firmas de más de 5 minutos.
//   Responder 2xx da la entrega por recibida; cualquier otra cosa o un tiempo de espera de 10 s la reintenta (1 min, 5 min, 30 min, 2 h, 6 h, 24 h x3).
//   No se siguen redirecciones.

export interface EntregaPendiente {
  id: string;
  url: string;
  evento: string;
  payload: Record<string, unknown>;
  creada_en: string;
  intentos: number;
  secretos: string[];
}

const enc = new TextEncoder();

function aHex(b: ArrayBuffer): string {
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function hmacHex(secreto: string, mensaje: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return aHex(await crypto.subtle.sign("HMAC", k, enc.encode(mensaje)));
}

/** Cabecera X-OpskrOn-Firma: una firma por cada secreto vigente (el nuevo primero). */
export async function cabeceraFirma(secretos: string[], t: number, cuerpo: string): Promise<string> {
  const firmas = await Promise.all(secretos.map((s) => hmacHex(s, `${t}.${cuerpo}`)));
  return [`t=${t}`, ...firmas.map((f) => `v1=${f}`)].join(",");
}

function igualesEnTiempoConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Lo que haría quien recibe: comprueba la firma con su secreto y que la marca de tiempo no sea antigua ni futura. */
export async function verificarFirma(cabecera: string, cuerpo: string, secreto: string, ahoraS: number, toleranciaS = 300): Promise<{ ok: boolean; motivo?: string }> {
  const partes = cabecera.split(",").map((p) => p.trim());
  const t = Number(partes.find((p) => p.startsWith("t="))?.slice(2));
  const firmas = partes.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!Number.isInteger(t) || firmas.length === 0) return { ok: false, motivo: "cabecera_mal_formada" };
  if (Math.abs(ahoraS - t) > toleranciaS) return { ok: false, motivo: "marca_de_tiempo_fuera_de_tolerancia" };
  const esperada = await hmacHex(secreto, `${t}.${cuerpo}`);
  return firmas.some((f) => igualesEnTiempoConstante(f, esperada)) ? { ok: true } : { ok: false, motivo: "firma_no_coincide" };
}

export function cuerpoEntrega(e: Pick<EntregaPendiente, "id" | "evento" | "creada_en" | "payload">): string {
  return JSON.stringify({ id: e.id, evento: e.evento, creado_en: e.creada_en, datos: e.payload });
}

// ---------------------------------------------------------------------------------------------
// Direcciones: solo https público. Complementa la comprobación de la base de datos.
// ---------------------------------------------------------------------------------------------

/** IPv4 o IPv6 literal en un rango que no es de Internet pública. */
export function esIpNoPublica(ip: string): boolean {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if ([a, b, Number(v4[3]), Number(v4[4])].some((n) => n > 255)) return true;
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const t = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (!t.includes(":")) return false;
  const mapeada = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(t);
  if (mapeada) return esIpNoPublica(mapeada[1]!);
  return t === "::" || t === "::1" || t.startsWith("fe80:") || /^f[cd]/.test(t) || t.startsWith("ff") || t.startsWith("2001:db8");
}

export function comprobarUrl(url: string): { ok: true; host: string } | { ok: false; motivo: string } {
  let u: URL;
  try { u = new URL(url); } catch { return { ok: false, motivo: "url_mal_formada" }; }
  if (u.protocol !== "https:") return { ok: false, motivo: "solo_https" };
  if (u.username || u.password) return { ok: false, motivo: "url_con_credenciales" };
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || /\.(local|localhost|internal|lan|home|corp)$/.test(h) || !h.includes(".") && !h.includes(":")) return { ok: false, motivo: "direccion_no_publica" };
  if (/^(metadata|instance-data)(\.|$)|(^|\.)metadata\.google\.internal$/.test(h)) return { ok: false, motivo: "direccion_no_publica" };
  if (esIpNoPublica(h) || /^\[/.test(u.host) || /^\d+$/.test(h) || /^0x/i.test(h)) return { ok: false, motivo: "direccion_no_publica" };
  return { ok: true, host: h };
}

// ---------------------------------------------------------------------------------------------
// Envío de una entrega y de una tanda
// ---------------------------------------------------------------------------------------------

export interface DependenciasEnvio {
  tomar(max: number): Promise<EntregaPendiente[]>;
  registrar(id: string, status: number, error: string | null): Promise<string>;
  /** Direcciones IP del nombre de host (A y AAAA). */
  resolver(host: string): Promise<string[]>;
  /** fetch con redirect: "manual" y su propio límite de tiempo; devuelve el estado HTTP. */
  post(url: string, cabeceras: Record<string, string>, cuerpo: string, esperaMs: number): Promise<number>;
  ahoraS(): number;
}

export const ESPERA_ENVIO_MS = 10_000;

export async function enviarEntrega(dep: DependenciasEnvio, e: EntregaPendiente): Promise<{ status: number; error: string | null }> {
  const c = comprobarUrl(e.url);
  if (!c.ok) return { status: 0, error: c.motivo };
  let ips: string[];
  try { ips = await dep.resolver(c.host); } catch { return { status: 0, error: "no_se_pudo_resolver" }; }
  if (ips.length === 0) return { status: 0, error: "no_se_pudo_resolver" };
  if (ips.some(esIpNoPublica)) return { status: 0, error: "direccion_no_publica" };
  const cuerpo = cuerpoEntrega(e);
  const t = dep.ahoraS();
  const cabeceras = {
    "content-type": "application/json", "user-agent": "OpskrOn-Webhooks/1", "x-opskron-evento": e.evento, "x-opskron-entrega": e.id,
    "x-opskron-firma": await cabeceraFirma(e.secretos, t, cuerpo),
  };
  try {
    const status = await dep.post(e.url, cabeceras, cuerpo, ESPERA_ENVIO_MS);
    return { status, error: status >= 200 && status < 300 ? null : status >= 300 && status < 400 ? "redireccion_no_seguida" : `http_${status}` };
  } catch (x) {
    return { status: 0, error: (x as Error).name === "AbortError" || (x as Error).name === "TimeoutError" ? "tiempo_agotado" : "error_de_red" };
  }
}

/** Toma una tanda, envía cada entrega (de cinco en cinco) y anota el resultado. */
export async function procesarTanda(dep: DependenciasEnvio, max = 25): Promise<{ tomadas: number; entregadas: number; fallidas: number }> {
  const lote = await dep.tomar(max);
  let entregadas = 0;
  let fallidas = 0;
  for (let i = 0; i < lote.length; i += 5) {
    await Promise.all(lote.slice(i, i + 5).map(async (e) => {
      const r = await enviarEntrega(dep, e);
      const estado = await dep.registrar(e.id, r.status, r.error);
      if (estado === "entregada") entregadas++; else fallidas++;
    }));
  }
  return { tomadas: lote.length, entregadas, fallidas };
}
