#!/usr/bin/env node
// Busca términos vigilados en todo el HTML exportado (y en las cargas .txt de React que acompañan
// a cada página). Falla si aparece alguno. Reglas: docs/PLAN_SITIO_WEB.md, sección 3, y encargo E1.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { OUT, PUBLICO, SITIO } from "./salida.mjs";

// Competidores: el sitio solo los nombra en la comparativa de precios, que cita listas públicas con su
// fuente y su fecha. En cualquier otra página no pueden aparecer.
export const COMPETIDORES = [
  "fichap", "bizneo", "sesame", "factorial", "connecteam", "skello", "woffu", "mycontrolhr", "kenjo", "tamigo",
  "shiftbase", "lapsowork", "trowel", "trackingtime", "checkingplan", "nubhora", "vigilant", "kronjop", "jibble",
];
export const PAGINA_COMPARATIVA = /(^|[/\\])comparativa([/\\]|\.)/;

export const VIGILADOS = [
  // Lenguaje sobre evidencia y cumplimiento que el sitio no puede afirmar.
  "inmutable", "infalsificable", "a prueba de fraude", "a prueba de manipulación", "sin fraude",
  "certificado", "certificada", "homologado", "homologada", "cumple el rgpd", "cumple la ley", "cumple el reglamento",
  "iso 27001", "con validez legal", "garantiza el cumplimiento", "le garantiza", "marca registrada", "®", "™",
  "líder del mercado", "ya confían", "el único", "nadie ofrece",
  // La web pública no se divulga a sí misma lo que está pendiente o sin probar (regla del propietario, 19-12-2026): eso va a
  // pendientes internos (docs/pendientes/CAVEATS_RETIRADOS_DEL_SITIO.md), no al público.
  "en desarrollo", "todavía no", "aún no", "en curso", "planificado", "por definir", "no probado", "sin probar",
];

// Textos que dependen del modo. En el prototipo privado no puede faltar nada de lo que sigue; en modo
// público no puede quedar ningún resto del prototipo privado ni de la maqueta del formulario.
export const PROHIBIDOS_PUBLICO = ["prototipo privado", "sin indexar", "noindex", "en esta maqueta no se envía nada", "x-robots-tag"];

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

export function buscarModoPublico(texto) {
  const t = textoBuscable(texto);
  return PROHIBIDOS_PUBLICO.filter((v) => t.includes(v));
}

export function buscar(texto, conCompetidores = true) {
  const t = textoBuscable(texto);
  return [...VIGILADOS, ...(conCompetidores ? COMPETIDORES : [])].filter((v) => {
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
    const texto = readFileSync(f, "utf8");
    for (const v of buscar(texto, !PAGINA_COMPARATIVA.test(relative(OUT, f)))) fallos.push(`${relative(SITIO, f)}: «${v}»`);
    if (PUBLICO && !/(^|[/\\])(404(\.html|[/\\])|_not-found)/.test(relative(OUT, f))) for (const v of buscarModoPublico(texto)) fallos.push(`${relative(SITIO, f)}: resto del prototipo privado «${v}»`);
  }
  console.log(`Términos vigilados (${PUBLICO ? "modo público" : "prototipo privado"}): ${VIGILADOS.length + COMPETIDORES.length} términos en ${lista.length} archivos.`);
  if (fallos.length) {
    console.error(`FALLO: ${fallos.length} coincidencia(s).`);
    for (const f of fallos) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log("OK: ningún término vigilado en el sitio exportado.");
}
