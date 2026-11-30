#!/usr/bin/env node
// Busca términos vigilados en todo el HTML exportado (y en las cargas .txt de React que acompañan
// a cada página). Falla si aparece alguno. Reglas: docs/PLAN_SITIO_WEB.md, sección 3, y encargo E1.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(SITIO, "node_modules", ".cache", "sitio-estatico");

export const VIGILADOS = [
  // Lenguaje sobre evidencia y cumplimiento que el sitio no puede afirmar.
  "inmutable", "infalsificable", "a prueba de fraude", "a prueba de manipulación", "sin fraude",
  "certificado", "certificada", "homologado", "homologada", "cumple el rgpd", "cumple la ley", "cumple el reglamento",
  "iso 27001", "con validez legal", "garantiza el cumplimiento", "le garantiza", "marca registrada", "®", "™",
  "líder del mercado", "ya confían", "el único", "nadie ofrece",
  // Competidores: el sitio no los nombra.
  "fichap", "bizneo", "sesame", "factorial", "connecteam", "skello", "woffu", "mycontrolhr", "kenjo", "tamigo",
  "shiftbase", "lapsowork", "trowel", "trackingtime", "checkingplan", "nubhora", "vigilant",
];

function archivos(dir) {
  const r = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) r.push(...archivos(p));
    else if (/\.(html|txt)$/.test(n) && !p.includes(`${join("_next", "static")}`) && !/[/\\](cache|server|types|diagnostics)[/\\]/.test(relative(OUT, p).replace(/^/, "/"))) r.push(p);
  }
  return r;
}

// Texto visible y atributos, sin el código de los scripts de Next (que no es contenido).
export function textoBuscable(html) {
  return html
    .replace(/<script\b[^>]*src=[^>]*><\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .toLowerCase();
}

export function buscar(texto) {
  const t = textoBuscable(texto);
  return VIGILADOS.filter((v) => {
    const e = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(/^[\p{L}]/u.test(v) ? `(?<![\\p{L}])${e}(?![\\p{L}])` : e, "u").test(t);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const lista = archivos(OUT);
  if (!lista.some((f) => f.endsWith(".html"))) {
    console.error("No hay HTML exportado. Ejecuta antes: npm run build");
    process.exit(2);
  }
  const fallos = [];
  for (const f of lista) {
    for (const v of buscar(readFileSync(f, "utf8"))) fallos.push(`${relative(SITIO, f)}: «${v}»`);
  }
  console.log(`Términos vigilados: ${VIGILADOS.length} términos en ${lista.length} archivos.`);
  if (fallos.length) {
    console.error(`FALLO: ${fallos.length} coincidencia(s).`);
    for (const f of fallos) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log("OK: ningún término vigilado en el sitio exportado.");
}
