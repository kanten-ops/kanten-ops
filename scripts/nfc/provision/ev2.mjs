// Canal seguro EV2 de la NTAG 424 DNA (AES-128): autenticación AuthenticateEV2First, claves de sesión, MAC de orden y de respuesta,
// cifrado de la orden y de la respuesta, relleno y CRC32 de ChangeKey.
//
// Implementación propia escrita desde la hoja técnica NT4H2421Gx (sección 9.1) y la nota AN12196. Para contrastar el resultado se usaron los
// vectores numéricos publicados en AN12196 (tablas de autenticación, GetFileSettings, WriteData, ChangeKey y GetCardUID) tal como los
// reproduce la batería de pruebas del paquete `ntag424` 0.1.1 de Jannik Schürg (licencia declarada MIT OR Apache-2.0), cuyo código se estudió
// y no se copió: ver docs/descubrimiento/NFC_FICHAJE_SDM.md, sección 7. El CMAC (RFC 4493) es el de supabase/functions/_shared/sdm.ts,
// que a su vez se contrasta con el oráculo de Python.
//
// Todo lo criptográfico es asíncrono porque el CMAC usa WebCrypto. Se trabaja con Uint8Array "de verdad" (no con Buffer): sdm.ts copia con
// slice() y un Buffer devolvería una vista de todo el almacén de Node.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { cmac } from "../../../supabase/functions/_shared/sdm.ts";

/** Copia a un Uint8Array independiente. */
export const u8 = (x) => Uint8Array.from(x);

export function concat(...partes) {
  const salida = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of partes) {
    salida.set(p, o);
    o += p.length;
  }
  return salida;
}

export function xor(a, b) {
  if (a.length !== b.length) throw new Error("XOR de longitudes distintas");
  return a.map((x, i) => x ^ b[i]);
}

export const aleatorio = (n) => u8(randomBytes(n));

export const CERO16 = new Uint8Array(16);
const CERO_IV = CERO16;

/** AES-128-CBC sin relleno. Con un solo bloque y el IV a cero equivale a AES-ECB. */
export function cbcCifrar(clave, iv, datos) {
  if (datos.length % 16 !== 0) throw new Error("AES-CBC sin relleno exige bloques de 16 bytes");
  const c = createCipheriv("aes-128-cbc", clave, iv);
  c.setAutoPadding(false);
  return u8(Buffer.concat([c.update(datos), c.final()]));
}

export function cbcDescifrar(clave, iv, datos) {
  if (datos.length % 16 !== 0) throw new Error("AES-CBC sin relleno exige bloques de 16 bytes");
  const d = createDecipheriv("aes-128-cbc", clave, iv);
  d.setAutoPadding(false);
  return u8(Buffer.concat([d.update(datos), d.final()]));
}

/** Rotación de un byte a la izquierda (RndB' y RndA' de la autenticación). */
export const rotarIzquierda = (b) => concat(b.slice(1), b.slice(0, 1));
/** Rotación de un byte a la derecha (para recuperar RndA desde RndA'). */
export const rotarDerecha = (b) => concat(b.slice(b.length - 1), b.slice(0, b.length - 1));

/** SV1 (prefijo A5 5A, clave de cifrado) o SV2 (prefijo 5A A5, clave de MAC): 32 bytes que se mezclan con RndA y RndB. */
export function vectorDeSesion(prefijo, rndA, rndB) {
  return concat(prefijo, Uint8Array.of(0x00, 0x01, 0x00, 0x80), rndA.slice(0, 2), xor(rndA.slice(2, 8), rndB.slice(0, 6)), rndB.slice(6, 16), rndA.slice(8, 16));
}

/** Claves de sesión de la autenticación AES: SesAuthENCKey = CMAC(Kx, SV1) y SesAuthMACKey = CMAC(Kx, SV2). */
export async function clavesDeSesion(kx, rndA, rndB) {
  return {
    enc: await cmac(kx, vectorDeSesion(Uint8Array.of(0xa5, 0x5a), rndA, rndB)),
    mac: await cmac(kx, vectorDeSesion(Uint8Array.of(0x5a, 0xa5), rndA, rndB)),
  };
}

/** Mensaje de la segunda parte de la autenticación: E(Kx, RndA ‖ RndB') con IV cero. */
export function cuerpoAutenticacion2(kx, rndA, rndB) {
  return cbcCifrar(kx, CERO_IV, concat(rndA, rotarIzquierda(rndB)));
}

/** Quita del MAC de 16 bytes los de posición par (contando desde 0), como hace la etiqueta: se conservan los índices 1, 3, 5 ... 15. */
export const truncarMac = (t) => Uint8Array.from({ length: 8 }, (_, i) => t[2 * i + 1]);

/** Relleno ISO/IEC 9797-1 método 2: 0x80 y ceros hasta completar bloque. Siempre añade al menos un byte, también con datos múltiplos de 16. */
export function rellenar(datos) {
  const total = Math.ceil((datos.length + 1) / 16) * 16;
  const salida = new Uint8Array(total);
  salida.set(datos);
  salida[datos.length] = 0x80;
  return salida;
}

