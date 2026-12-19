// Registro local de lo ocurrido con cada etiqueta, en un archivo de texto con una línea JSON por intento (JSONL). Solo se guarda lo que no es
// secreto: UID, época, versión de clave, desenlace, lector, lote y operario. NUNCA claves, ni la maestra, ni APDU, ni el mensaje que emitió la
// etiqueta en la verificación. El archivo se crea con permiso solo para su dueño.
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export const VERSION_DEL_REGISTRO = 1;

/** Campos que se admiten en una línea del registro. Lo que no esté aquí se descarta, de modo que un descuido no pueda colar un secreto. */
const CAMPOS = ["orden", "resultado", "codigo", "mensaje", "uid", "epoca", "epoca_anterior", "version_clave", "contador_verificacion", "url_plantilla", "lector", "lote", "operario", "pasos", "simulado", "modo", "concesion"];

/**
 * Añade una línea al registro.
 * @param {string} ruta
 * @param {Record<string, unknown>} datos
 * @param {{ ahora?: () => Date }} [o]
 */
export function anotar(ruta, datos, { ahora = () => new Date() } = {}) {
  const linea = { version: VERSION_DEL_REGISTRO, fecha: ahora().toISOString() };
  for (const c of CAMPOS) if (datos[c] !== undefined && datos[c] !== null) linea[c] = datos[c];
  mkdirSync(dirname(ruta), { recursive: true });
  appendFileSync(ruta, `${JSON.stringify(linea)}\n`, { mode: 0o600 });
  return linea;
}
