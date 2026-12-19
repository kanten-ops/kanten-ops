// Páginas de detalle del sitio (producto, modelos de captura y servicios). Cada página es un archivo
// JSON en src/datos/paginas/<tipo>/<id>.json con esta forma. El texto sale de lo que el producto hace
// de verdad: cada afirmación se contrasta con el código, con docs/ALCANCE_COMPLETO.md o con las
// decisiones registradas. Lo que aún no funciona se rotula con `estado`, nunca se presenta como hecho.
import { marca } from "./i18n";
import { TODAS } from "../datos/paginas/indice";

export type Estado = "disponible" | "en-desarrollo" | "planificado";

export type PaginaDetalle = {
  id: string;
  tipo: "producto" | "captura" | "servicio";
  /** Plan mínimo que incluye el módulo (solo producto): Esencial, Profesional o Completo. */
  plan?: string;
  /** Nombre corto para menús, migas y tarjetas. */
  titulo: string;
  /** Título de la pestaña y descripción para buscadores. */
  meta: { titulo: string; descripcion: string };
  /** Palabra clave de la página en el h1, con una promesa concreta. */
  h1: string;
  /** Una o dos frases bajo el h1. */
  promesa: string;
  /** De tres a cuatro hechos con cifra o dato verificable del producto (no resultados de clientes). */
  hechos: { valor: string; etiqueta: string }[];
  /** Situación de partida que resuelve (sin inventar casos). */
  problema: { titulo: string; texto: string };
  /** Cómo funciona, de tres a cinco pasos. */
  pasos: { titulo: string; texto: string }[];
  /** Qué incluye: de cuatro a seis componentes. `estado` solo si no es «disponible». */
  componentes: { titulo: string; texto: string; estado?: Estado }[];
  /** Qué ve y qué hace cada rol (operario, supervisor, administrador, cliente final...). */
  roles: { rol: string; texto: string }[];
  /** Con qué otros módulos o servicios se combina y qué se gana al hacerlo. */
  composiciones: { con: string; texto: string }[];
  /** Cómo se hace sin el producto y cómo se hace con él. Describe procesos, nunca a competidores. */
  comparacion: { aspecto: string; antes: string; ahora: string }[];
  /** Recomendaciones y buenas prácticas de uso, de tres a cinco. */
  guias: { titulo: string; texto: string }[];
  /** Qué ocurre sin red (obligatorio cuando aplique al módulo). */
  sinRed?: string;
  /** Lo que el módulo no hace, dicho con claridad. */
  limites: string[];
  /** De cinco a siete preguntas propias de esta página. */
  faq: { p: string; r: string }[];
  /** Ids de otras páginas (con su carpeta: «producto/cuadrantes») para el bloque «Sigue leyendo». */
  relacionados: string[];
  /** Enlaces a recursos del sitio que no son páginas de detalle (por ejemplo las plantillas RGPD). `href` va sin idioma. */
  recursos?: { titulo: string; texto: string; href: string }[];
  /** Capturas de datos ficticios ya preparadas (ver src/datos/imagenes.json). */
  imagen?: { nombre: string; alt: string };
  movil?: { nombre: string; alt: string };
  /** Vídeo corto de ambiente (generado con IA y rotulado como tal). */
  video?: { src: string; poster: string; alt: string; pie: string };
  /** Maqueta interactiva con datos ficticios que se muestra en la página (de momento solo «fichaje»). */
  maqueta?: "fichaje";
  /** Bloque propio de la página (de momento solo «hardware»: instalación en varias sedes con su calculadora). Ver src/componentes/HardwareBloque.tsx. */
  bloque?: "hardware";
  /** La página habla de precios de instalación o de hardware sin citar un artículo de la lista: lleva igualmente la nota de precios. */
  notaHardware?: boolean;
  /** Informe interactivo con datos de ejemplo (solo «rentabilidad» de momento). Ver src/componentes/Informe.tsx. */
  informe?: import("../componentes/Informe").TextosInforme;
  /** Archivos del repositorio que respaldan el texto. No se publica. */
  _fuentes: string[];
};

export const carpetas: Record<PaginaDetalle["tipo"], string> = { producto: "producto", captura: "captura", servicio: "servicios" };

// Sustituye {marca} y {nombre} en todo el árbol, como hace mensajes() con messages/es.json.
function rellenar<T>(n: T): T {
  if (typeof n === "string") return n.replace(/\{marca\}/g, marca.completo).replace(/\{nombre\}/g, marca.nombre) as T;
  if (Array.isArray(n)) return n.map((x) => rellenar(x)) as T;
  if (n && typeof n === "object") return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, rellenar(v)])) as T;
  return n;
}
const cache = new Map<string, PaginaDetalle>();
export function pagina(tipo: PaginaDetalle["tipo"], id: string): PaginaDetalle | undefined {
  const k = `${tipo}/${id}`;
  const crudo = TODAS[k];
  if (!crudo) return undefined;
  let p = cache.get(k);
  if (!p) cache.set(k, (p = rellenar(crudo)));
  return p;
}
export function ids(tipo: PaginaDetalle["tipo"]): string[] {
  return Object.keys(TODAS)
    .filter((k) => k.startsWith(`${tipo}/`))
    .map((k) => k.slice(tipo.length + 1));
}
