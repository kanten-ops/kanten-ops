#!/usr/bin/env node
// Prueba de extremo a extremo del prototipo exportado, con Playwright (instalado en el entorno, no
// es dependencia del sitio). Comprueba:
//   1. Ninguna petición sale a un dominio que no sea el propio.
//   2. No hay enlaces internos rotos ni anclas que no existan.
//   3. Cada página tiene lang, un solo h1, noindex y título propio; no hay cookies ni almacenamiento.
//   4. El formulario valida en el navegador y no envía nada.
//   5. La maqueta del fichaje cambia de entrada a salida y respeta el modo sin red.
//   6. El menú móvil y los desplegables funcionan con teclado.
//   7. No hay desplazamiento horizontal a 390 px.
// Hace capturas a 390 y 1280 px (deviceScaleFactor 1) en el directorio de capturas.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { crearServidor } from "./servir.mjs";
import { PAGINAS } from "./paginas.mjs";

// Playwright no es dependencia del sitio: se usa el instalado en el equipo (NODE_PATH o global).
function cargarPlaywright() {
  try {
    return createRequire(import.meta.url)("playwright");
  } catch {
    const global = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
    return createRequire(join(global, "noop.js"))("playwright");
  }
}
const { chromium } = cargarPlaywright();

const CAPTURAS =
  process.env.CAPTURAS_DIR ?? "/tmp/claude-0/-home-user-kanten-ops/9b90d00b-00c9-567b-9183-e03940b9713c/scratchpad/sitio";
const SIN_CAPTURAS = process.env.SIN_CAPTURAS === "1";
mkdirSync(CAPTURAS, { recursive: true });

const fallos = [];
const fallo = (m) => {
  fallos.push(m);
  console.error(`  ✗ ${m}`);
};
const ok = (m) => console.log(`  ✓ ${m}`);

const servidor = crearServidor();
await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
const { port } = servidor.address();
const BASE = `http://127.0.0.1:${port}`;
const PROPIO = new URL(BASE).host;

const browser = await chromium.launch();
const externas = [];

async function contexto(ancho, alto) {
  const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1 });
  ctx.on("request", (req) => {
    const u = new URL(req.url());
    if (!["data:", "blob:"].includes(u.protocol) && u.host !== PROPIO) externas.push(`${req.url()} (desde ${req.frame()?.url() ?? "?"})`);
  });
  return ctx;
}