/** Quita el relleno método 2. Devuelve null si el relleno no es válido. */
export function quitarRelleno(datos) {
  let i = datos.length;
  while (i > 0 && datos[i - 1] === 0x00) i--;
  if (i === 0 || datos[i - 1] !== 0x80) return null;
  return datos.slice(0, i - 1);
}

/**
 * CRC32 de ChangeKey (CRC32NK): polinomio de ISO 3309 con el registro inicial a FFFFFFFF y SIN la inversión final, escrito con el byte menos
 * significativo primero. El vector de AN12196 (clave F3847D627727ED3BC9C4CC050489B966 → 789DFADC) lo confirma.
 */
export function crc32Nk(datos) {
  let crc = 0xffffffff;
  for (const b of datos) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return Uint8Array.of(crc & 0xff, (crc >>> 8) & 0xff, (crc >>> 16) & 0xff, (crc >>> 24) & 0xff);
}

const u16le = (n) => Uint8Array.of(n & 0xff, (n >>> 8) & 0xff);

/**
 * Estado de una sesión autenticada. `ctr` es el contador de órdenes CmdCtr (16 bits), que se pone a cero al autenticar y sube con cada
 * orden nativa que la etiqueta acepta dentro de la sesión, también las que viajan sin protección. Las órdenes ISO no lo mueven.
 */
export class SesionEV2 {
  /** @param {{ enc: Uint8Array, mac: Uint8Array, ti: Uint8Array, ranura: number }} d */
  constructor({ enc, mac, ti, ranura }) {
    this.enc = enc;
    this.mac = mac;
    this.ti = ti;
    this.ranura = ranura;
    this.ctr = 0;
  }

  avanzar() {
    this.ctr = (this.ctr + 1) & 0xffff;
  }

  /** IV de una orden cifrada (A5 5A) o de una respuesta cifrada (5A A5): E(SesAuthENCKey, prefijo ‖ TI ‖ CmdCtr ‖ 8 ceros). */
  #iv(prefijo, ctr) {
    return cbcCifrar(this.enc, CERO_IV, concat(prefijo, this.ti, u16le(ctr), new Uint8Array(8)));
  }

  /** Cifra los datos de una orden en modo Full (con relleno) con el CmdCtr actual. */
  cifrarOrden(datos) {
    return cbcCifrar(this.enc, this.#iv(Uint8Array.of(0xa5, 0x5a), this.ctr), rellenar(datos));
  }

  /** Descifra la respuesta Full. Se llama después de verificar el MAC, cuando el contador ya avanzó. Devuelve los datos sin relleno o null. */
  descifrarRespuesta(cifrado) {
    return quitarRelleno(cbcDescifrar(this.enc, this.#iv(Uint8Array.of(0x5a, 0xa5), this.ctr), cifrado));
  }

  /** MAC de una orden: CMAC(SesAuthMACKey, ins ‖ CmdCtr ‖ TI ‖ cabecera ‖ datos) truncado a 8 bytes. */
  async macDeOrden(ins, cabecera, datos) {
    return truncarMac(await cmac(this.mac, concat(Uint8Array.of(ins), u16le(this.ctr), this.ti, cabecera, datos)));
  }

  /** MAC de una respuesta: CMAC(SesAuthMACKey, RC ‖ CmdCtr+1 ‖ TI ‖ datos) truncado. Lo calcula quien contesta, antes de avanzar su contador. */
  async macDeRespuesta(rc, datos) {
    return truncarMac(await cmac(this.mac, concat(Uint8Array.of(rc), u16le((this.ctr + 1) & 0xffff), this.ti, datos)));
  }

  /**
   * Comprueba el MAC de una respuesta (CMAC de RC ‖ CmdCtr+1 ‖ TI ‖ datos) y, si es válido, avanza el contador. `cuerpo` trae los datos
   * seguidos de los 8 bytes de MAC. Devuelve los datos o null si el MAC no coincide (el contador no se mueve).
   */
  async verificarRespuesta(rc, cuerpo) {
    if (cuerpo.length < 8) return null;
    const datos = cuerpo.slice(0, cuerpo.length - 8);
    const recibido = cuerpo.slice(cuerpo.length - 8);
    const esperado = await this.macDeRespuesta(rc, datos);
    let d = 0;
    for (let i = 0; i < 8; i++) d |= esperado[i] ^ recibido[i];
    if (d !== 0) return null;
    this.avanzar();
    return datos;
  }
}

/** Construye la sesión a partir de lo que dejó la autenticación. */
export async function sesionDeAutenticacion({ kx, rndA, rndB, ti, ranura }) {
  const { enc, mac } = await clavesDeSesion(kx, rndA, rndB);
  return new SesionEV2({ enc, mac, ti, ranura });
}
