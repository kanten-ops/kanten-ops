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

/** Cuatro bytes de una dirección IPv4 en notación decimal con puntos, o null si no lo es. */
function bytesIpv4(s: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (!m) return null;
  const b = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  return b.every((n) => n <= 255) ? b : null;
}

/** Dieciséis bytes de una dirección IPv6 (con «::», con IPv4 al final o en cualquier combinación), o null si no se puede interpretar. */
function bytesIpv6(s: string): number[] | null {
  let t = s.toLowerCase().replace(/^\[|\]$/g, "");
  if (t.includes("%") || !t.includes(":") || /[^0-9a-f:.]/.test(t)) return null;
  // Una IPv4 al final ocupa los dos últimos grupos.
  const v4 = /(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(t);
  if (v4) {
    const b = bytesIpv4(v4[1]!);
    if (!b) return null;
    t = t.slice(0, t.length - v4[1]!.length) + ((b[0]! << 8) | b[1]!).toString(16) + ":" + ((b[2]! << 8) | b[3]!).toString(16);
  }
  if (t.includes(".")) return null;
  const mitades = t.split("::");
  if (mitades.length > 2) return null;
  const grupos = (x: string): string[] | null => (x === "" ? [] : x.split(":"));
  const a = grupos(mitades[0]!);
  const z = mitades.length === 2 ? grupos(mitades[1]!) : [];
  if (!a || !z) return null;
  let todos: string[];
  if (mitades.length === 2) {
    const faltan = 8 - a.length - z.length;
    if (faltan < 1) return null;
    todos = [...a, ...Array<string>(faltan).fill("0"), ...z];
  } else {
    todos = a;
  }
  if (todos.length !== 8 || todos.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return todos.flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255]);
}

/** Rangos IPv4 que no son de Internet pública: [primer byte, segundo byte (opcional), bits del prefijo]. */
const IPV4_RESERVADAS: [number[], number][] = [
  [[0], 8], [[10], 8], [[100, 64], 10], [[127], 8], [[169, 254], 16], [[172, 16], 12], [[192, 0, 0], 24], [[192, 0, 2], 24], [[192, 168], 16],
  [[198, 18], 15], [[198, 51, 100], 24], [[203, 0, 113], 24], [[224], 4], [[240], 4],
];

/** Rangos IPv6 que no son de Internet pública: bytes del prefijo y bits. */
const IPV6_RESERVADAS: [number[], number][] = [
  [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff], 96], // ::ffff:0:0/96, IPv4 mapeada en cualquier forma
  [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 96], // ::/96: sin especificar, bucle local (::1) e IPv4 compatible
  [[0, 0x64, 0xff, 0x9b, 0, 0, 0, 0, 0, 0, 0, 0], 96], // 64:ff9b::/96, NAT64
  [[0, 0x64, 0xff, 0x9b, 0, 1], 48], // 64:ff9b:1::/48, NAT64 local
  [[0x20, 0x02], 16], // 2002::/16, 6to4
  [[0x01, 0x00, 0, 0, 0, 0, 0, 0], 64], // 100::/64, descarte
  [[0xfc], 7], // fc00::/7, direcciones locales únicas
  [[0xfe, 0x80], 10], // fe80::/10, enlace local
  [[0xfe, 0xc0], 10], // fec0::/10, local de sitio (obsoleta)
  [[0xff], 8], // ff00::/8, multicast
  [[0x20, 0x01, 0x0d, 0xb8], 32], // 2001:db8::/32, documentación
  [[0x20, 0x01, 0, 0], 32], // 2001::/32, Teredo
  [[0x20, 0x01, 0x00, 0x10], 28], // 2001:10::/28, ORCHID
  [[0x3f, 0xff], 20], // 3fff::/20, documentación
  [[0x5f, 0x00], 16], // 5f00::/16, SRv6
];

/** Compara los primeros `bits` bits de dos listas de bytes. */
function mismoPrefijo(b: number[], pref: number[], bits: number): boolean {
  for (let i = 0; i < bits; i++) {
    const byte = i >> 3;
    const mascara = 0x80 >> (i & 7);
    if (((b[byte] ?? 0) & mascara) !== ((pref[byte] ?? 0) & mascara)) return false;
  }
  return true;
}

