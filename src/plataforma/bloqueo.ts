// Implementaciones de Bloqueo (exclusión mutua por nombre).
import type { Bloqueo } from "./tipos.ts";

/** Exclusión dentro del proceso: encadena las llamadas con el mismo nombre. */
export function crearBloqueoLocal(): Bloqueo {
  const colas = new Map<string, Promise<unknown>>();
  return {
    ejecutar<R>(nombre: string, fn: () => Promise<R>): Promise<R> {
      const anterior = colas.get(nombre) ?? Promise.resolve();
      const turno = anterior.then(fn, fn);
      const cola = turno.catch(() => undefined);
      colas.set(nombre, cola);
      void cola.then(() => {
        if (colas.get(nombre) === cola) colas.delete(nombre);
      });
      return turno;
    },
  };
}

interface GestorBloqueos {
  request<R>(nombre: string, fn: () => Promise<R>): Promise<R>;
}

/**
 * Exclusión entre pestañas con la API Web Locks (Safari 15.4 o posterior, Chrome 69 o posterior),
 * más la exclusión local por si el navegador no la tiene. En el contenedor nativo solo hay una vista
 * web y la exclusión local basta, pero Web Locks también existe en WKWebView y en el WebView de Android.
 */
export function crearBloqueoNavegador(): Bloqueo {
  const local = crearBloqueoLocal();
  const gestor = (globalThis as { navigator?: { locks?: GestorBloqueos } }).navigator?.locks;
  if (!gestor) return local;
  return {
    ejecutar: (nombre, fn) => local.ejecutar(nombre, () => gestor.request(`kanten:${nombre}`, fn)),
  };
}
