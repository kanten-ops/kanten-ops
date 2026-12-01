// Verificador SDM/SUN de NTAG 424 DNA (AN12196), CMAC (RFC 4493) y diversificación AES-128
// (AN10922) sobre WebCrypto, sin dependencias. Es la segunda implementación de Kanten, junto a la
// de PL/pgSQL (supabase/migrations/20261201000100_dispositivos.sql), y se prueba con los mismos
// vectores (supabase/tests/vectors/sdm_v1.json). La autoritativa es la de la base, porque decide el
// contador en la misma transacción que escribe el libro; esta sirve a la herramienta de provisión
// y al simulador de placas, y como contraste.
//
// WebCrypto no ofrece AES-ECB ni CBC sin relleno. Un bloque ECB se obtiene cifrando con AES-CBC y
// vector inicial cero y quedándose con el primer bloque; para descifrar un bloque se añade el
// bloque de relleno PKCS#7 que AES-CBC espera, calculado con el propio cifrado.

const BLOQUE = 16;

function ab(u: Uint8Array): ArrayBuffer {
  return u.slice().buffer as ArrayBuffer;
}

export function hex(u: Uint8Array): string {
  return Array.from(u, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function deHex(s: string): Uint8Array {
  if (!/^([0-9a-fA-F]{2})*$/.test(s)) throw new Error('hexadecimal no válido');
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(2 * i, 2 * i + 2), 16);
  return out;
}

function concat(...partes: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of partes) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function xor(a: Uint8Array, b: Uint8Array): Uint8Array {
  if (a.length !== b.length) throw new Error('XOR de longitudes distintas');
  return a.map((x, i) => x ^ (b[i] as number));
}

async function claveAes(k: Uint8Array): Promise<CryptoKey> {
  if (k.length !== 16) throw new Error('AES-128 necesita una clave de 16 bytes');
  return crypto.subtle.importKey('raw', ab(k), { name: 'AES-CBC' }, false, ['encrypt', 'decrypt']);
}

export async function aesEcb(k: Uint8Array, b: Uint8Array): Promise<Uint8Array> {
  if (b.length !== BLOQUE) throw new Error('bloque de 16 bytes');
  const c = await crypto.subtle.encrypt({ name: 'AES-CBC', iv: new ArrayBuffer(16) }, await claveAes(k), ab(b));
  return new Uint8Array(c).slice(0, BLOQUE);
}

export async function aesEcbDescifrar(k: Uint8Array, c: Uint8Array): Promise<Uint8Array> {
  if (c.length !== BLOQUE) throw new Error('bloque de 16 bytes');
  // Segundo bloque tal que al descifrarlo y aplicarle XOR con c dé un relleno PKCS#7 completo.
  const relleno = await aesEcb(k, xor(new Uint8Array(BLOQUE).fill(BLOQUE), c));
  const p = await crypto.subtle.decrypt({ name: 'AES-CBC', iv: new ArrayBuffer(16) }, await claveAes(k), ab(concat(c, relleno)));
  return new Uint8Array(p);
}

function dbl(b: Uint8Array): Uint8Array {
  const r = new Uint8Array(BLOQUE);
  for (let i = 0; i < BLOQUE; i++) r[i] = (((b[i] as number) << 1) & 0xff) | (i < 15 ? (b[i + 1] as number) >> 7 : 0);
  if ((b[0] as number) & 0x80) r[15] = (r[15] as number) ^ 0x87;
  return r;
}

export async function cmac(k: Uint8Array, m: Uint8Array): Promise<Uint8Array> {
  const k1 = dbl(await aesEcb(k, new Uint8Array(BLOQUE)));
  const k2 = dbl(k1);
  let n = Math.ceil(m.length / BLOQUE);
  let completo: boolean;
  if (n === 0) {
    n = 1;
    completo = false;
  } else {
    completo = m.length % BLOQUE === 0;
  }
  let ultimo: Uint8Array;
  if (completo) {
    ultimo = xor(m.slice((n - 1) * BLOQUE, n * BLOQUE), k1);
  } else {
    const resto = m.slice((n - 1) * BLOQUE);
    const pad = new Uint8Array(BLOQUE);
    pad.set(resto);
    pad[resto.length] = 0x80;
    ultimo = xor(pad, k2);
  }
  let x: Uint8Array = new Uint8Array(BLOQUE);
  for (let i = 0; i < n - 1; i++) x = await aesEcb(k, xor(x, m.slice(i * BLOQUE, (i + 1) * BLOQUE)));
  return aesEcb(k, xor(x, ultimo));
}

// AN10922, AES-128: D = 01 || M rellenado a 32 bytes, K2 si hubo relleno y K1 si no, CBC-MAC.
export async function an10922(k: Uint8Array, m: Uint8Array): Promise<Uint8Array> {
  if (m.length > 31) throw new Error('AN10922: M admite como máximo 31 bytes');
  const k1 = dbl(await aesEcb(k, new Uint8Array(BLOQUE)));
  let d = concat(new Uint8Array([1]), m);
  let sub = k1;
  if (d.length < 32) {
    const p = new Uint8Array(32);
    p.set(d);
    p[d.length] = 0x80;
    d = p;
    sub = dbl(k1);
  }
  const x = await aesEcb(k, d.slice(0, 16));
  return aesEcb(k, xor(x, xor(d.slice(16, 32), sub)));
}

export async function sdmMac(kFile: Uint8Array, uid: Uint8Array, ctrLe: Uint8Array, entrada: Uint8Array = new Uint8Array(0)): Promise<Uint8Array> {
  if (uid.length !== 7 || ctrLe.length !== 3) throw new Error('SDM: UID de 7 bytes y contador de 3');
  const ses = await cmac(kFile, concat(new Uint8Array([0x3c, 0xc3, 0x00, 0x01, 0x00, 0x80]), uid, ctrLe));
  const t = await cmac(ses, entrada);
  return Uint8Array.from({ length: 8 }, (_, i) => t[2 * i + 1] as number);
}

export interface PiccData {
  etiqueta: number;
  uid: Uint8Array;
  ctrLe: Uint8Array;
  contador: number;
}

export async function descifrarPicc(kMeta: Uint8Array, picc: Uint8Array): Promise<PiccData> {
  const p = await aesEcbDescifrar(kMeta, picc);
  const ctrLe = p.slice(8, 11);
  return { etiqueta: p[0] as number, uid: p.slice(1, 8), ctrLe, contador: (ctrLe[0] as number) | ((ctrLe[1] as number) << 8) | ((ctrLe[2] as number) << 16) };
}

// Derivación de Kanten (kanten-sdm-v1), idéntica a dispositivos.k_meta y dispositivos.k_placa.
const M_META = new TextEncoder().encode('KANTEN-SDM-META1');
const SUFIJO = new TextEncoder().encode('KANTEN-SDM');

export function kMeta(maestra: Uint8Array): Promise<Uint8Array> {
  return an10922(maestra, M_META);
}

export async function kPlaca(maestra: Uint8Array, uid: Uint8Array, epoca: number, n: number): Promise<Uint8Array> {
  if (!(n >= 0 && n <= 4) || uid.length !== 7 || !(epoca >= 1 && epoca <= 0x7fffffff)) {
    throw new Error('Derivación: ranura 0 a 4, UID de 7 bytes y época positiva');
  }
  if (n === 1) return kMeta(maestra);
  const e = new Uint8Array(4);
  new DataView(e.buffer).setUint32(0, epoca);
  return an10922(maestra, concat(uid, e, new Uint8Array([n]), SUFIJO));
}

// Comparación de longitud fija sin salida anticipada.
export function iguales(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= (a[i] as number) ^ (b[i] as number);
  return d === 0;
}

export type ResultadoSdm =
  | { valido: true; uid: Uint8Array; contador: number }
  | { valido: false; motivo: 'formato' | 'etiqueta' | 'mac_invalido' };

// Verifica un mensaje "picc:mac" (32 y 16 hexadecimales) con las claves de metadatos y de fichero.
// La clave de fichero depende del UID, de modo que se pide a quien llama una vez descifrado.
export async function verificarMensaje(
  sdm: string,
  kMetaPlaca: Uint8Array,
  kFilePara: (uid: Uint8Array) => Promise<Uint8Array>,
): Promise<ResultadoSdm> {
  const m = /^([0-9a-f]{32}):([0-9a-f]{16})$/.exec(sdm);
  if (!m) return { valido: false, motivo: 'formato' };
  const p = await descifrarPicc(kMetaPlaca, deHex(m[1] as string));
  if (p.etiqueta !== 0xc7) return { valido: false, motivo: 'etiqueta' };
  const mac = await sdmMac(await kFilePara(p.uid), p.uid, p.ctrLe);
  if (!iguales(mac, deHex(m[2] as string))) return { valido: false, motivo: 'mac_invalido' };
  return { valido: true, uid: p.uid, contador: p.contador };
}

// Lo que hace la etiqueta al leerse: PICCData = C7 || UID || contador (LE) || 5 bytes aleatorios,
// cifrado con la clave de metadatos, y el MAC con la clave de fichero. Lo usan el simulador de
// placas y las pruebas; no forma parte del verificador.
export async function mensajeDePlaca(kMetaPlaca: Uint8Array, kFile: Uint8Array, uid: Uint8Array, contador: number, relleno: Uint8Array): Promise<string> {
  if (relleno.length !== 5 || contador < 0 || contador > 0xffffff) throw new Error('relleno de 5 bytes y contador de 24 bits');
  const ctrLe = new Uint8Array([contador & 0xff, (contador >> 8) & 0xff, (contador >> 16) & 0xff]);
  const plano = concat(new Uint8Array([0xc7]), uid, ctrLe, relleno);
  // Un bloque con IV cero en CBC es un bloque ECB.
  const picc = await aesEcb(kMetaPlaca, plano);
  return `${hex(picc)}:${hex(await sdmMac(kFile, uid, ctrLe))}`;
}
