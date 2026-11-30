#!/usr/bin/env node
// Mide el peso de cada página exportada: HTML más los scripts, hojas de estilo y tipografías que
// referencia, en bruto y comprimido con gzip (lo que suele transferir un alojamiento estático).
// Presupuesto propuesto en PLAN_SITIO_WEB.md 8.2: menos de 200 KB transferidos por página sin
// contar tipografías. Falla si una página lo supera.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { PAGINAS } from "./paginas.mjs";

const OUT = join(fileURLToPath(new URL("..", import.meta.url)), "node_modules", ".cache", "sitio-estatico");
const PRESUPUESTO_KB = 200;
const kb = (n) => (n / 1024).toFixed(1);

const fuentes = ["inter-400", "inter-600", "space-grotesk-500", "space-grotesk-700"].reduce(
  (s, f) => s + readFileSync(join(OUT, "fuentes", `${f}.woff2`)).length,
  0,
);
let fallo = false;
console.log(`${"Página".padEnd(32)} ${"HTML gz".padStart(8)} ${"JS+CSS gz".padStart(10)} ${"Total gz".padStart(9)} ${"Bruto".padStart(8)}  (KB)`);
for (const p of PAGINAS) {
  const html = readFileSync(join(OUT, p, "index.html"));
  const refs = new Set([...html.toString().matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]));
  let bruto = html.length;
  let gzRec = 0;
  for (const r of refs) {
    const f = join(OUT, r);
    if (!existsSync(f)) continue;
    const b = readFileSync(f);
    bruto += b.length;
    gzRec += gzipSync(b).length;
  }
  const gzHtml = gzipSync(html).length;
  const total = gzHtml + gzRec;
  if (total / 1024 > PRESUPUESTO_KB) fallo = true;
  console.log(`${p.padEnd(32)} ${kb(gzHtml).padStart(8)} ${kb(gzRec).padStart(10)} ${kb(total).padStart(9)} ${kb(bruto).padStart(8)}`);
}
console.log(`Tipografías (WOFF2, se cargan una vez y se reutilizan): ${kb(fuentes)} KB.`);
if (fallo) {
  console.error(`FALLO: alguna página supera el presupuesto de ${PRESUPUESTO_KB} KB comprimidos sin tipografías.`);
  process.exit(1);
}
console.log(`OK: todas las páginas por debajo de ${PRESUPUESTO_KB} KB comprimidos sin tipografías.`);
