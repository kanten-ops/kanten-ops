// ProveedorClave con WebCrypto: AES-GCM de 256 bits y clave creada como NO exportable, como en
// experimentos/sin-red (probado por el propietario en iPhone y Android). Ni la propia app puede leer
// los bytes de la clave: solo pedir al navegador que cifre o descifre con ella.
//
// Formato del sobre: 1 byte de versión (1), 12 bytes de vector inicial aleatorio y el texto
// cifrado con su etiqueta de autenticación de 16 bytes.
import Dexie, { type Table } from "dexie";
import type { ProveedorClave } from "./tipos.ts";

const VERSION_SOBRE = 1;
const LARGO_IV = 12;

// TypeScript 5.9 distingue Uint8Array<ArrayBuffer> de Uint8Array<ArrayBufferLike>; WebCrypto pide
// el primero. Se copia a un búfer propio, que además evita compartir memoria con quien llama.
const propio = (b: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(b);

export function crearProveedorConClave(obtenerClave: () => Promise<CryptoKey>): ProveedorClave {
  return {
    async cifrar(claro, datosAsociados) {
      const k = await obtenerClave();
      const iv = crypto.getRandomValues(new Uint8Array(LARGO_IV));
      const parametros: AesGcmParams = { name: "AES-GCM", iv };
      if (datosAsociados) parametros.additionalData = propio(datosAsociados);
      const cifrado = new Uint8Array(await crypto.subtle.encrypt(parametros, k, propio(claro)));
      const sobre = new Uint8Array(1 + LARGO_IV + cifrado.length);
      sobre[0] = VERSION_SOBRE;
      sobre.set(iv, 1);
      sobre.set(cifrado, 1 + LARGO_IV);
      return sobre;
    },
    async descifrar(sobre, datosAsociados) {
      if (sobre.length < 1 + LARGO_IV + 16 || sobre[0] !== VERSION_SOBRE) throw new Error("Sobre cifrado con formato desconocido");
      const k = await obtenerClave();
      const parametros: AesGcmParams = { name: "AES-GCM", iv: propio(sobre.subarray(1, 1 + LARGO_IV)) };
      if (datosAsociados) parametros.additionalData = propio(datosAsociados);
      return new Uint8Array(await crypto.subtle.decrypt(parametros, k, propio(sobre.subarray(1 + LARGO_IV))));
    },
  };
}

const nuevaClave = () => crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);

/** Clave en memoria, no exportable, que se pierde al cerrar. Para pruebas. */
export function crearClaveMemoria(): ProveedorClave {
  let k: Promise<CryptoKey> | undefined;
  return crearProveedorConClave(() => (k ??= nuevaClave()));
}

interface FilaClave {
  id: string;
  clave: CryptoKey;
}

class BaseClaves extends Dexie {
  claves!: Table<FilaClave, string>;
  constructor(nombre: string, opciones: OpcionesClaveWebCrypto) {
    super(nombre, opciones.indexedDB ? { indexedDB: opciones.indexedDB, IDBKeyRange: opciones.IDBKeyRange } : undefined);
    this.version(1).stores({ claves: "id" });
  }
}

export interface OpcionesClaveWebCrypto {
  nombre?: string;
  idClave?: string;
  indexedDB?: IDBFactory;
  IDBKeyRange?: typeof IDBKeyRange;
}

/**
 * Clave persistente: el objeto CryptoKey (no exportable) se guarda en su propia base de IndexedDB,
 * separada de los datos. Si dos pestañas la crean a la vez, gana la primera que la escribe y ambas
 * usan esa: la comprobación y la escritura van en la misma transacción.
 *
 * Si se borran los datos del sitio o de la app, la clave desaparece con la cola y lo pendiente ya no
 * se puede descifrar (y tampoco existe). Es el riesgo que la nota del paso 2 deja escrito.
 */
export function crearClaveWebCrypto(opciones: OpcionesClaveWebCrypto = {}): ProveedorClave {
  const db = new BaseClaves(opciones.nombre ?? "kanten-claves", opciones);
  const id = opciones.idClave ?? "cola-v1";
  let k: Promise<CryptoKey> | undefined;
  const obtener = async () => {
    const existente = await db.claves.get(id);
    if (existente) return existente.clave;
    const candidata = await nuevaClave();
    return db.transaction("rw", db.claves, async () => {
      const ya = await db.claves.get(id);
      if (ya) return ya.clave;
      await db.claves.add({ id, clave: candidata });
      return candidata;
    });
  };
  return crearProveedorConClave(() => {
    k ??= obtener().catch((e) => {
      k = undefined;
      throw e;
    });
    return k;
  });
}
