import es from "../../messages/es.json";
import esPublico from "../../messages/es.publico.json";
import marca from "../generado/marca.json";
import { PUBLICO } from "./modo";

// Idiomas disponibles. Para añadir uno: crear messages/<id>.json con la misma forma,
// sumarlo aquí y revisar la traducción de los textos legales y de límites antes de publicar.
export const idiomas = ["es"] as const;
export type Idioma = (typeof idiomas)[number];
export const idiomaPorDefecto: Idioma = "es";

export type Mensajes = typeof es;
// En modo público (KANTEN_PUBLICO=1) se superpone messages/<id>.publico.json: solo los textos que
// cambian respecto al prototipo privado. Los objetos se funden y las listas se sustituyen enteras.
type Superposicion = { [k: string]: unknown };
function fundir<T>(base: T, sobre: unknown): T {
  if (sobre && typeof sobre === "object" && !Array.isArray(sobre) && base && typeof base === "object" && !Array.isArray(base)) {
    const r: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [k, v] of Object.entries(sobre as Superposicion)) r[k] = k in r ? fundir(r[k], v) : v;
    return r as T;
  }
  return (sobre === undefined ? base : sobre) as T;
}
const catalogo: Record<Idioma, Mensajes> = { es: PUBLICO ? fundir(es, esPublico) : es };

// Sustituye {marca}, {nombre}, {sufijo} y {descriptor} en todo el árbol de textos.
// Así ningún texto contiene el nombre provisional escrito a mano.
const valores: Record<string, string> = {
  marca: marca.completo,
  nombre: marca.nombre,
  sufijo: marca.sufijo,
  descriptor: marca.descriptor,
};

function rellenar<T>(nodo: T): T {
  if (typeof nodo === "string") {
    return nodo.replace(/\{(marca|nombre|sufijo|descriptor)\}/g, (_, k: string) => valores[k] ?? "") as T;
  }
  if (Array.isArray(nodo)) return nodo.map((n) => rellenar(n)) as T;
  if (nodo && typeof nodo === "object") {
    return Object.fromEntries(Object.entries(nodo).map(([k, v]) => [k, rellenar(v)])) as T;
  }
  return nodo;
}

const cache = new Map<Idioma, Mensajes>();
export function mensajes(idioma: string): Mensajes {
  const id = (idiomas as readonly string[]).includes(idioma) ? (idioma as Idioma) : idiomaPorDefecto;
  let m = cache.get(id);
  if (!m) {
    m = rellenar(catalogo[id]);
    cache.set(id, m);
  }
  return m;
}

export { marca };

// Ruta con prefijo de idioma. Las direcciones no contienen el nombre de la marca.
export function ruta(idioma: string, camino = ""): string {
  const limpio = camino.replace(/^\/+|\/+$/g, "");
  return limpio ? `/${idioma}/${limpio}/` : `/${idioma}/`;
}