/**
 * IPv4 o IPv6 literal en un rango que no es de Internet pública. La dirección se interpreta en bytes, no por su texto: «::ffff:7f00:1»,
 * «0:0:0:0:0:ffff:127.0.0.1» y «::FFFF:127.0.0.1» son la misma dirección. Lo que no se puede interpretar se trata como no público.
 */
export function esIpNoPublica(ip: string): boolean {
  const t = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const v4 = bytesIpv4(t);
  if (v4) return IPV4_RESERVADAS.some(([p, bits]) => mismoPrefijo(v4, p, bits));
  const v6 = bytesIpv6(t);
  if (!v6) return true;
  return IPV6_RESERVADAS.some(([p, bits]) => mismoPrefijo(v6, p, bits));
}

export function comprobarUrl(url: string): { ok: true; host: string } | { ok: false; motivo: string } {
  let u: URL;
  try { u = new URL(url); } catch { return { ok: false, motivo: "url_mal_formada" }; }
  if (u.protocol !== "https:") return { ok: false, motivo: "solo_https" };
  if (u.username || u.password) return { ok: false, motivo: "url_con_credenciales" };
  // Solo el puerto 443: new URL() lo deja vacío cuando es el de https, tanto si se escribió como si no. Cualquier otro (22, 6379, 8443...) se rechaza.
  if (u.port !== "") return { ok: false, motivo: "puerto_no_permitido" };
  // El punto final es el mismo nombre: «localhost.» y «metadata.google.internal.» no escapan de las comprobaciones de abajo.
  const h = u.hostname.toLowerCase().replace(/\.+$/, "");
  if (h === "" || h === "localhost" || /\.(local|localhost|internal|lan|home|corp)$/.test(h) || !h.includes(".") && !h.includes(":")) return { ok: false, motivo: "direccion_no_publica" };
  if (/^(metadata|instance-data)(\.|$)|(^|\.)metadata\.google\.internal$/.test(h)) return { ok: false, motivo: "direccion_no_publica" };
  // Ninguna dirección numérica, ni siquiera pública (la base de datos tampoco las admite): URL() ya normaliza «127.1» y «0x7f.1» a una IPv4 de cuatro cifras.
  if (/^\[/.test(u.host) || /^[0-9.]+$/.test(h) || /^0x/i.test(h) || bytesIpv4(h) || h.includes(":")) return { ok: false, motivo: "direccion_no_publica" };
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
  // Sin secreto no se firma: una entrega cuyo secreto no se pudo descifrar no sale (y no sale sin firma).
  if (e.secretos.length === 0) return { status: 0, error: "secreto_ilegible" };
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
  // Contra el rebinding de DNS: justo antes de conectar se resuelve otra vez y el conjunto de direcciones debe ser el mismo. Reduce la ventana a lo
  // que tarda fetch en resolver por su cuenta, pero no la cierra (riesgo residual documentado en docs/integraciones/ENVIO_DE_WEBHOOKS.md): conectar
  // a la IP ya validada con Deno.connect y Deno.startTls exige una prueba bajo Deno que no se ha hecho.
  try {
    const otra = await dep.resolver(c.host);
    if (otra.length === 0 || otra.some(esIpNoPublica)) return { status: 0, error: "direccion_no_publica" };
    if (!mismoConjunto(ips, otra)) return { status: 0, error: "direccion_cambiante" };
  } catch { return { status: 0, error: "no_se_pudo_resolver" }; }
  try {
    const status = await dep.post(e.url, cabeceras, cuerpo, ESPERA_ENVIO_MS);
    return { status, error: status >= 200 && status < 300 ? null : status >= 300 && status < 400 ? "redireccion_no_seguida" : `http_${status}` };
  } catch (x) {
    return { status: 0, error: (x as Error).name === "AbortError" || (x as Error).name === "TimeoutError" ? "tiempo_agotado" : "error_de_red" };
  }
}

function mismoConjunto(a: string[], b: string[]): boolean {
  const A = [...new Set(a.map((x) => x.toLowerCase()))].sort();
  const B = [...new Set(b.map((x) => x.toLowerCase()))].sort();
  return A.length === B.length && A.every((x, i) => x === B[i]);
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
