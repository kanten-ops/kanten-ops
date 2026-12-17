// Clave del dispositivo: par ECDSA P-256 con la privada NO exportable, guardada en su propio IndexedDB (un par por
// cuenta, para que dos personas que comparten un móvil tengan cada una la suya). Ni la propia app puede leer la
// privada: solo pedir al navegador que firme. El servidor guarda solo la pública. Si se borran los datos del sitio, la
// clave desaparece y el móvil pasa a ser un dispositivo nuevo que pide aprobación.
import Dexie, { type Table } from "dexie";

interface Fila { id: string; privada: CryptoKey; spki: Uint8Array; creada: number }

class BaseDispositivo extends Dexie {
  claves!: Table<Fila, string>;
  constructor() {
    super("kanten-dispositivo");
    this.version(1).stores({ claves: "id" });
  }
}

let base: BaseDispositivo | undefined;
const db = () => (base ??= new BaseDispositivo());

export interface ParDispositivo { privada: CryptoKey; spki: Uint8Array }

const ab = (u: Uint8Array): ArrayBuffer => u.slice().buffer as ArrayBuffer;

/** El par de esta cuenta en este móvil; lo crea si no existe y `crear` es verdadero. */
export async function parDeDispositivo(usuario: string, crear = true): Promise<ParDispositivo | null> {
  const existente = await db().claves.get(usuario);
  if (existente) return { privada: existente.privada, spki: existente.spki };
  if (!crear) return null;
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", par.publicKey));
  return db().transaction("rw", db().claves, async () => {
    const ya = await db().claves.get(usuario);
    if (ya) return { privada: ya.privada, spki: ya.spki };
    await db().claves.add({ id: usuario, privada: par.privateKey, spki, creada: Date.now() });
    return { privada: par.privateKey, spki };
  });
}

export async function olvidarPar(usuario: string): Promise<void> {
  await db().claves.delete(usuario);
}

/** Firma WebCrypto (r || s, 64 bytes). */
export async function firmarConPar(par: ParDispositivo, mensaje: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, par.privada, ab(mensaje)));
}
