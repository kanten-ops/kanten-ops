#!/usr/bin/env node
// Genera public/og.png (1200x630), la imagen social propia del sitio, con el logotipo inverso de la
// identidad de marca (docs/presentacion/identidad/assets/svg/logotipo-inverso.svg) y dos líneas de
// texto. Sin imágenes de terceros. Necesita Playwright con Chromium (no es dependencia del sitio) y las
// tipografías de public/fuentes (se crean con `npm run marca`). Se ejecuta a mano, solo cuando cambie la
// marca o el texto:  node scripts/generar-og.mjs
// El logotipo lleva el nombre dibujado: si el nombre cambia, hay que volver a generarla.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { SITIO } from "./salida.mjs";

function cargarPlaywright() {
  try {
    return createRequire(import.meta.url)("playwright");
  } catch {
    const global = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
    return createRequire(join(global, "noop.js"))("playwright");
  }
}
const { chromium } = cargarPlaywright();

const logo = readFileSync(join(SITIO, "..", "docs", "presentacion", "identidad", "assets", "svg", "logotipo-inverso.svg"), "utf8");
const marca = JSON.parse(readFileSync(join(SITIO, "src", "generado", "marca.json"), "utf8"));
const fuentes = pathToFileURL(join(SITIO, "public", "fuentes")).href;
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Inter";font-weight:400;src:url("${fuentes}/inter-400.woff2") format("woff2")}
@font-face{font-family:"Inter";font-weight:600;src:url("${fuentes}/inter-600.woff2") format("woff2")}
html,body{margin:0}
body{width:1200px;height:630px;background:#0C1A1E;color:#EAF0F0;font-family:Inter,system-ui,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 90px;box-sizing:border-box;gap:44px;}
svg{width:640px;height:auto;display:block}
p{margin:0}.d{font-size:44px;line-height:1.25;font-weight:600;max-width:900px}
.e{font-size:30px;color:#7FD0C6;font-weight:400}
</style><body>${logo.replace(/ width="[^"]+" height="[^"]+"/, "")}<p class="d">Fichaje, cuadrantes, nómina y partes de visita</p><p class="e">Control horario y partes de trabajo para equipos de campo · Gratis hasta 5 trabajadores</p></body>`;

const dir = mkdtempSync(join(tmpdir(), "og-"));
const archivo = join(dir, "og.html");
writeFileSync(archivo, html);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(archivo).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(SITIO, "public", "og.png"), type: "png" });
} finally {
  await browser.close();
}
console.log("public/og.png generada (1200x630).");
