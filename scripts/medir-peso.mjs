#!/usr/bin/env node
// Mide el JavaScript que descarga cada ruta de la compilación de producción (.next) y el total de la exportación
// estática (out-app). Uso: node scripts/medir-peso.mjs [ruta ...]   (rutas como /consola/pausas).
// «Primera carga» de una ruta = scripts de arranque de Next (rootMainFiles y polyfills) más los fragmentos de los
// componentes de cliente que usan su página y sus marcos, sin duplicados. Se informa en bytes planos y comprimidos con gzip.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import vm from "node:vm";

const RAIZ = process.cwd();
const cache = new Map();
function tam(ruta) {
  const c = cache.get(ruta);
  if (c) return c;
  const b = readFileSync(ruta);
  const r = { plano: b.length, gzip: gzipSync(b).length };
  cache.set(ruta, r);
  return r;
}
function sumar(ficheros) {
  let plano = 0, gzip = 0;
  for (const f of ficheros) { const t = tam(join(RAIZ, ".next", f)); plano += t.plano; gzip += t.gzip; }
  return { plano, gzip, n: ficheros.size };
}
function recorrer(dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) recorrer(p, acc); else acc.push(p);
  }
  return acc;
}
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

export function fragmentosDeRuta(ruta) {
  const manifiesto = join(RAIZ, ".next/server/app", ruta, "page_client-reference-manifest.js");
  if (!existsSync(manifiesto)) return null;
  const g = {};
  vm.runInNewContext(readFileSync(manifiesto, "utf8"), { globalThis: g });
  const m = g.__RSC_MANIFEST[`${ruta}/page`];
  const build = JSON.parse(readFileSync(join(RAIZ, ".next/build-manifest.json"), "utf8"));
  const f = new Set([...build.rootMainFiles, ...build.polyfillFiles]);
  for (const mod of Object.values(m.clientModules)) for (const c of mod.chunks ?? []) if (typeof c === "string" && c.endsWith(".js")) f.add(c.replace(/^\/_next\//, "").replace(/\?.*$/, ""));
  return f;
}

const rutas = process.argv.slice(2);
if (existsSync(join(RAIZ, ".next/static/chunks"))) {
  const todos = recorrer(join(RAIZ, ".next/static/chunks")).filter((p) => p.endsWith(".js"));
  let plano = 0, gzip = 0;
  for (const p of todos) { const t = tam(p); plano += t.plano; gzip += t.gzip; }
  console.log(`PWA .next/static/chunks: ${todos.length} archivos JS, ${kb(plano)} planos, ${kb(gzip)} con gzip`);
  for (const r of rutas) {
    const f = fragmentosDeRuta(r);
    if (!f) { console.log(`  ${r}: sin manifiesto`); continue; }
    const s = sumar(f);
    console.log(`  ${r}: ${s.n} fragmentos, ${kb(s.plano)} planos, ${kb(s.gzip)} con gzip`);
  }
}
const salida = join(RAIZ, "out-app");
if (existsSync(salida) && statSync(salida).isDirectory()) {
  const js = recorrer(join(salida, "_next")).filter((p) => p.endsWith(".js"));
  const css = recorrer(join(salida, "_next")).filter((p) => p.endsWith(".css"));
  const t = (l) => l.reduce((a, p) => { const b = readFileSync(p); return [a[0] + b.length, a[1] + gzipSync(b).length]; }, [0, 0]);
  const [jp, jg] = t(js), [cp, cg] = t(css);
  const todo = recorrer(salida).reduce((a, p) => a + statSync(p).size, 0);
  console.log(`Aplicación empaquetada out-app: ${js.length} archivos JS, ${kb(jp)} planos, ${kb(jg)} con gzip; CSS ${kb(cp)} planos, ${kb(cg)} con gzip; carpeta completa ${(todo / 1048576).toFixed(2)} MB`);
}
if (existsSync(join(RAIZ, ".next/static/css"))) {
  const css = recorrer(join(RAIZ, ".next/static/css")).filter((p) => p.endsWith(".css"));
  const [p, g] = css.reduce((a, f) => { const b = readFileSync(f); return [a[0] + b.length, a[1] + gzipSync(b).length]; }, [0, 0]);
  console.log(`PWA CSS: ${css.length} archivos, ${kb(p)} planos, ${kb(g)} con gzip`);
}
