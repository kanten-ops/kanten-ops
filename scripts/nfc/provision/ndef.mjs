// Contenido del fichero NDEF de la placa: un único registro URI corto con la dirección de OpskrOn y los huecos que la etiqueta rellena en cada
// lectura. Se escribe con ASCII "0" en los huecos (como en AN12196) y la etiqueta los sustituye por PICCData cifrado (32 caracteres
// hexadecimales) y por el MAC (16). Los desplazamientos de SDM cuentan desde el primer byte del fichero, incluidos los 2 de NLEN.
//
// La URL tiene la misma forma que la que emite scripts/nfc/simulador.mjs y que entiende src/fichaje/nfc.ts: <base>[/<ref>]?e=<PICCData>&m=<MAC>.
import { ErrorUso } from "./errores.mjs";

export const BASE_DE_ENSAYO = "https://placa.opskron.invalid/n";
export const TAMANO_FICHERO_NDEF = 256;
const CODIGO_HTTPS = 0x04; // prefijo "https://" de la especificación NFC Forum URI RTD
const LARGO_PICC = 32;
const LARGO_MAC = 16;

/**
 * Construye el contenido del fichero NDEF y los desplazamientos de SDM.
 * @param {{ base?: string, ref?: string | null }} p `base` empieza por https:// y no lleva barra final ni parámetros; `ref` es el identificador de la placa.
 */
export function construirNdef({ base = BASE_DE_ENSAYO, ref = null } = {}) {
  if (typeof base !== "string" || !base.startsWith("https://")) throw new ErrorUso("base_no_https", "La dirección base debe empezar por https://");
  if (/[?#\s]/.test(base) || base.endsWith("/")) throw new ErrorUso("base_con_parametros", "La dirección base no lleva espacios, parámetros ni barra final");
  if (/[^\x21-\x7e]/.test(base)) throw new ErrorUso("base_no_ascii", "La dirección base solo admite caracteres ASCII visibles");
  if (ref !== null && !/^[0-9a-zA-Z-]{1,64}$/.test(ref)) throw new ErrorUso("ref_no_valida", "El identificador de la placa solo lleva letras, cifras y guiones");
  const resto = `${base.slice("https://".length)}${ref ? `/${ref}` : ""}?e=${"0".repeat(LARGO_PICC)}&m=${"0".repeat(LARGO_MAC)}`;
  const carga = 1 + resto.length; // código de prefijo y texto
  if (carga > 255) throw new ErrorUso("url_demasiado_larga", "La dirección es demasiado larga para un registro NDEF corto");
  const registro = Uint8Array.from([0xd1, 0x01, carga, 0x55, CODIGO_HTTPS, ...Buffer.from(resto, "ascii")]);
  const nlen = registro.length;
  if (2 + nlen > TAMANO_FICHERO_NDEF) throw new ErrorUso("url_demasiado_larga", `El contenido NDEF mide ${2 + nlen} bytes y el fichero admite ${TAMANO_FICHERO_NDEF}`);
  const bytes = new Uint8Array(2 + nlen);
  bytes[0] = (nlen >> 8) & 0xff;
  bytes[1] = nlen & 0xff;
  bytes.set(registro, 2);
  // Posición del primer carácter de PICCData: 2 de NLEN, 4 de cabecera de registro (D1, tipo largo, longitud, tipo U), 1 de prefijo.
  const offPicc = 7 + resto.indexOf("?e=") + 3;
  const offMac = offPicc + LARGO_PICC + 3; // tras "&m="
  return { bytes, offPicc, offEntradaMac: offMac, offMac, urlPlantilla: `https://${resto}` };
}

/**
 * Lee un fichero NDEF leído de la etiqueta (con NLEN delante) y devuelve la URL del registro URI. Null si no es un único registro URI corto.
 * @param {Uint8Array} fichero
 */
export function urlDeNdef(fichero) {
  if (fichero.length < 2) return null;
  const nlen = (fichero[0] << 8) | fichero[1];
  if (nlen < 5 || 2 + nlen > fichero.length) return null;
  const r = fichero.slice(2, 2 + nlen);
  if (r[0] !== 0xd1 || r[1] !== 0x01 || r[3] !== 0x55 || r[2] !== nlen - 4) return null;
  const prefijos = { 0x01: "http://www.", 0x02: "https://www.", 0x03: "http://", 0x04: "https://" };
  const prefijo = prefijos[r[4]];
  if (prefijo === undefined) return null;
  return prefijo + Buffer.from(r.slice(5)).toString("ascii");
}

/** Separa el mensaje «picc:mac» de una URL leída, en minúsculas (la etiqueta emite mayúsculas). Null si falta alguno de los dos parámetros. */
export function sdmDeUrl(url) {
  let p;
  try {
    p = new URL(url).searchParams;
  } catch {
    return null;
  }
  const e = p.get("e");
  const m = p.get("m");
  return e && m && /^[0-9a-f]{32}$/i.test(e) && /^[0-9a-f]{16}$/i.test(m) ? `${e}:${m}`.toLowerCase() : null;
}
