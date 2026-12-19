#!/usr/bin/env node
// Simulador de etiqueta NTAG 424 DNA con Secure Dynamic Messaging (SDM/SUN) para los recorridos y las pruebas.
//
// Hace lo que la etiqueta hace en cada lectura, a nivel de protocolo (AN12196): incrementa su contador de lecturas SDMReadCtr (24 bits) y
// emite la URL con PICCData cifrado (AES-128 con la clave de metadatos: 0xC7 || UID || contador en little endian || 5 bytes aleatorios) y el
// MAC truncado (AES-CMAC con la clave de sesión derivada de la clave de fichero, el UID y el contador). Las claves de la etiqueta se derivan
// de la clave maestra del cliente por UID y época (AN10922), igual que dispositivos.k_placa en la base. NO emula los APDU del chip ni su canal
// de comunicación: eso se prueba con hardware. Reutiliza supabase/functions/_shared/sdm.ts (CMAC de RFC 4493, derivación y mensaje), que a su
// vez se contrasta con el oráculo independiente scripts/sdm_oraculo.py y con los vectores de NXP en supabase/tests/vectors/sdm_v1.json.
//
// Como biblioteca:
//   const t = await EtiquetaSimulada.crear({ maestra: "00".repeat(16), uid: "04c10000000001", epoca: 1, ref: placaId });
//   const { url, sdm, contador } = await t.toque();      // lectura válida con el contador siguiente
//   const c = t.clon();                                   // etiqueta clonada o repetición: mismo contador que t
// Como programa:
//   node scripts/nfc/simulador.mjs --maestra <32 hex> --uid <14 hex> [--epoca 1] [--contador 0] [--toques 3] [--ref <uuid>] [--base https://...] [--json]
// Todo dato es sintético. Una clave maestra de verdad no se pasa por línea de órdenes.
import { deHex, hex, kMeta, kPlaca, mensajeDePlaca } from "../../supabase/functions/_shared/sdm.ts";

export const BASE_POR_DEFECTO = "https://placa.opskron.invalid/n";

/** URL que escribe la herramienta de provisión en la etiqueta: parámetro e (PICCData cifrado) y m (MAC), con el identificador de la etiqueta en la ruta. */
export function urlDeMensaje(sdm, { base = BASE_POR_DEFECTO, ref = null } = {}) {
  const [e, m] = sdm.split(":");
  return `${base}${ref ? `/${ref}` : ""}?e=${e}&m=${m}`;
}

export class EtiquetaSimulada {
  /** @param {{ uid: Uint8Array, epoca: number, kMeta: Uint8Array, kFile: Uint8Array, contador: number, base: string, ref: string | null, relleno: () => Uint8Array }} d */
  constructor(d) {
    Object.assign(this, d);
  }

  /** Crea la etiqueta con las claves que le correspondería a su UID y época bajo esa clave maestra. */
  static async crear({ maestra, uid, epoca = 1, contador = 0, base = BASE_POR_DEFECTO, ref = null, relleno } = {}) {
    const m = typeof maestra === "string" ? deHex(maestra) : maestra;
    const u = typeof uid === "string" ? deHex(uid) : uid;
    if (!m || m.length !== 16) throw new Error("La clave maestra es de 16 bytes");
    if (!u || u.length !== 7) throw new Error("El UID de una NTAG 424 DNA es de 7 bytes");
    return new EtiquetaSimulada({
      uid: u, epoca, contador, base, ref,
      kMeta: await kMeta(m), kFile: await kPlaca(m, u, epoca, 2),
      relleno: relleno ?? (() => globalThis.crypto.getRandomValues(new Uint8Array(5))),
    });
  }

  get uidHex() { return hex(this.uid); }

  /** Una lectura: el contador sube uno y se emite el mensaje de ese contador. Lanza si se agota (24 bits). */
  async toque() {
    if (this.contador >= 0xffffff) throw new Error("Contador agotado: la etiqueta deja de emitir mensajes SDM");
    this.contador++;
    return this.mensajeCon(this.contador);
  }

  /** El mensaje de un contador dado, sin tocar el de la etiqueta (para repeticiones, adelantos y retrasos en las pruebas). */
  async mensajeCon(contador) {
    const sdm = await mensajeDePlaca(this.kMeta, this.kFile, this.uid, contador, this.relleno());
    return { sdm, contador, url: urlDeMensaje(sdm, { base: this.base, ref: this.ref }) };
  }

  /** Copia con las mismas claves y el mismo contador: lo que emitiría una etiqueta clonada, o la repetición de una URL copiada. */
  clon() {
    return new EtiquetaSimulada({ ...this });
  }

  /** Estado que el navegador simulado necesita para leer: el UID en formato Web NFC (serialNumber, con dos puntos). */
  get numeroDeSerie() {
    return this.uidHex.replace(/(..)(?=.)/g, "$1:");
  }
}

function argumentos(av) {
  const o = {};
  for (let i = 0; i < av.length; i++) {
    const k = av[i];
    if (!k.startsWith("--")) throw new Error(`Argumento no esperado: ${k}`);
    const n = k.slice(2);
    o[n] = n === "json" ? true : av[++i];
  }
  return o;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const a = argumentos(process.argv.slice(2));
    if (!a.maestra || !a.uid) {
      console.error("Uso: node scripts/nfc/simulador.mjs --maestra <32 hex> --uid <14 hex> [--epoca 1] [--contador 0] [--toques 3] [--ref <uuid>] [--base <url>] [--json]");
      process.exit(2);
    }
    const t = await EtiquetaSimulada.crear({ maestra: a.maestra, uid: a.uid, epoca: Number(a.epoca ?? 1), contador: Number(a.contador ?? 0), ref: a.ref ?? null, base: a.base ?? BASE_POR_DEFECTO });
    const lecturas = [];
    for (let i = 0; i < Number(a.toques ?? 1); i++) lecturas.push(await t.toque());
    if (a.json) console.log(JSON.stringify(lecturas, null, 2));
    else for (const l of lecturas) console.log(`${l.contador}\t${l.url}`);
  } catch (e) {
    console.error(String(e.message ?? e));
    process.exit(1);
  }
}
