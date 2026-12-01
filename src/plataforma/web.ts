// Implementación web de las interfaces de plataforma.
import type { Plataforma } from "./tipos.ts";

export const plataformaWeb: Plataforma = { nombre: "web", nativa: false };

// El almacén en memoria del paso 1 vive ahora en almacen-memoria.ts; se reexporta por compatibilidad.
export { crearAlmacenMemoria } from "./almacen-memoria.ts";
