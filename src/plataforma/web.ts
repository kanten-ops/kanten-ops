// Implementación web de las interfaces de plataforma.
import type { Plataforma, ProveedorAlmacen } from "./tipos.ts";

export const plataformaWeb: Plataforma = { nombre: "web", nativa: false };

/**
 * Almacén en memoria: NO persiste nada al recargar. Existe para probar que la interfaz se puede
 * implementar y para que el contenedor vacío compile. La implementación real con Dexie llega en
 * el paso 2 del orden de construcción y no debe usarse para eventos de campo.
 */
export function crearAlmacenMemoria(): ProveedorAlmacen {
  const colecciones = new Map<string, Map<string, unknown>>();
  const de = (coleccion: string) => {
    let m = colecciones.get(coleccion);
    if (!m) {
      m = new Map();
      colecciones.set(coleccion, m);
    }
    return m;
  };
  return {
    async poner(coleccion, id, valor) {
      de(coleccion).set(id, structuredClone(valor));
    },
    async obtener<T>(coleccion: string, id: string) {
      const v = de(coleccion).get(id);
      return v === undefined ? undefined : (structuredClone(v) as T);
    },
    async borrar(coleccion, id) {
      de(coleccion).delete(id);
    },
    async listar<T>(coleccion: string) {
      return [...de(coleccion).values()].map((v) => structuredClone(v) as T);
    },
  };
}
