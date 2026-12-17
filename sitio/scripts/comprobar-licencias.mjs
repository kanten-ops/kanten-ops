#!/usr/bin/env node
// Comprueba la licencia de cada paquete instalado en sitio/node_modules (directos y transitivos),
// leyendo el campo license de su package.json. Criterio de D-045: permisivas libres; LGPL y MPL solo
// como dependencia sin modificar y con excepción escrita; AGPL, GPL, SSPL y BSL prohibidas.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const PERMITIDAS = new Set(["MIT", "ISC", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "BlueOak-1.0.0", "CC0-1.0", "Unlicense", "Python-2.0"]);
// Excepciones escritas, con su motivo. Las tipografías OFL las aprobó tokens.json (SIL OFL 1.1).
const EXCEPCIONES = [
  { paquete: /^@fontsource\//, licencia: "OFL-1.1", motivo: "Tipografías Inter, Space Grotesk y Space Mono, SIL OFL 1.1 (las dos primeras según tokens.json; Space Mono se añadió en el rediseño del sitio). Se sirven desde el propio sitio sin modificar." },
  { paquete: /^@img\/sharp-libvips/, licencia: /LGPL-3\.0/, motivo: "Binarios opcionales de sharp para el servidor de Next. El sitio exportado no los usa ni los envía." },
  { paquete: /^@img\/sharp-wasm32$/, licencia: /LGPL-3\.0/, motivo: "Variante WebAssembly opcional de sharp, mismo uso que libvips." },
  { paquete: /^axe-core$/, licencia: "MPL-2.0", motivo: "Lo usa eslint-plugin-jsx-a11y. Solo desarrollo, sin modificar, no se publica." },
  { paquete: /^caniuse-lite$/, licencia: "CC-BY-4.0", motivo: "Datos de navegadores leídos al compilar. No se envían al navegador." },
];
const PROHIBIDA = /\b(AGPL|SSPL|GPL|BUSL|BSL)/i;

function paquetes(dir, salida = new Map()) {
  if (!existsSync(dir)) return salida;
  for (const n of readdirSync(dir)) {
    if (n.startsWith(".")) continue;
    const p = join(dir, n);
    if (n.startsWith("@")) { paquetes(p, salida); continue; }
    const pj = join(p, "package.json");
    if (existsSync(pj)) {
      const j = JSON.parse(readFileSync(pj, "utf8"));
      if (j.name) {
        let lic = j.license ?? (Array.isArray(j.licenses) ? j.licenses.map((l) => l.type ?? l).join(" AND ") : null);
        if (lic && typeof lic === "object") lic = lic.type;
        salida.set(`${j.name}@${j.version}`, { nombre: j.name, lic });
      }
      paquetes(join(p, "node_modules"), salida);
    }
  }
  return salida;
}

const aceptable = (lic) =>
  lic
    .replace(/[()]/g, " ")
    .split(/\s+OR\s+/i)
    .some((alt) => alt.split(/\s+AND\s+/i).every((t) => PERMITIDAS.has(t.trim())));

const todos = paquetes(join(SITIO, "node_modules"));
const fallos = [];
let conExcepcion = 0;
for (const [id, { nombre, lic }] of todos) {
  if (!lic) { fallos.push(`${id}: sin licencia declarada`); continue; }
  if (aceptable(lic)) continue;
  const ex = EXCEPCIONES.find((e) => e.paquete.test(nombre) && (typeof e.licencia === "string" ? e.licencia === lic : e.licencia.test(lic)));
  if (ex) { conExcepcion++; continue; }
  fallos.push(`${id}: ${lic}${PROHIBIDA.test(lic) && !/LGPL/i.test(lic) ? " (PROHIBIDA)" : ""}`);
}
console.log(`Licencias comprobadas: ${todos.size} paquetes, ${conExcepcion} con excepción escrita.`);
if (fallos.length) {
  console.error(`FALLO: ${fallos.length} paquete(s) sin licencia permitida:`);
  for (const f of fallos) console.error(`  - ${f}`);
  process.exit(1);
}
console.log("OK: todas las licencias son permisivas o tienen excepción escrita.");
