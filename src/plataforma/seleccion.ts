// Punto único donde la app elige las implementaciones locales según la plataforma. En la web: IndexedDB con Dexie y clave
// WebCrypto no exportable. En el contenedor, con el interruptor «almacenSqlite»: SQLite cifrado con SQLCipher (la guía de
// Capacitor dice que el sistema puede reclamar IndexedDB en iPhone, D-066) y una clave AES-GCM guardada DENTRO de esa base
// cifrada, para que clave y datos vivan y mueran juntos (si IndexedDB se vaciara y SQLite no, los eventos serían ilegibles).
// Todo el código de la app llama a estas dos funciones y no a Dexie ni al plugin.
import { Capacitor } from "@capacitor/core";
import { crearAlmacenIndexedDb, type OpcionesAlmacenIndexedDb } from "./almacen-indexeddb.ts";
import { crearClaveWebCrypto, crearProveedorConClave, type OpcionesClaveWebCrypto } from "./clave-webcrypto.ts";
import { capacidadActiva } from "./capacidades.ts";
import type { OperacionAlmacen, OpcionesListar, ProveedorAlmacen, ProveedorClave } from "./tipos.ts";

export const usaSqliteNativo = (): boolean => Capacitor.isNativePlatform() && capacidadActiva("almacenSqlite");

/** Almacén que abre su conexión al primer uso. Sirve para envolver cualquier apertura asíncrona. */
export function almacenDiferido(abrir: () => Promise<ProveedorAlmacen>): ProveedorAlmacen {
  let abierto: Promise<ProveedorAlmacen> | undefined;
  const a = () => (abierto ??= abrir().catch((e) => { abierto = undefined; throw e; }));
  return {
    poner: async (c, i, v, x) => (await a()).poner(c, i, v, x),
    obtener: async <T>(c: string, i: string) => (await a()).obtener<T>(c, i),
    borrar: async (c, i) => (await a()).borrar(c, i),
    listar: async <T>(c: string, o?: OpcionesListar) => (await a()).listar<T>(c, o),
    contar: async (c, x) => (await a()).contar(c, x),
    aplicar: async (ops: readonly OperacionAlmacen[]) => (await a()).aplicar(ops),
    cerrar: async () => { if (abierto) { const x = await abierto; abierto = undefined; await x.cerrar(); } },
  };
}

export function crearAlmacenLocal(opciones: OpcionesAlmacenIndexedDb & { nombre: string }): ProveedorAlmacen {
  if (!usaSqliteNativo()) return crearAlmacenIndexedDb(opciones);
  return almacenDiferido(async () => {
    const { abrirConexionNativa } = await import("./almacen-sqlite-nativo.ts");
    const { crearAlmacenSql } = await import("./almacen-sql.ts");
    return crearAlmacenSql(await abrirConexionNativa(opciones.nombre));
  });
}

const aBase64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b));
const deBase64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Clave AES-GCM de 256 bits guardada en un almacén cifrado. Se importa como NO exportable para el uso diario. */
export function crearClaveEnAlmacen(almacen: ProveedorAlmacen, id: string): ProveedorClave {
  let k: Promise<CryptoKey> | undefined;
  const obtener = async (): Promise<CryptoKey> => {
    let b64 = await almacen.obtener<string>("claves", id);
    if (!b64) {
      b64 = aBase64(crypto.getRandomValues(new Uint8Array(32)));
      await almacen.poner("claves", id, b64);
      b64 = (await almacen.obtener<string>("claves", id)) ?? b64;
    }
    return crypto.subtle.importKey("raw", deBase64(b64), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  };
  return crearProveedorConClave(() => (k ??= obtener().catch((e) => { k = undefined; throw e; })));
}

let almacenClaves: ProveedorAlmacen | undefined;

export function crearClaveLocal(opciones: OpcionesClaveWebCrypto = {}): ProveedorClave {
  if (!usaSqliteNativo()) return crearClaveWebCrypto(opciones);
  almacenClaves ??= crearAlmacenLocal({ nombre: "claves" });
  return crearClaveEnAlmacen(almacenClaves, `${opciones.nombre ?? "kanten-claves"}:${opciones.idClave ?? "cola-v1"}`);
}
