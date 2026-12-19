// Plantillas RGPD publicadas en el sitio. Los datos salen de src/datos/rgpd (copia de docs/plantillas_rgpd
// hecha con scripts/sincronizar-rgpd.mjs) y se leen al compilar: el sitio es una exportación estática.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import crudo from "../datos/rgpd/indice.json" with { type: "json" };
import { marca } from "./i18n";
import { seccionesMd } from "./md";

// Los datos guardan el nombre de la marca como {marca}; aquí se rellena igual que los textos de messages/.
function rellenar<T>(n: T): T {
  if (typeof n === "string") return n.replace(/\{marca\}/g, marca.completo) as T;
  if (Array.isArray(n)) return n.map((x) => rellenar(x)) as T;
  if (n && typeof n === "object") return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, rellenar(v)])) as T;
  return n;
}
const indice = rellenar(crudo);

export type DocumentoRgpd = (typeof indice.documentos)[number];
export type FuenteRgpd = (typeof indice.fuentes)[number];
export const datosRgpd = indice;
export const documentosRgpd: DocumentoRgpd[] = [...indice.documentos].sort((a, b) => a.orden - b.orden);

export const idsRgpd = (): string[] => documentosRgpd.map((d) => d.id);
export const documentoRgpd = (id: string): DocumentoRgpd | undefined => documentosRgpd.find((d) => d.id === id);
export const fuentesDe = (d: DocumentoRgpd): FuenteRgpd[] =>
  d.fuentes.map((f) => indice.fuentes.find((x) => x.id === f)).filter((x): x is FuenteRgpd => Boolean(x));

/** Descargas públicas: el mismo archivo en .html (imprimible) y en .md, bajo /plantillas-rgpd/. */
export const descargasRgpd = (d: DocumentoRgpd) => ({ html: `/plantillas-rgpd/${d.archivo_html}`, md: `/plantillas-rgpd/${d.archivo_md}` });

const RAIZ = join(process.cwd(), "src", "datos", "rgpd");
const cache = new Map<string, ReturnType<typeof seccionesMd>>();
/** Contenido del documento dividido en secciones de nivel 2 (Cómo usar, Campos, Modelo, Ejemplo rellenado, etc.). */
export function contenidoRgpd(d: DocumentoRgpd) {
  let c = cache.get(d.id);
  if (!c) cache.set(d.id, (c = seccionesMd(readFileSync(join(RAIZ, d.archivo_md), "utf8").replace(/\{marca\}/g, marca.completo))));
  return c;
}
