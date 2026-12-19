#!/usr/bin/env node
// Prueba de extremo a extremo del sitio exportado, con Playwright (instalado en el entorno, no es
// dependencia del sitio). Corre en los dos modos según OPS_PUBLICO (y OPS_CONTACTO en el público):
//   OPS_PUBLICO sin definir   modo privado: el mismo sitio, con noindex y robots.txt que prohíbe indexar.
//   OPS_PUBLICO=1             modo público: sin noindex, robots.txt y sitemap.xml, metadatos Open Graph.
//   En ambos, el formulario de demo abre un mailto (con OPS_CONTACTO) o avisa de que el correo
//   todavía no está disponible (sin él).
// Comprueba en ambos:
//   1. Ninguna petición sale a un dominio que no sea el propio.
//   2. No hay enlaces internos rotos ni anclas que no existan.
//   3. Cada página tiene lang, un solo h1 y título propio; no hay cookies ni almacenamiento.
//   4. El formulario valida en el navegador y no envía nada por red.
//   5. La maqueta del fichaje cambia de entrada a salida y respeta el modo sin red.
//   6. El menú móvil y los desplegables funcionan con teclado.
//   7. No hay desplazamiento horizontal a 390 px.
// Hace capturas a 390 y 1280 px (deviceScaleFactor 1) en el directorio de capturas.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { crearServidor } from "./servir.mjs";
import { PAGINAS, CAMINOS } from "./paginas.mjs";
import { CONTACTO, OUT, PUBLICO } from "./salida.mjs";
import { existsSync, readFileSync } from "node:fs";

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

const CAPTURAS = process.env.CAPTURAS_DIR ?? join(tmpdir(), "ops-sitio-capturas");
const SIN_CAPTURAS = process.env.SIN_CAPTURAS === "1";
mkdirSync(CAPTURAS, { recursive: true });
const MODO = PUBLICO ? `público (${CONTACTO ? "con contacto" : "sin contacto"})` : "modo privado (noindex)";
const URL_PRUEBA = (process.env.OPS_URL_SITIO ?? "").replace(/\/+$/, "") || "https://prueba.invalid";
const EXTERNOS_PERMITIDOS = new Set(["app.opskron.com", "kronjop.com", "www.sesamehr.es", "www.jibble.io"]); // acceso a la app y fuentes de la comparativa
const marcaCompleta = JSON.parse(readFileSync(new URL("../src/generado/marca.json", import.meta.url), "utf8")).completo;
if (!existsSync(OUT)) {
  console.error(`No hay exportación en ${OUT}. Compila antes en este modo.`);
  process.exit(2);
}
console.log(`Modo de la prueba: ${MODO}`);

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
    if (!["data:", "blob:", "mailto:"].includes(u.protocol) && u.host !== PROPIO) externas.push(`${req.url()} (desde ${req.frame()?.url() ?? "?"})`);
  });
  return ctx;
}

