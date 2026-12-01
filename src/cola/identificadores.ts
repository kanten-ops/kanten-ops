// Identificadores y utilidades de bytes sin dependencias de plataforma (solo WebCrypto, que existe
// en los navegadores, en los WebView del contenedor y en Node 22).

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

function formatearUuid(b: Uint8Array): string {
  const h = hex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * UUID versión 7 (RFC 9562): 48 bits de milisegundos Unix, versión, 74 bits aleatorios y variante.
 * Se ordena aproximadamente por creación y no depende de `crypto.randomUUID`, que algunos WebView
 * solo ofrecen en contexto seguro. En minúsculas, que es lo que exige `ledger.es_uuid`.
 */
export function uuidV7(ahoraMs: number = Date.now()): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  let t = Math.max(0, Math.floor(ahoraMs));
  for (let i = 5; i >= 0; i--) {
    b[i] = t % 256;
    t = Math.floor(t / 256);
  }
  b[6] = 0x70 | ((b[6] ?? 0) & 0x0f);
  b[8] = 0x80 | ((b[8] ?? 0) & 0x3f);
  return formatearUuid(b);
}

/** UUID versión 4 aleatorio, en minúsculas. */
export function uuidV4(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = 0x40 | ((b[6] ?? 0) & 0x0f);
  b[8] = 0x80 | ((b[8] ?? 0) & 0x3f);
  return formatearUuid(b);
}

export const UUID_MINUSCULAS = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function bytesDeUuid(u: string): Uint8Array {
  const h = u.replace(/-/g, "");
  const b = new Uint8Array(16);
  for (let i = 0; i < 16; i++) b[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return b;
}

export const utf8 = (s: string) => new TextEncoder().encode(s);
export const desdeUtf8 = (b: Uint8Array) => new TextDecoder("utf-8", { fatal: true }).decode(b);

export async function sha256Hex(texto: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", utf8(texto))));
}

export function aBase64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

export function desdeBase64(s: string): Uint8Array {
  const bin = atob(s);
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}
