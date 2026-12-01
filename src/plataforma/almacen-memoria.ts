// Almacén en memoria. NO persiste nada al recargar: sirve para las pruebas y como referencia del
// contrato de ProveedorAlmacen. No se debe usar para eventos de campo.
import type { OpcionesListar, OperacionAlmacen, ProveedorAlmacen } from "./tipos.ts";

interface Fila {
  json: string;
  indice: string;
}

/** Aplica las opciones de `listar` a una lista de pares [id, fila]. Compartido con otras implementaciones. */
export function filtrarYOrdenar<F extends { indice: string }>(
  filas: Iterable<[string, F]>,
  opciones: OpcionesListar = {},
): F[] {
  const desc = opciones.orden === "desc";
  let lista = [...filas].filter(([, f]) => opciones.indice === undefined || f.indice === opciones.indice);
  lista.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  if (desc) lista.reverse();
  if (opciones.despuesDe !== undefined) {
    const d = opciones.despuesDe;
    lista = lista.filter(([id]) => (desc ? id < d : id > d));
  }
  if (opciones.limite !== undefined) lista = lista.slice(0, Math.max(0, opciones.limite));
  return lista.map(([, f]) => f);
}

export function crearAlmacenMemoria(): ProveedorAlmacen {
  const colecciones = new Map<string, Map<string, Fila>>();
  let cerrado = false;
  const de = (coleccion: string) => {
    if (cerrado) throw new Error("El almacén está cerrado");
    let m = colecciones.get(coleccion);
    if (!m) {
      m = new Map();
      colecciones.set(coleccion, m);
    }
    return m;
  };
  // Se pasa por JSON, como harán SQLite y cualquier copia de seguridad: un valor que no sea JSON
  // falla aquí en las pruebas en lugar de fallar en el teléfono.
  const fila = (valor: unknown, indice?: string): Fila => {
    const json = JSON.stringify(valor);
    if (json === undefined) throw new TypeError("El valor no se puede guardar como JSON");
    return { json, indice: indice ?? "" };
  };

  return {
    async poner(coleccion, id, valor, indice) {
      de(coleccion).set(id, fila(valor, indice));
    },
    async obtener<T>(coleccion: string, id: string) {
      const f = de(coleccion).get(id);
      return f === undefined ? undefined : (JSON.parse(f.json) as T);
    },
    async borrar(coleccion, id) {
      de(coleccion).delete(id);
    },
    async listar<T>(coleccion: string, opciones?: OpcionesListar) {
      return filtrarYOrdenar(de(coleccion).entries(), opciones).map((f) => JSON.parse(f.json) as T);
    },
    async contar(coleccion, indice) {
      let n = 0;
      for (const f of de(coleccion).values()) if (indice === undefined || f.indice === indice) n++;
      return n;
    },
    async aplicar(operaciones: readonly OperacionAlmacen[]) {
      // Se preparan todas las filas antes de tocar nada: si una falla, no se escribe ninguna.
      const preparadas = operaciones.map((op) => ({ op, f: op.tipo === "poner" ? fila(op.valor, op.indice) : null }));
      for (const { op, f } of preparadas) {
        if (op.tipo === "poner" && f) de(op.coleccion).set(op.id, f);
        else de(op.coleccion).delete(op.id);
      }
    },
    async cerrar() {
      cerrado = true;
    },
  };
}