const nombreArchivo = (p) => (p.replace(/^\/es\/?/, "").replace(/\/$/, "").replace(/\//g, "_") || "inicio");

try {
  // ---------- Recorrido por páginas: escritorio ----------
  console.log("Páginas a 1280 px");
  const ctxE = await contexto(1280, 800);
  const enlaces = new Set();
  const descripciones = new Map();
  const CON_MAQUETA = ["/es/"];
  for (const ruta of PAGINAS) {
    const page = await ctxE.newPage();
    const resp = await page.goto(BASE + ruta, { waitUntil: "networkidle" });
    if (resp?.status() !== 200) fallo(`${ruta}: estado ${resp?.status()}`);
    const info = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      h1: document.querySelectorAll("h1").length,
      robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
      titulo: document.title,
      descripcion: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
      canonica: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
      alternativas: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => `${l.getAttribute("hreflang")}=${l.getAttribute("href")}`),
      og: Object.fromEntries([...document.querySelectorAll('meta[property^="og:"]')].map((m) => [m.getAttribute("property"), m.getAttribute("content")])),
      twitter: Object.fromEntries([...document.querySelectorAll('meta[name^="twitter:"]')].map((m) => [m.getAttribute("name"), m.getAttribute("content")])),
      texto: document.body.innerText,
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((x) => x.textContent ?? ""),
      mailtos: document.querySelectorAll('a[href^="mailto:"]').length,
      cookies: document.cookie,
      almacen: localStorage.length + sessionStorage.length,
      sinDimensiones: [...document.querySelectorAll("main img")].filter((i) => !i.getAttribute("width") || !i.getAttribute("height")).length,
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
    if (!info.titulo) fallo(`${ruta}: sin título`);
    if (info.titulo.length > 60) fallo(`${ruta}: título de ${info.titulo.length} caracteres (máximo 60)`);
    if (info.descripcion.length < 60 || info.descripcion.length > 165) fallo(`${ruta}: descripción de ${info.descripcion.length} caracteres (entre 60 y 165)`);
    if (/provisional|en construcción|prototipo|piloto|sin indexar/i.test(info.texto)) fallo(`${ruta}: queda un texto de prototipo, piloto o construcción`);
    if (info.sinDimensiones) fallo(`${ruta}: ${info.sinDimensiones} imágenes sin width y height (saltos de diseño)`);
    if (resp?.headers()["x-robots-tag"] && PUBLICO) fallo(`${ruta}: el servidor envía X-Robots-Tag en modo público`);
    if (PUBLICO) {
      if (/noindex|nofollow/i.test(info.robots)) fallo(`${ruta}: noindex en modo público (${info.robots})`);
      if (ruta === "/es/preguntas-frecuentes/" && !info.ld.some((x) => x.includes("FAQPage"))) fallo(`${ruta}: falta el dato estructurado FAQPage`);
      if (ruta === "/es/precios/" && !info.ld.some((x) => x.includes("UnitPriceSpecification") && x.includes("5.20"))) fallo(`${ruta}: faltan los precios en datos estructurados`);
      if (ruta !== "/es/" && !info.ld.some((x) => x.includes("BreadcrumbList"))) fallo(`${ruta}: faltan las migas estructuradas`);
      if (ruta === "/es/" && !info.ld.some((x) => x.includes("Organization"))) fallo(`${ruta}: falta Organization`);
      for (const x of info.ld) { try { JSON.parse(x); } catch { fallo(`${ruta}: JSON-LD inválido`); } }
      if (!info.descripcion || info.descripcion.length < 40) fallo(`${ruta}: descripción propia ausente o muy corta`);
      descripciones.set(info.descripcion, [...(descripciones.get(info.descripcion) ?? []), ruta]);
      const esperada = `${ruta}`;
      if (info.canonica !== `${URL_PRUEBA}${esperada}`) fallo(`${ruta}: canónica ${info.canonica}`);
      if (!info.alternativas.includes(`es=${URL_PRUEBA}${esperada}`) || !info.alternativas.includes(`x-default=${URL_PRUEBA}${esperada}`)) fallo(`${ruta}: faltan alternativas de idioma (${info.alternativas.join(", ")})`);
      if (info.og["og:url"] !== `${URL_PRUEBA}${esperada}` || !info.og["og:title"] || info.og["og:description"] !== info.descripcion || info.og["og:type"] !== "website") fallo(`${ruta}: Open Graph incompleto ${JSON.stringify(info.og)}`);
      if (info.og["og:image"] !== `${URL_PRUEBA}/og.png` || !info.og["og:image:alt"]) fallo(`${ruta}: og:image propia ausente (${info.og["og:image"]})`);
      if (info.twitter["twitter:card"] !== "summary_large_image" || info.twitter["twitter:image"] !== `${URL_PRUEBA}/og.png`) fallo(`${ruta}: tarjeta social incompleta ${JSON.stringify(info.twitter)}`);
    } else {
      if (!/noindex/.test(info.robots)) fallo(`${ruta}: falta noindex`);
      if (info.canonica || Object.keys(info.og).length) fallo(`${ruta}: el prototipo privado no debe llevar canónica ni Open Graph`);
    }
    const minusculas = info.texto.toLowerCase();
    if (CON_MAQUETA.includes(ruta) && !minusculas.includes("demo interactiva")) fallo(`${ruta}: falta el rótulo «Demo interactiva»`);
    if (ruta === "/es/precios/" && (!minusculas.includes("sin iva") || !minusculas.includes("1,49") || !minusculas.includes("3,20") || !minusculas.includes("5,20") || !minusculas.includes("hasta 5 trabajadores"))) fallo(`${ruta}: faltan los precios aprobados o la nota «sin IVA»`);
    if (ruta === "/es/comparativa/" && !/consultado el 17 de diciembre de 2026/i.test(info.texto)) fallo(`${ruta}: la comparativa no indica la fecha de consulta`);
    if (info.mailtos) fallo(`${ruta}: hay enlaces mailto: antes de enviar el formulario`);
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
        else if (!EXTERNOS_PERMITIDOS.has(u.host)) fallo(`${ruta}: enlace externo ${h}`);
      }
    }
    if (!SIN_CAPTURAS) await page.screenshot({ path: join(CAPTURAS, `1280_${nombreArchivo(ruta)}.png`), fullPage: true });
    await page.close();
  }
  for (const [d, rutas] of descripciones) if (rutas.length > 1) fallo(`descripción repetida en ${rutas.join(", ")}: ${d}`);
  ok(
    PUBLICO
      ? `${PAGINAS.length} páginas: sin noindex, sin rótulos de prototipo, descripción, canónica, alternativas, Open Graph y tarjeta social propios`
      : `${PAGINAS.length} páginas cargadas con lang, h1 único y noindex, sin cookies ni almacenamiento`,
  );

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

  // ---------- Indexación: robots.txt, sitemap.xml, raíz e imagen social ----------
  const ctxI = await browser.newContext();
  const pedir = (p) => ctxI.request.get(BASE + p, { maxRedirects: 0 });
  const robotsR = await pedir("/robots.txt");
  const robotsT = await robotsR.text();
  const sitemapR = await pedir("/sitemap.xml");
  const raizR = await pedir("/");
  const raizT = await raizR.text();
  if (PUBLICO) {
    if (robotsR.status() !== 200 || !/^Allow: \/$/m.test(robotsT) || /^Disallow: *\/ *$/m.test(robotsT)) fallo(`robots.txt no permite indexar:\n${robotsT}`);
    if (!robotsT.split("\n").includes(`Sitemap: ${URL_PRUEBA}/sitemap.xml`)) fallo("robots.txt no apunta al sitemap.xml");
    if (sitemapR.status() !== 200 || !/xml/.test(sitemapR.headers()["content-type"] ?? "")) fallo(`sitemap.xml: estado ${sitemapR.status()}`);
    const xml = await sitemapR.text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const esperadas = PAGINAS.map((p) => `${URL_PRUEBA}${p}`);
    if (locs.length !== esperadas.length || esperadas.some((u) => !locs.includes(u)) || new Set(locs).size !== locs.length) fallo(`el sitemap no lista exactamente las ${esperadas.length} páginas: ${locs.length} (${locs.join(", ")})`);
    for (const c of CAMINOS) {
      const u = `${URL_PRUEBA}/es/${c}`;
      if (!xml.includes(`hreflang="es" href="${u}"`) || !xml.includes(`hreflang="x-default" href="${u}"`)) fallo(`el sitemap no da las alternativas de ${u}`);
    }
    for (const p of PAGINAS) if ((await pedir(p)).status() !== 200) fallo(`la página del sitemap ${p} no carga`);
    if (/noindex/i.test(raizT) || !raizT.includes(marcaCompleta)) fallo("la página de la raíz lleva noindex o no tiene título");
    const og = await pedir("/og.png");
    const bytes = await og.body();
    const png = bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
    if (og.status() !== 200 || !png || bytes.readUInt32BE(16) !== 1200 || bytes.readUInt32BE(20) !== 630) fallo("og.png no es un PNG de 1200x630");
    for (const r of [robotsR, sitemapR, raizR, og]) if (r.headers()["x-robots-tag"]) fallo(`${r.url()} envía X-Robots-Tag en modo público`);
    ok("público: robots.txt permite indexar y apunta al sitemap, sitemap con todas las páginas y alternativas, raíz sin noindex, og.png propia 1200x630");
  } else {
    if (!/^Disallow: *\/ *$/m.test(robotsT)) fallo("robots.txt del prototipo privado debe prohibir indexar");
    if (sitemapR.status() === 200) fallo("el prototipo privado no debe publicar sitemap.xml");
    if (!/noindex/.test(raizT)) fallo("la raíz del prototipo privado debe llevar noindex");
    ok("privado: robots.txt prohíbe indexar, sin sitemap, raíz con noindex");
  }
  await ctxI.close();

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
  if (!(await pm.locator(".rotulo-maqueta").first().innerText()).toLowerCase().includes("demo interactiva")) fallo("falta el rótulo «Demo interactiva»");
  ok("maqueta: entrada → salida, sin red → pendiente, vuelve la red → enviado, código corto y rótulo");
  await pm.close();

  // ---------- Formulario ----------
  const pf = await ctxE.newPage();
  const peticionesForm = [];
  let vigilar = false;
  pf.on("request", (r) => {
    if (vigilar || !["GET", "HEAD"].includes(r.method())) peticionesForm.push(`${r.method()} ${r.url()}`);
  });
  await pf.goto(BASE + "/es/demo/", { waitUntil: "networkidle" });
  const antes = pf.url();
  const BOTON = "Abrir mi correo";
  if (!CONTACTO) {
    // Sin OPS_CONTACTO: aviso visible, botón desactivado y ningún mailto en la página.
    const aviso = pf.locator('[data-prueba="contacto-pendiente"]');
    if (!(await aviso.isVisible()) || !(await aviso.innerText()).includes("El correo de contacto todavía no está disponible")) fallo("falta el aviso de contacto no disponible");
    if (!(await pf.getByRole("button", { name: BOTON }).isDisabled())) fallo("el botón no está desactivado sin canal de contacto");
    await pf.locator("#campo-nombre").fill("Persona Ficticia");
    await pf.locator("#campo-nombre").press("Enter"); // intentar enviar con el teclado
    await pf.waitForTimeout(300);
    if (await pf.locator('[data-prueba="correo-listo"], [data-prueba="exito"]').count()) fallo("sin canal de contacto el formulario no debe dar por enviado nada");
    if (await pf.locator('a[href^="mailto:"]').count()) fallo("hay un mailto: sin contacto configurado");
    if (!SIN_CAPTURAS) await pf.locator('[data-prueba="formulario"]').screenshot({ path: join(CAPTURAS, "1280_formulario_sin_contacto.png") });
    ok("sin contacto: aviso de contacto no disponible, botón desactivado, sin mailto");
  } else {
    await pf.getByRole("button", { name: BOTON }).click();
    const resumen = pf.locator('[data-prueba="resumen-errores"]');
    if (!(await resumen.isVisible())) fallo("enviar vacío no muestra el resumen de errores");
    const invalidos = await pf.locator('[aria-invalid="true"]').count();
    if (invalidos < 5) fallo(`se esperaban al menos 5 campos marcados como inválidos, hay ${invalidos}`);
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
    await pf.fill("#campo-mensaje", "Primera línea\nSegunda línea & más");
    await pf.check("#campo-privacidad");
    vigilar = true; // desde aquí, cualquier petición del navegador cuenta como un envío
    await pf.getByRole("button", { name: BOTON }).click();
    if ((await pf.locator("#error-correo").count()) > 0) fallo("rechaza un correo personal: cualquiera puede contratar (D-093)");
    {
      const listo = pf.locator('[data-prueba="correo-listo"]');
      if (!(await listo.isVisible())) fallo("un formulario válido no muestra el correo preparado");
      else {
        const href = (await pf.locator('[data-prueba="enlace-mailto"]').getAttribute("href")) ?? "";
        if (!href.startsWith(`mailto:${CONTACTO}?subject=`)) fallo(`el enlace no es un mailto: a ${CONTACTO}: ${href}`);
        const [cabecera, cuerpoCod] = href.split("&body=");
        const asunto = decodeURIComponent(cabecera.split("?subject=")[1] ?? "");
        const cuerpo = decodeURIComponent(cuerpoCod ?? "");
        if (!asunto.includes("Limpiezas de Ejemplo")) fallo(`el asunto no lleva la empresa: ${asunto}`);
        for (const x of ["Nombre: Persona Ficticia", "Correo: persona@gmail.com", "Empresa: Limpiezas de Ejemplo", "Sector: ", "Trabajadores: ", "Primera línea", "Segunda línea & más"]) {
          if (!cuerpo.includes(x)) fallo(`el cuerpo del mailto no incluye «${x}»`);
        }
        if ((await pf.locator('[data-prueba="direccion-contacto"]').innerText()) !== CONTACTO) fallo("la dirección de contacto visible no es la configurada");
        const textoListo = await listo.innerText();
        if (!/copia el mensaje/.test(textoListo)) fallo("falta el aviso de qué hacer si no se abre el correo");
        if (/no se envía nada/i.test(textoListo)) fallo("el modo público no debe decir «no se envía nada»");
        if (!SIN_CAPTURAS) await listo.screenshot({ path: join(CAPTURAS, "1280_formulario_correo.png") });
      }
      const aviso = pf.locator('[data-prueba="aviso-privacidad-correo"]');
      if (await aviso.count()) fallo("el aviso del formulario debería haber dado paso al correo preparado");
    }
    await pf.waitForTimeout(300);
    const sospechosas = peticionesForm.filter((p) => !/\bmailto:/.test(p));
    if (sospechosas.length) fallo(`el formulario hizo peticiones: ${sospechosas.join(", ")}`);
    if (pf.url() !== antes) fallo("el formulario navegó a otra dirección");
    ok("formulario: errores accesibles, correo profesional, mailto con asunto y cuerpo, cero peticiones");
  }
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

  // ---------- Demo «Construye tu demo» (/es/probar/) ----------
  console.log("Demo de /es/probar/");
  const ctxP = await contexto(1280, 900);
  const pp = await ctxP.newPage();
  await pp.goto(BASE + "/es/probar/", { waitUntil: "networkidle" });
  const kpi = async (etiqueta) => Number(((await pp.locator(".pr-kpis > div", { hasText: etiqueta }).locator("dd").innerText()).match(/^\d+/) ?? ["NaN"])[0]);
  const filas = () => pp.locator(".pr-feed .pr-fila").count();
  // La acción principal de cabecera y portada es «Probar ahora» y apunta a /probar.
  const cabeceraProbar = pp.locator(".cabecera-acciones a.btn-primario");
  if (!/Probar ahora/.test(await cabeceraProbar.innerText()) || !(await cabeceraProbar.getAttribute("href"))?.endsWith("/es/probar/")) fallo("la cabecera no tiene «Probar ahora» como acción principal hacia /es/probar/");
  const alta = await pp.locator(".cabecera-acciones a.btn-secundario").getAttribute("href");
  if (!/app\.opskron\.com\/alta$/.test(alta ?? "")) fallo(`«Empezar gratis» de la cabecera no lleva al alta: ${alta}`);
  // Datos y precio en el estado inicial.
  const sectorInicial = await pp.locator(".pr-sector[aria-pressed='true']").innerText();
  const sedesInicial = await pp.locator(".pr-sedes tbody th").allInnerTexts();
  if (!sedesInicial.length || (await filas()) < 3) fallo("la demo no arranca con datos de ejemplo");
  const presentes0 = await kpi("Presentes ahora");
  const fichajes0 = await kpi("Fichajes de hoy");
  // En vivo: sin tocar nada entran fichajes.
  await pp.waitForTimeout(3300);
  if ((await kpi("Fichajes de hoy")) <= fichajes0) fallo("el panel no recibe fichajes en vivo");
  await pp.getByRole("button", { name: "Pausar" }).click();
  const congelado = await kpi("Fichajes de hoy");
  await pp.waitForTimeout(3000);
  if ((await kpi("Fichajes de hoy")) !== congelado) fallo("«Pausar» no detiene los fichajes en vivo");
  // Fichar entrada y salida con teclado y ratón.
  const fichajesAntes = await kpi("Fichajes de hoy");
  const presentesAntes = await kpi("Presentes ahora");
  const botonFichar = pp.locator(".pr-fichar");
  await botonFichar.focus();
  await pp.keyboard.press("Enter");
  if (!/Fichar salida/.test(await botonFichar.innerText())) fallo("fichar entrada no cambia el botón a «Fichar salida»");
  if ((await kpi("Fichajes de hoy")) !== fichajesAntes + 1) fallo("fichar entrada no añade un evento");
  if ((await kpi("Presentes ahora")) !== presentesAntes + 1) fallo("fichar entrada no suma un presente");
  if (!/Tú/.test(await pp.locator(".pr-feed .pr-fila").first().innerText()) || !/Entrada/.test(await pp.locator(".pr-feed .pr-fila").first().innerText())) fallo("el evento de entrada no aparece el primero de la lista");
  const pendientes0 = await pp.locator(".pr-horas-kpis > div", { hasText: "Pendientes" }).locator("dd").innerText();
  await botonFichar.click();
  if (!/Fichar entrada/.test(await botonFichar.innerText())) fallo("fichar salida no devuelve el botón a «Fichar entrada»");
  if ((await kpi("Fichajes de hoy")) !== fichajesAntes + 2) fallo("fichar salida no añade un evento");
  const pendientes1 = await pp.locator(".pr-horas-kpis > div", { hasText: "Pendientes" }).locator("dd").innerText();
  if (pendientes0 === pendientes1) fallo("tras fichar la salida no aparecen horas por aprobar");
  if (!/Hoy/.test(await pp.locator(".pr-horas li").first().innerText())) fallo("la jornada fichada no aparece la primera entre las horas por aprobar");
  // Aprobar horas cambia los totales.
  const aprobadas0 = await pp.locator(".pr-horas-kpis > div", { hasText: "Aprobadas" }).locator("dd").innerText();
  await pp.locator(".pr-horas li").first().getByRole("button", { name: /Aprobar/ }).click();
  const aprobadas1 = await pp.locator(".pr-horas-kpis > div", { hasText: "Aprobadas" }).locator("dd").innerText();
  const pendientes2 = await pp.locator(".pr-horas-kpis > div", { hasText: "Pendientes" }).locator("dd").innerText();
  if (aprobadas0 === aprobadas1 || pendientes1 === pendientes2) fallo("aprobar horas no cambia los totales");
  await pp.getByRole("button", { name: "Aprobar todas" }).click();
  if (!(await pp.getByRole("button", { name: "Aprobar todas" }).isDisabled()) || !/^0\b/.test(await pp.locator(".pr-horas-kpis > div", { hasText: "Pendientes" }).locator("dd").innerText())) fallo("«Aprobar todas» no deja las horas pendientes a cero");
  // Cambiar de actividad cambia los datos y los módulos.
  await pp.getByRole("button", { name: "Vigilancia", exact: true }).click();
  const sedesVigilancia = await pp.locator(".pr-sedes tbody th").allInnerTexts();
  if (sedesVigilancia.join("|") === sedesInicial.join("|")) fallo("cambiar de actividad no cambia las sedes de ejemplo");
  if (!sedesVigilancia.some((x) => /^Nave/.test(x))) fallo(`las sedes de vigilancia no corresponden a la actividad: ${sedesVigilancia}`);
  if (!(await pp.getByRole("heading", { name: "Ronda del día" }).isVisible())) fallo("con vigilancia debe verse la ronda del día");
  await pp.locator(".pr-ronda li").first().waitFor();
  const hechos0 = await pp.locator(".pr-ronda li[data-hecho='1']").count();
  await pp.locator(".pr-ronda li[data-hecho='0']").first().getByRole("button").click();
  if ((await pp.locator(".pr-ronda li[data-hecho='1']").count()) !== hechos0 + 1) fallo("marcar un punto de la ronda no lo da por hecho");
  // Módulos y precio: añadir rentabilidad sube el plan a Completo, aparece el informe y el enlace de alta lleva plan y módulos.
  await pp.getByRole("button", { name: "Limpieza", exact: true }).click();
  if (!(await pp.getByRole("heading", { name: "Cuadrante de la semana" }).isVisible())) fallo("con limpieza debe verse el cuadrante");
  const huecos0 = Number(await pp.locator(".pr-tarjeta-cabeza .pr-contador b").first().innerText());
  await pp.locator(".pr-fila-huecos button").first().click();
  if (Number(await pp.locator(".pr-tarjeta-cabeza .pr-contador b").first().innerText()) !== huecos0 - 1) fallo("cubrir un hueco no baja el contador");
  const resumen = pp.locator(".pr-resumen").first();
  const totalAntes = await resumen.locator(".pr-resumen-total b").innerText();
  await pp.getByRole("checkbox", { name: "Rentabilidad por cliente" }).check();
  if (!/Completo/.test(await resumen.locator(".pr-resumen-plan b").innerText())) fallo("marcar un módulo Completo no sube el plan a Completo");
  if ((await resumen.locator(".pr-resumen-total b").innerText()) === totalAntes) fallo("el precio no cambia al añadir módulos");
  if (!(await pp.getByRole("heading", { name: "Informe de rentabilidad" }).isVisible()) || !(await pp.locator(".inf").isVisible())) fallo("con rentabilidad debe verse el informe");
  const hrefActivar = (await resumen.getByRole("link", { name: /Activar este plan/ }).getAttribute("href")) ?? "";
  if (!/^https:\/\/app\.opskron\.com\/alta\?plan=completo&modalidad=mensual&trabajadores=\d+&sedes=\d+&modulos=.*rentabilidad/.test(hrefActivar)) fallo(`el enlace «Activar este plan» no lleva plan y módulos: ${hrefActivar}`);
  if (!/\/es\/demo\/$/.test((await resumen.getByRole("link", { name: "Hablar con una persona" }).getAttribute("href")) ?? "")) fallo("«Hablar con una persona» no lleva a /es/demo/");
  // Informe: pasar el cursor por un cliente cambia la lectura.
  const lecturaAntes = await pp.locator(".inf-lectura b").innerText();
  await pp.locator(".inf-col").first().locator("button").nth(1).hover();
  if ((await pp.locator(".inf-lectura b").innerText()) === lecturaAntes) fallo("el informe de la demo no reacciona al cursor");
  // Sin almacenamiento ni cookies.
  const almacen = await pp.evaluate(() => ({ c: document.cookie, n: localStorage.length + sessionStorage.length }));
  if (almacen.c || almacen.n) fallo(`la demo guarda datos en el navegador: ${JSON.stringify(almacen)}`);
  if (!SIN_CAPTURAS) await pp.screenshot({ path: join(CAPTURAS, "1280_probar_completa.png"), fullPage: true });
  // Enlaces de entrada: ?modulo= y ?plan=.
  const pq = await ctxP.newPage();
  await pq.goto(BASE + "/es/probar/?modulo=rondas", { waitUntil: "networkidle" });
  if (!(await pq.getByRole("checkbox", { name: "Rondas de vigilancia" }).isChecked())) fallo("?modulo=rondas no deja el módulo ya elegido");
  await pq.goto(BASE + "/es/probar/?plan=profesional", { waitUntil: "networkidle" });
  if (!/Profesional/.test(await pq.locator(".pr-resumen-plan b").first().innerText())) fallo("?plan=profesional no deja el plan Profesional");
  await pq.goto(BASE + "/es/probar/?plan=%3Cscript%3E&modulo=../../x", { waitUntil: "networkidle" });
  if (!(await pq.locator(".pr-resumen").first().isVisible())) fallo("una dirección con valores raros rompe la demo");
  // Cada página de módulo lleva a la demo con ese módulo elegido.
  await pq.goto(BASE + "/es/producto/rondas/", { waitUntil: "networkidle" });
  const probarModulo = pq.getByRole("link", { name: "Probar este módulo" }).first();
  if (!(await probarModulo.getAttribute("href"))?.endsWith("/es/probar/?modulo=rondas")) fallo("la página del módulo no enlaza a /es/probar/?modulo=rondas");
  await probarModulo.click();
  await pq.waitForURL(/\/es\/probar\/\?modulo=rondas/);
  await pq.locator(".pr-resumen").first().waitFor();
  if (!(await pq.getByRole("checkbox", { name: "Rondas de vigilancia" }).isChecked())) fallo("«Probar este módulo» no llega con el módulo elegido");
  // «Hablar con una persona» ya no es la acción principal de /demo y esa página enlaza a /probar.
  await pq.goto(BASE + "/es/demo/", { waitUntil: "networkidle" });
  if (!(await pq.locator('a[href$="/es/probar/"]').count())) fallo("la página de contacto no enlaza a /es/probar/");
  if (!/Habla con una persona/.test(await pq.locator("h1").innerText())) fallo("/es/demo/ debe presentarse como «Hablar con una persona»");
  // Precios: cada plan lleva «Qué puedes hacer con este plan» y su enlace a la demo con el plan elegido.
  await pq.goto(BASE + "/es/precios/", { waitUntil: "networkidle" });
  if ((await pq.locator(".plan-uso").count()) !== 4) fallo("faltan las líneas «Qué puedes hacer con este plan» en la página de precios");
  for (const plan of ["gratis", "esencial", "profesional", "completo"]) if (!(await pq.locator(`.plan-uso a[href$="/es/probar/?plan=${plan}"]`).count())) fallo(`precios: falta el enlace a /es/probar/?plan=${plan}`);
  // Portada: jerarquía de acciones.
  await pq.goto(BASE + "/es/", { waitUntil: "networkidle" });
  const heroAcciones = await pq.locator(".hero-ctas a").allInnerTexts();
  if (!/Probar ahora/.test(heroAcciones[0] ?? "") || !/Empezar gratis/.test(heroAcciones[1] ?? "")) fallo(`la portada no ordena sus acciones (${heroAcciones.join(" | ")})`);
  if (!/Hablar con una persona/.test(await pq.locator(".hero-terciarias").innerText())) fallo("la portada no ofrece «Hablar con una persona» como tercera acción");
  await pq.close();
  await ctxP.close();
  ok("demo de /probar: datos en vivo, fichar con teclado, aprobar horas, cambio de actividad y de módulos, precio, enlaces de entrada y jerarquía de acciones");

  // Movimiento reducido: la demo no avanza sola y se puede reanudar.
  const ctxPR = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const ppr = await ctxPR.newPage();
  await ppr.goto(BASE + "/es/probar/", { waitUntil: "networkidle" });
  const ficha0 = await ppr.locator(".pr-kpis > div", { hasText: "Fichajes de hoy" }).locator("dd").innerText();
  await ppr.waitForTimeout(3300);
  if ((await ppr.locator(".pr-kpis > div", { hasText: "Fichajes de hoy" }).locator("dd").innerText()) !== ficha0) fallo("con movimiento reducido la demo avanza sola");
  if (!(await ppr.getByRole("button", { name: "Reanudar" }).isVisible())) fallo("con movimiento reducido falta «Reanudar»");
  await ppr.getByRole("button", { name: "Simular un fichaje" }).click();
  if ((await ppr.locator(".pr-kpis > div", { hasText: "Fichajes de hoy" }).locator("dd").innerText()) === ficha0) fallo("«Simular un fichaje» no añade un evento");
  await ctxPR.close();

  // Móvil estrecho: 390 y 280 px, sin desplazamiento horizontal y con objetivos táctiles de 44 px.
  for (const ancho of [390, 280]) {
    const ctxN = await contexto(ancho, 800);
    const pn = await ctxN.newPage();
    await pn.goto(BASE + "/es/probar/?plan=completo&personas=60&sedes=10", { waitUntil: "networkidle" });
    await pn.waitForTimeout(500);
    const desborde = await pn.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (desborde > 0) {
      const culpables = await pn.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(0, 5).map((e) => `${e.tagName.toLowerCase()}.${e.className}`));
      fallo(`/es/probar/ a ${ancho} px: desplazamiento horizontal de ${desborde}px (${culpables.join(", ")})`);
    }
    const pequenos = await pn.evaluate(() =>
      [...document.querySelectorAll(".pr button, .pr select, .pr input, .pr a, .btn")]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          const cs = getComputedStyle(e);
          return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !e.closest(".sr-only") && !e.classList.contains("sr-only");
        })
        .filter((e) => e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5)
        .map((e) => `${e.tagName.toLowerCase()}.${e.className} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)} «${(e.textContent ?? "").trim().slice(0, 24)}»`),
    );
    if (pequenos.length) fallo(`/es/probar/ a ${ancho} px: objetivos táctiles menores de 44 px: ${pequenos.slice(0, 6).join("; ")}`);
    if (!SIN_CAPTURAS) await pn.screenshot({ path: join(CAPTURAS, `${ancho}_probar_completa.png`), fullPage: true });
    await ctxN.close();
  }
  ok("/es/probar/ a 390 y 280 px: sin desplazamiento horizontal y con objetivos táctiles de 44 px");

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