const nombreArchivo = (p) => (p.replace(/^\/es\/?/, "").replace(/\/$/, "").replace(/\//g, "_") || "inicio");

try {
  // ---------- Recorrido por páginas: escritorio ----------
  console.log("Páginas a 1280 px");
  const ctxE = await contexto(1280, 800);
  const enlaces = new Set();
  for (const ruta of PAGINAS) {
    const page = await ctxE.newPage();
    const resp = await page.goto(BASE + ruta, { waitUntil: "networkidle" });
    if (resp?.status() !== 200) fallo(`${ruta}: estado ${resp?.status()}`);
    const info = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      h1: document.querySelectorAll("h1").length,
      robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
      titulo: document.title,
      cookies: document.cookie,
      almacen: localStorage.length + sessionStorage.length,
      sinAlt: [...document.querySelectorAll("img")].filter((i) => !i.hasAttribute("alt")).length,
      sinEtiqueta: [...document.querySelectorAll("input, select, textarea")].filter((el) => {
        if (el.type === "hidden") return false;
        const id = el.id;
        return !(id && document.querySelector(`label[for="${id}"]`)) && !el.closest("label") && !el.getAttribute("aria-label");
      }).length,
      hrefs: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
      ids: [...document.querySelectorAll("[id]")].map((e) => e.id),
    }));
    if (info.lang !== "es") fallo(`${ruta}: lang=${info.lang}`);
    if (info.h1 !== 1) fallo(`${ruta}: ${info.h1} elementos h1`);
    if (!/noindex/.test(info.robots)) fallo(`${ruta}: falta noindex`);
    if (!info.titulo) fallo(`${ruta}: sin título`);
    if (info.cookies) fallo(`${ruta}: hay cookies (${info.cookies})`);
    if (info.almacen) fallo(`${ruta}: guarda datos en el almacenamiento del navegador`);
    if (info.sinAlt) fallo(`${ruta}: ${info.sinAlt} imágenes sin alt`);
    if (info.sinEtiqueta) fallo(`${ruta}: ${info.sinEtiqueta} campos sin etiqueta`);
    for (const h of info.hrefs) {
      if (h.startsWith("#")) {
        if (h.length > 1 && !info.ids.includes(h.slice(1))) fallo(`${ruta}: ancla rota ${h}`);
      } else {
        const u = new URL(h, BASE + ruta);
        if (u.host === PROPIO) enlaces.add(u.pathname + u.hash);
        else fallo(`${ruta}: enlace externo ${h}`);
      }
    }
    if (!SIN_CAPTURAS) await page.screenshot({ path: join(CAPTURAS, `1280_${nombreArchivo(ruta)}.png`), fullPage: true });
    await page.close();
  }
  ok(`${PAGINAS.length} páginas cargadas con lang, h1 único, noindex, sin cookies ni almacenamiento`);

  // ---------- Enlaces internos y anclas ----------
  const ctxL = await browser.newContext();
  const cacheIds = new Map();
  for (const e of enlaces) {
    const [camino, ancla] = e.split("#");
    const r = await ctxL.request.get(BASE + camino, { maxRedirects: 0 });
    if (r.status() !== 200) {
      fallo(`enlace interno roto: ${e} (${r.status()})`);
      continue;
    }
    if (ancla) {
      if (!cacheIds.has(camino)) cacheIds.set(camino, await r.text());
      if (!new RegExp(`id="${ancla}"`).test(cacheIds.get(camino))) fallo(`ancla inexistente: ${e}`);
    }
  }
  await ctxL.close();
  ok(`${enlaces.size} enlaces internos distintos comprobados`);

  // ---------- Desplegables del menú con teclado ----------
  const pm = await ctxE.newPage();
  await pm.goto(BASE + "/es/", { waitUntil: "networkidle" });
  const boton = pm.locator("#boton-producto");
  await boton.focus();
  await pm.keyboard.press("Enter");
  if ((await boton.getAttribute("aria-expanded")) !== "true") fallo("el desplegable Producto no se abre con Enter");
  if (!(await pm.locator("#panel-producto").isVisible())) fallo("el panel Producto no es visible");
  if (!SIN_CAPTURAS) await pm.screenshot({ path: join(CAPTURAS, "1280_menu_producto.png") });
  await pm.keyboard.press("Escape");
  if ((await boton.getAttribute("aria-expanded")) !== "false") fallo("Escape no cierra el desplegable");
  const focoVisible = await pm.evaluate(() => {
    const a = document.activeElement;
    return a ? getComputedStyle(a).outlineStyle !== "none" : false;
  });
  if (!focoVisible) fallo("el foco del teclado no es visible en el botón del menú");
  ok("desplegables con teclado (Enter, Escape) y foco visible");

  // ---------- Maqueta del fichaje ----------
  const fichar = pm.locator(".boton-fichar");
  if (!(await fichar.innerText()).includes("entrada")) fallo("la maqueta no empieza en «Fichar entrada»");
  await fichar.click();
  if (!(await fichar.innerText()).includes("salida")) fallo("la maqueta no cambia a «Fichar salida»");
  const recibo1 = await pm.locator(".recibo").innerText();
  if (!/Guardado en tu móvil, enviado a las \d\d:\d\d/.test(recibo1)) fallo(`recibo inesperado con red: ${recibo1}`);
  if (!/[A-Z0-9]{2}-[A-Z0-9]{4}/.test(recibo1)) fallo("el recibo no muestra el código corto");
  await pm.locator(".interruptor").click();
  if ((await pm.locator(".chip-red").innerText()) !== "Sin red") fallo("el conmutador no pasa a «Sin red»");
  await fichar.click();
  const recibo2 = await pm.locator(".recibo").innerText();
  if (!/pendiente de envío/.test(recibo2)) fallo(`sin red el recibo debería quedar pendiente: ${recibo2}`);
  await pm.locator(".interruptor").click();
  const recibo3 = await pm.locator(".recibo").innerText();
  if (!/enviado a las \d\d:\d\d/.test(recibo3)) fallo(`al volver la red el recibo debería indicar el envío: ${recibo3}`);
  if (!(await pm.locator(".rotulo-maqueta").first().innerText()).toLowerCase().includes("maqueta ilustrativa")) fallo("falta el rótulo «Maqueta ilustrativa»");
  ok("maqueta: entrada → salida, sin red → pendiente, vuelve la red → enviado, código corto y rótulo");
  await pm.close();

  // ---------- Formulario: valida y no envía ----------
  const pf = await ctxE.newPage();
  const peticionesForm = [];
  let vigilar = false;
  pf.on("request", (r) => {
    if (vigilar || !["GET", "HEAD"].includes(r.method())) peticionesForm.push(`${r.method()} ${r.url()}`);
  });
  await pf.goto(BASE + "/es/pilotos/", { waitUntil: "networkidle" });
  const antes = pf.url();
  await pf.getByRole("button", { name: "Enviar solicitud" }).click();
  const resumen = pf.locator('[data-prueba="resumen-errores"]');
  if (!(await resumen.isVisible())) fallo("enviar vacío no muestra el resumen de errores");
  const invalidos = await pf.locator('[aria-invalid="true"]').count();
  if (invalidos < 6) fallo(`se esperaban al menos 6 campos marcados como inválidos, hay ${invalidos}`);
  const focoEnResumen = await pf
    .waitForFunction(() => document.activeElement?.getAttribute("data-prueba") === "resumen-errores", null, { timeout: 3000 })
    .then(() => true, () => false);
  if (!focoEnResumen) fallo("el foco no va al resumen de errores");
  if (!SIN_CAPTURAS) await pf.locator('[data-prueba="formulario"]').screenshot({ path: join(CAPTURAS, "1280_formulario_errores.png") });
  await pf.fill("#campo-nombre", "Persona Ficticia");
  await pf.fill("#campo-correo", "persona@gmail.com");
  await pf.fill("#campo-empresa", "Limpiezas de Ejemplo");
  await pf.selectOption("#campo-sector", { index: 1 });
  await pf.selectOption("#campo-centros", { index: 3 });
  await pf.check("#campo-privacidad");
  await pf.getByRole("button", { name: "Enviar solicitud" }).click();
  if (!(await pf.locator("#error-correo").innerText()).includes("profesional")) fallo("no rechaza un correo de servicio gratuito");
  await pf.fill("#campo-correo", "persona@empresa-ficticia.es");
  vigilar = true; // desde aquí, cualquier petición del navegador cuenta como un envío
  await pf.getByRole("button", { name: "Enviar solicitud" }).click();
  const exito = pf.locator('[data-prueba="exito"]');
  if (!(await exito.isVisible())) fallo("un formulario válido no muestra la confirmación");
  else if (!(await exito.innerText()).includes("En esta maqueta no se envía nada")) fallo("la confirmación no dice que no se envía nada");
  await pf.waitForTimeout(300);
  if (peticionesForm.length) fallo(`el formulario hizo peticiones: ${peticionesForm.join(", ")}`);
  if (pf.url() !== antes) fallo("el formulario navegó a otra dirección");
  if (!SIN_CAPTURAS) await exito.screenshot({ path: join(CAPTURAS, "1280_formulario_exito.png") });
  ok("formulario: errores accesibles, correo profesional, confirmación «no se envía nada», cero peticiones");
  await pf.close();
  await ctxE.close();

  // ---------- Móvil: 390 px ----------
  console.log("Páginas a 390 px");
  const ctxM = await contexto(390, 844);
  for (const ruta of PAGINAS) {
    const page = await ctxM.newPage();
    await page.goto(BASE + ruta, { waitUntil: "networkidle" });
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (desborde > 0) {
      const culpables = await page.evaluate(() =>
        [...document.querySelectorAll("body *")]
          .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .slice(0, 5)
          .map((e) => `${e.tagName.toLowerCase()}.${e.className}`),
      );
      fallo(`${ruta}: desplazamiento horizontal de ${desborde}px a 390 px (${culpables.join(", ")})`);
    }
    if (!SIN_CAPTURAS) await page.screenshot({ path: join(CAPTURAS, `390_${nombreArchivo(ruta)}.png`), fullPage: true });
    await page.close();
  }
  const pmv = await ctxM.newPage();
  await pmv.goto(BASE + "/es/", { waitUntil: "networkidle" });
  const bm = pmv.locator(".boton-menu");
  await bm.focus();
  await pmv.keyboard.press("Enter");
  if ((await bm.getAttribute("aria-expanded")) !== "true" || !(await pmv.locator("#menu-movil").isVisible())) fallo("el menú móvil no se abre con teclado");
  await pmv.locator("#menu-movil summary").first().click();
  if (!SIN_CAPTURAS) await pmv.screenshot({ path: join(CAPTURAS, "390_menu_movil.png") });
  await pmv.keyboard.press("Escape");
  if (await pmv.locator("#menu-movil").isVisible()) fallo("Escape no cierra el menú móvil");
  ok("390 px sin desplazamiento horizontal y menú móvil accesible");
  await pmv.close();
  await ctxM.close();

  // ---------- Movimiento reducido ----------
  const ctxR = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const pr = await ctxR.newPage();
  await pr.goto(BASE + "/es/", { waitUntil: "networkidle" });
  const dur = await pr.evaluate(() => getComputedStyle(document.querySelector(".boton-fichar")).transitionDuration);
  if (!/^0\.00001s|^1e-05s|^0s/.test(dur.split(",")[0].trim())) fallo(`con movimiento reducido la transición dura ${dur}`);
  ok("prefers-reduced-motion anula transiciones");
  await ctxR.close();

  // ---------- Peticiones externas ----------
  if (externas.length) for (const e of new Set(externas)) fallo(`petición a un dominio de terceros: ${e}`);
  else ok("cero peticiones a dominios de terceros");
} finally {
  await browser.close();
  servidor.close();
}

if (!SIN_CAPTURAS) console.log(`\nCapturas en ${CAPTURAS}`);
if (fallos.length) {
  console.error(`\nFALLO: ${fallos.length} comprobación(es) no superada(s).`);
  process.exit(1);
}
console.log("\nOK: todas las comprobaciones de extremo a extremo superadas.");
