#!/usr/bin/env node
// Auditoría del paquete de navegador de exceljs (dist/exceljs.min.js): qué módulos entran de verdad en el
// empaquetado (los lee del mapa de código fuente que acompaña al archivo), de qué paquete son, qué versión
// y licencia declara cada uno y si trae su texto de licencia. Falla si algún paquete no declara una
// licencia permisiva conocida o si no se encuentra su licencia. Uso: node scripts/auditar-exceljs.mjs [--md]
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const raiz = dirname(require.resolve("exceljs/package.json"));
const mapa = JSON.parse(readFileSync(join(raiz, "dist/exceljs.min.js.map"), "utf8"));
const PERMISIVAS = /^(\(MIT AND BSD-3-Clause\)|MIT|ISC|BSD-2-Clause|BSD-3-Clause|Apache-2\.0|0BSD|Unlicense|CC0-1\.0|Zlib|\(MIT AND Zlib\)|\(MIT OR GPL-3\.0-or-later\)|MIT AND Zlib)$/;
const modulos = new Map(); // paquete -> nº de archivos
const propios = [];
for (const origen of mapa.sources) {
  const limpio = origen.replace(/^webpack:\/\//, "");
  const m = limpio.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/g);
  if (m) {
    const ultimo = m[m.length - 1].replace("node_modules/", "");
    modulos.set(ultimo, (modulos.get(ultimo) ?? 0) + 1);
  } else propios.push(limpio);
}
// Los polyfills de browserify (crypto, stream, buffer…) y core-js se compilaron DENTRO del archivo al
// publicar exceljs: no están instalados. Su licencia se toma del registro de npm, en la versión más
// reciente publicada antes que exceljs 4.4.0. El resultado se guarda para poder repetir sin red.
const CACHE = join(dirname(new URL(import.meta.url).pathname), "exceljs-auditoria.json");
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
const npm = (...a) => execFileSync("npm", ["view", ...a, "--json"], { encoding: "utf8", timeout: 60000 }).trim();
let fechaExcel = null;
function delRegistro(nombre) {
  if (cache[nombre]) return cache[nombre];
  try {
    fechaExcel ??= JSON.parse(npm("exceljs", "time"))["4.4.0"];
    const tiempos = JSON.parse(npm(nombre, "time"));
    const version = Object.entries(tiempos).filter(([v, t]) => /^\d+\.\d+\.\d+$/.test(v) && t <= fechaExcel).sort((a, b) => (a[1] < b[1] ? 1 : -1))[0]?.[0];
    if (!version) return null;
    const lic = JSON.parse(npm(`${nombre}@${version}`, "license"));
    cache[nombre] = { version, licencia: typeof lic === "string" ? lic : String(lic?.type ?? "?") };
    return cache[nombre];
  } catch {
    return null;
  }
}
function ubicar(nombre) {
  for (const base of [join(raiz, "node_modules", nombre), join(raiz, "..", nombre), join(raiz, "..", "..", "node_modules", nombre)]) {
    if (existsSync(join(base, "package.json"))) return base;
  }
  return null;
}
const filas = [];
let fallos = 0;
for (const [nombre, n] of [...modulos].sort((a, b) => a[0].localeCompare(b[0]))) {
  const dir = ubicar(nombre);
  let version = "?", licencia = "?", archivoLic = "no";
  if (!dir) {
    const r = delRegistro(nombre);
    if (r) { version = r.version; licencia = r.licencia; archivoLic = "(compilado dentro del archivo; licencia según el registro de npm)"; }
  }
  if (dir) {
    const pj = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    version = pj.version;
    licencia = typeof pj.license === "string" ? pj.license : pj.license?.type ?? (pj.licenses ? pj.licenses.map((l) => l.type).join(" OR ") : "?");
    archivoLic = readdirSync(dir).find((f) => /^(licen[sc]e|copying)/i.test(f)) ?? "(solo en package.json)";
  }
  const ok = licencia !== "?" && PERMISIVAS.test(licencia);
  if (!ok) fallos++;
  filas.push({ nombre, version, licencia, archivoLic, n, ok });
}
// Paquetes que viajan DENTRO de otro ya empaquetado (jszip lleva su propio dist con pako, lie, etc.):
// no salen en el mapa porque están precompilados. Se comprueban por la lista de dependencias de jszip.
const dentro = [];
const jszip = ubicar("jszip");
if (jszip) {
  const pj = JSON.parse(readFileSync(join(jszip, "package.json"), "utf8"));
  for (const d of Object.keys(pj.dependencies ?? {})) {
    const dir = ubicar(d) ?? (existsSync(join(jszip, "node_modules", d, "package.json")) ? join(jszip, "node_modules", d) : null);
    const p = dir ? JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) : null;
    dentro.push({ nombre: d, version: p?.version ?? "?", licencia: p?.license ?? "?", ok: Boolean(p && PERMISIVAS.test(String(p.license))) });
  }
}
const excepciones = (() => { try { return JSON.parse(readFileSync("scripts/license-exceptions.json", "utf8")); } catch { return {}; } })();
const md = process.argv.includes("--md");
if (md) {
  console.log(`exceljs ${JSON.parse(readFileSync(join(raiz, "package.json"), "utf8")).version} (MIT) · dist/exceljs.min.js · ${mapa.sources.length} módulos de origen\n`);
  console.log("| Paquete | Versión | Licencia | Archivo de licencia | Módulos |\n|---|---|---|---|---|");
  for (const f of filas) console.log(`| ${f.nombre} | ${f.version} | ${f.licencia} | ${f.archivoLic} | ${f.n} |`);
  console.log(`| (propios de exceljs) | | MIT | LICENSE | ${propios.length} |`);
  if (dentro.length) { console.log("\nPrecompilados dentro de jszip:"); for (const d of dentro) console.log(`- ${d.nombre} ${d.version}: ${d.licencia}`); }
} else {
  for (const f of filas) console.log(`${f.ok ? "ok   " : "FALLA"} ${f.nombre}@${f.version} ${f.licencia} [${f.archivoLic}] ${f.n}`);
  for (const d of dentro) console.log(`${d.ok ? "ok   " : "FALLA"} (dentro de jszip) ${d.nombre}@${d.version} ${d.licencia}`);
  console.log(`\n${filas.length} paquetes ajenos + ${propios.length} módulos propios de exceljs; ${fallos + dentro.filter((d) => !d.ok).length} sin licencia permisiva verificada.`);
}
void excepciones;
writeFileSync(CACHE, JSON.stringify(cache, null, 1) + "\n");
process.exit(fallos + dentro.filter((d) => !d.ok).length === 0 ? 0 : 1);
