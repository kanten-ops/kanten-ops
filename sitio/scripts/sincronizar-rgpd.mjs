#!/usr/bin/env node
// Copia las plantillas RGPD de docs/plantillas_rgpd a los datos del sitio y a public/, con las
// adaptaciones de redacción del sitio (ver ADAPTACIONES). Uso: node scripts/sincronizar-rgpd.mjs
// El sitio publica las copias; la fuente de verdad sigue siendo docs/plantillas_rgpd. No se ejecuta
// en la compilación porque docs/ puede no estar en el entorno de despliegue.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const ORIGEN = join(SITIO, "..", "docs", "plantillas_rgpd");
const DATOS = join(SITIO, "src", "datos", "rgpd");
const PUBLICO = join(SITIO, "public", "plantillas-rgpd");

// Adaptaciones de redacción: el sitio dice «datos de ejemplo» y no usa palabras que el vigilante de términos rechaza.
export const ADAPTACIONES = [
  [/Datos ficticios/g, "Datos de ejemplo"],
  [/datos ficticios/g, "datos de ejemplo"],
  [/\b(registro|libro) inmutable/g, "$1 de solo inserción"],
  [/un certificado escrito/g, "una constancia escrita"],
  [/\bCertificado\b/g, "Constancia"],
];
export const adaptar = (t) => ADAPTACIONES.reduce((s, [re, por]) => s.replace(re, por), t);
// En los datos del sitio el nombre de la marca va como marcador {marca} (una prueba prohíbe escribirlo a mano);
// src/lib/rgpd.ts lo rellena al compilar. Las descargas de public/ llevan el nombre tal cual.
export const conMarcador = (t) => adaptar(t).replace(/OpskrOn/g, "{marca}");

function sincronizar() {
  mkdirSync(DATOS, { recursive: true });
  mkdirSync(PUBLICO, { recursive: true });
  let n = 0;
  for (const f of readdirSync(ORIGEN)) {
    const crudo = readFileSync(join(ORIGEN, f), "utf8");
    if (f === "indice.json") {
      JSON.parse(crudo);
      writeFileSync(join(DATOS, f), conMarcador(crudo));
    } else if (f.endsWith(".md")) {
      writeFileSync(join(DATOS, f), conMarcador(crudo));
      writeFileSync(join(PUBLICO, f), adaptar(crudo));
    } else if (f.endsWith(".html")) {
      writeFileSync(join(PUBLICO, f), adaptar(crudo));
    } else {
      copyFileSync(join(ORIGEN, f), join(DATOS, f));
    }
    n++;
  }
  console.log(`Plantillas RGPD sincronizadas: ${n} archivos.`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) sincronizar();
