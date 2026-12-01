// ProveedorAlmacen sobre IndexedDB con Dexie 4.4.7 (Apache-2.0, licencia leída en
// node_modules/dexie/LICENSE). Reutiliza lo que ya funcionó en experimentos/sin-red (Dexie,
// escrituras en transacción) con un esquema genérico: una sola tabla de documentos con clave
// compuesta [coleccion+id] y un índice [coleccion+indice+id] para listar por estado en orden.
//
// Regla de Dexie que esta implementación respeta: dentro de una transacción solo se esperan
// operaciones de Dexie. Cifrar, calcular hashes o llamar a la red se hace antes o después; si no,
// IndexedDB cierra la transacción al quedarse sin peticiones pendientes.
import Dexie, { type Table } from "dexie";
import type { OpcionesListar, OperacionAlmacen, ProveedorAlmacen } from "./tipos.ts";

interface Documento {
  coleccion: string;
  id: string;
  indice: string;
  valor: unknown;
}

export interface OpcionesAlmacenIndexedDb {
  /** Nombre de la base de IndexedDB. */
  nombre?: string;
  /** Para pruebas en Node: implementación de IndexedDB a usar (por ejemplo, fake-indexeddb). */
  indexedDB?: IDBFactory;
  IDBKeyRange?: typeof IDBKeyRange;
}

class BaseDocumentos extends Dexie {
  documentos!: Table<Documento, [string, string]>;
  constructor(nombre: string, opciones: OpcionesAlmacenIndexedDb) {
    super(nombre, opciones.indexedDB ? { indexedDB: opciones.indexedDB, IDBKeyRange: opciones.IDBKeyRange } : undefined);
    this.version(1).stores({ documentos: "[coleccion+id], [coleccion+indice+id]" });
  }
}

// Copia por JSON: el contrato admite solo valores JSON y así se comporta igual que SQLite.
function aJson(valor: unknown): unknown {
  const json = JSON.stringify(valor);
  if (json === undefined) throw new TypeError("El valor no se puede guardar como JSON");
  return JSON.parse(json);
}

export function crearAlmacenIndexedDb(opciones: OpcionesAlmacenIndexedDb = {}): ProveedorAlmacen {
  const db = new BaseDocumentos(opciones.nombre ?? "kanten-almacen", opciones);
  const t = db.documentos;

  const consulta = (coleccion: string, o: OpcionesListar) => {
    const desc = o.orden === "desc";
    let c;
    if (o.indice !== undefined) {
      const bajo = [coleccion, o.indice, Dexie.minKey];
      const alto = [coleccion, o.indice, Dexie.maxKey];
      if (o.despuesDe !== undefined && !desc) c = t.where("[coleccion+indice+id]").between([coleccion, o.indice, o.despuesDe], alto, false, true);
      else if (o.despuesDe !== undefined && desc) c = t.where("[coleccion+indice+id]").between(bajo, [coleccion, o.indice, o.despuesDe], true, false);
      else c = t.where("[coleccion+indice+id]").between(bajo, alto, true, true);
    } else {
      const bajo = [coleccion, Dexie.minKey];
      const alto = [coleccion, Dexie.maxKey];
      if (o.despuesDe !== undefined && !desc) c = t.where("[coleccion+id]").between([coleccion, o.despuesDe], alto, false, true);
      else if (o.despuesDe !== undefined && desc) c = t.where("[coleccion+id]").between(bajo, [coleccion, o.despuesDe], true, false);
      else c = t.where("[coleccion+id]").between(bajo, alto, true, true);
    }
    if (desc) c = c.reverse();
    if (o.limite !== undefined) c = c.limit(Math.max(0, o.limite));
    return c;
  };

  return {
    async poner(coleccion, id, valor, indice) {
      await t.put({ coleccion, id, indice: indice ?? "", valor: aJson(valor) });
    },
    async obtener<T>(coleccion: string, id: string) {
      const d = await t.get([coleccion, id]);
      return d === undefined ? undefined : (d.valor as T);
    },
    async borrar(coleccion, id) {
      await t.delete([coleccion, id]);
    },
    async listar<T>(coleccion: string, o: OpcionesListar = {}) {
      if (o.limite !== undefined && o.limite <= 0) return [];
      const docs = await consulta(coleccion, o).toArray();
      return docs.map((d) => d.valor as T);
    },
    async contar(coleccion, indice) {
      return consulta(coleccion, { indice }).count();
    },
    async aplicar(operaciones: readonly OperacionAlmacen[]) {
      const docs = operaciones.map((op) =>
        op.tipo === "poner" ? { op, d: { coleccion: op.coleccion, id: op.id, indice: op.indice ?? "", valor: aJson(op.valor) } } : { op, d: null },
      );
      await db.transaction("rw", t, async () => {
        for (const { op, d } of docs) {
          if (d) await t.put(d);
          else await t.delete([op.coleccion, op.id]);
        }
      });
    },
    async cerrar() {
      db.close();
    },
  };
}
