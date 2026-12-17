#!/usr/bin/env node
// Genera las imágenes de producto del sitio a partir de las maquetas propias del repositorio
// (docs/diseno_paneles/maquetas/*.svg). Cada SVG se dibuja en Chromium con la tipografía Inter del
// sistema, se recorta la franja de título «Maqueta NN · …» y se guarda en AVIF y WebP a dos anchos en
// public/img/producto/. No se ejecuta en la compilación: las imágenes resultantes quedan en el
// repositorio. Uso: npm run capturas (necesita Playwright con Chromium, igual que npm run test:e2e;
// sharp ya está en node_modules como dependencia opcional de Next y solo se usa aquí, al generar).
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const MAQUETAS = join(SITIO, "..", "docs", "diseno_paneles", "maquetas");
const DESTINO = join(SITIO, "public", "img", "producto");
const require = createRequire(import.meta.url);
function cargar(nombre) {
  for (const base of [SITIO, ...(process.env.NODE_PATH ?? "").split(":").filter(Boolean), "/opt/node-tools/node_modules"]) {
    try { return require(require.resolve(nombre, { paths: [base] })); } catch { /* siguiente */ }
  }
  throw new Error(`No se encuentra ${nombre}`);
}
const { chromium } = cargar("playwright");
const sharp = cargar("sharp");

// origen, nombre de salida y recorte en unidades del viewBox (x, y, ancho, alto). Todas las maquetas
// miden 960 de ancho y llevan una franja de título de 26 de alto, que se quita.
export const VISTAS = [
  ["maqueta_02_L1_supervisor", "presencia-panel", [0, 26, 960, 600]],
  ["maqueta_03_L1_movil_operario", "presencia-movil", [0, 26, 960, 600]],
  ["maqueta_04_L2_rondas", "rondas-panel", [0, 26, 960, 600]],
  ["maqueta_05_L3_ordenes", "ordenes-panel", [0, 26, 960, 600]],
  ["maqueta_06_L4_turnos", "turnos-panel", [0, 26, 960, 600]],
  ["maqueta_07_L5_visitantes", "visitantes-panel", [0, 26, 960, 600]],
  ["maqueta_08_L6_seguridad", "seguridad-panel", [0, 26, 960, 600]],
];
const ANCHOS = [1920, 960];

mkdirSync(DESTINO, { recursive: true });
const navegador = await chromium.launch();
try {
  const ctx = await navegador.newContext({ viewport: { width: 960, height: 700 }, deviceScaleFactor: 2 });
  const pagina = await ctx.newPage();
  pagina.setDefaultTimeout(20000);
  const manifiesto = {};
  for (const [origen, salida, [x, y, w, h]] of VISTAS) {
    const svg = readFileSync(join(MAQUETAS, `${origen}.svg`), "utf8");
    const alto = Number(/viewBox="0 0 960 ([\d.]+)"/.exec(svg)?.[1] ?? 626);
    await pagina.setContent(`<!doctype html><html><body style="margin:0;background:#fff"><div style="width:960px;height:${alto}px">${svg.replace("<svg ", `<svg width="960" height="${alto}" `)}</div></body></html>`);
    await pagina.evaluate(() => document.fonts.ready);
    const png = await pagina.screenshot({ clip: { x, y, width: w, height: Math.min(h, alto - y) }, type: "png" });
    for (const ancho of ANCHOS) {
      // AVIF es el formato principal (la mitad de peso con el texto nítido) y WebP el de reserva.
      const base = sharp(png).resize({ width: ancho });
      const formatos = { avif: base.clone().avif({ quality: 50, effort: 7, chromaSubsampling: "4:4:4" }), webp: base.clone().webp({ quality: 72, effort: 6 }) };
      for (const [ext, tuberia] of Object.entries(formatos)) {
        const archivo = `${salida}-${ancho}.${ext}`;
        writeFileSync(join(DESTINO, archivo), await tuberia.toBuffer());
        console.log(`${archivo.padEnd(32)} ${(statSync(join(DESTINO, archivo)).size / 1024).toFixed(1)} KB`);
      }
    }
    manifiesto[salida] = { origen: `docs/diseno_paneles/maquetas/${origen}.svg`, ancho: w * 2, alto: Math.min(h, alto - y) * 2 };
  }
  writeFileSync(join(DESTINO, "origen.json"), JSON.stringify(manifiesto, null, 2) + "\n");
} finally {
  await navegador.close();
}
