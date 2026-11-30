#!/usr/bin/env node
// Prueba de extremo a extremo del sitio exportado, con Playwright (instalado en el entorno, no es
// dependencia del sitio). Corre en los dos modos según KANTEN_PUBLICO (y KANTEN_CONTACTO en el público):
//   KANTEN_PUBLICO sin definir   prototipo privado: noindex, robots.txt que prohíbe, formulario de maqueta.
//   KANTEN_PUBLICO=1             modo público: sin noindex, robots.txt y sitemap.xml, metadatos Open Graph,
//                                banda «Sitio en construcción», y formulario por mailto (con KANTEN_CONTACTO)
//                                o aviso «Canal de contacto pendiente de configurar» (sin él).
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

const CAPTURAS =
  process.env.CAPTURAS_DIR ?? "/tmp/claude-0/-home-user-kanten-ops/9b90d00b-00c9-567b-9183-e03940b9713c/scratchpad/sitio";
const SIN_CAPTURAS = process.env.SIN_CAPTURAS === "1";
mkdirSync(CAPTURAS, { recursive: true });
const MODO = PUBLICO ? `público (${CONTACTO ? "con contacto" : "sin contacto"})` : "prototipo privado";
const URL_PRUEBA = (process.env.KANTEN_URL_SITIO ?? "").replace(/\/+$/, "") || "https://prueba.invalid";
const FRASE_ESTADO = "Sitio en construcción: Kanten Ops está en desarrollo y buscamos las primeras empresas piloto";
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
  const CON_MAQUETA = ["/es/", "/es/como-funciona/"];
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
      barra: document.querySelector(".barra-estado")?.textContent ?? "",
      provisional: document.body.innerText.toLowerCase().includes("nombre provisional"),
      mailtos: document.querySelectorAll('a[href^="mailto:"]').length,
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
    if (!info.titulo) fallo(`${ruta}: sin título`);
    if (!info.provisional) fallo(`${ruta}: falta el rótulo «Nombre provisional»`);
    if (resp?.headers()["x-robots-tag"] && PUBLICO) fallo(`${ruta}: el servidor envía X-Robots-Tag en modo público`);
    if (PUBLICO) {
      if (/noindex|nofollow/i.test(info.robots)) fallo(`${ruta}: noindex en modo público (${info.robots})`);
      if (!info.barra.includes(FRASE_ESTADO)) fallo(`${ruta}: la banda superior no dice «${FRASE_ESTADO}»`);
      if (/prototipo privado|sin indexar/i.test(info.texto)) fallo(`${ruta}: queda un texto de prototipo privado o sin indexar`);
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
      if (!/Prototipo privado/.test(info.barra)) fallo(`${ruta}: la banda superior del prototipo no dice «Prototipo privado»`);
      if (info.canonica || Object.keys(info.og).length) fallo(`${ruta}: el prototipo privado no debe llevar canónica ni Open Graph`);
    }
    const minusculas = info.texto.toLowerCase();
    if (CON_MAQUETA.includes(ruta) && !minusculas.includes("maqueta ilustrativa")) fallo(`${ruta}: falta el rótulo «Maqueta ilustrativa»`);
    if (ruta === "/es/precios/" && !minusculas.includes("precios de ejemplo de la maqueta, sin compromiso")) fallo(`${ruta}: los precios no están marcados como de ejemplo, sin compromiso`);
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
        else fallo(`${ruta}: enlace externo ${h}`);
      }
    }
    if (!SIN_CAPTURAS) await page.screenshot({ path: join(CAPTURAS, `1280_${nombreArchivo(ruta)}.png`), fullPage: true });
    await page.close();
  }
  for (const [d, rutas] of descripciones) if (rutas.length > 1) fallo(`descripción repetida en ${rutas.join(", ")}: ${d}`);
  ok(
    PUBLICO
      ? `${PAGINAS.length} páginas: sin noindex, banda «Sitio en construcción», «Nombre provisional», descripción, canónica, alternativas, Open Graph y tarjeta social propios`
      : `${PAGINAS.length} páginas cargadas con lang, h1 único, noindex y banda de prototipo privado, sin cookies ni almacenamiento`,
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
    if (locs.length !== 13 || esperadas.some((u) => !locs.includes(u)) || new Set(locs).size !== locs.length) fallo(`el sitemap no lista exactamente las 13 páginas: ${locs.length} (${locs.join(", ")})`);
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
    ok("público: robots.txt permite indexar y apunta al sitemap, sitemap con 13 páginas y alternativas, raíz sin noindex, og.png propia 1200x630");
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
  if (!(await pm.locator(".rotulo-maqueta").first().innerText()).toLowerCase().includes("maqueta ilustrativa")) fallo("falta el rótulo «Maqueta ilustrativa»");
  ok("maqueta: entrada → salida, sin red → pendiente, vuelve la red → enviado, código corto y rótulo");
  await pm.close();

  // ---------- Formulario ----------
  const pf = await ctxE.newPage();
  const peticionesForm = [];
  let vigilar = false;
  pf.on("request", (r) => {
    if (vigilar || !["GET", "HEAD"].includes(r.method())) peticionesForm.push(`${r.method()} ${r.url()}`);
  });
  await pf.goto(BASE + "/es/pilotos/", { waitUntil: "networkidle" });
  const antes = pf.url();
  const BOTON = PUBLICO ? "Preparar el correo" : "Enviar solicitud";
  const textoPagina = await pf.locator("main").innerText();
  if (PUBLICO && !CONTACTO) {
    // Sin KANTEN_CONTACTO: aviso visible, botón desactivado y ningún mailto en la página.
    const aviso = pf.locator('[data-prueba="contacto-pendiente"]');
    if (!(await aviso.isVisible()) || !(await aviso.innerText()).includes("Canal de contacto pendiente de configurar")) fallo("falta el aviso «Canal de contacto pendiente de configurar»");
    if (!(await pf.getByRole("button", { name: BOTON }).isDisabled())) fallo("el botón no está desactivado sin canal de contacto");
    await pf.locator("#campo-nombre").fill("Persona Ficticia");
    await pf.locator("#campo-nombre").press("Enter"); // intentar enviar con el teclado
    await pf.waitForTimeout(300);
    if (await pf.locator('[data-prueba="correo-listo"], [data-prueba="exito"]').count()) fallo("sin canal de contacto el formulario no debe dar por enviado nada");
    if (await pf.locator('a[href^="mailto:"]').count()) fallo("hay un mailto: sin contacto configurado");
    if (!SIN_CAPTURAS) await pf.locator('[data-prueba="formulario"]').screenshot({ path: join(CAPTURAS, "1280_formulario_sin_contacto.png") });
    if (/no se envía nada/i.test(textoPagina)) fallo("el modo público no debe decir «no se envía nada»");
    ok("público sin contacto: aviso «Canal de contacto pendiente de configurar», botón desactivado, sin mailto");
  } else {
    await pf.getByRole("button", { name: BOTON }).click();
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
    await pf.fill("#campo-mensaje", "Primera línea\nSegunda línea & más");
    await pf.check("#campo-privacidad");
    await pf.getByRole("button", { name: BOTON }).click();
    if (!(await pf.locator("#error-correo").innerText()).includes("profesional")) fallo("no rechaza un correo de servicio gratuito");
    await pf.fill("#campo-correo", "persona@empresa-ficticia.es");
    vigilar = true; // desde aquí, cualquier petición del navegador cuenta como un envío
    await pf.getByRole("button", { name: BOTON }).click();
    if (PUBLICO) {
      const listo = pf.locator('[data-prueba="correo-listo"]');
      if (!(await listo.isVisible())) fallo("un formulario válido no muestra el correo preparado");
      else {
        const href = (await pf.locator('[data-prueba="enlace-mailto"]').getAttribute("href")) ?? "";
        if (!href.startsWith(`mailto:${CONTACTO}?subject=`)) fallo(`el enlace no es un mailto: a ${CONTACTO}: ${href}`);
        const [cabecera, cuerpoCod] = href.split("&body=");
        const asunto = decodeURIComponent(cabecera.split("?subject=")[1] ?? "");
        const cuerpo = decodeURIComponent(cuerpoCod ?? "");
        if (!asunto.includes("Limpiezas de Ejemplo")) fallo(`el asunto no lleva la empresa: ${asunto}`);
        for (const x of ["Nombre: Persona Ficticia", "Correo: persona@empresa-ficticia.es", "Empresa: Limpiezas de Ejemplo", "Sector: ", "Número de centros: ", "Primera línea", "Segunda línea & más"]) {
          if (!cuerpo.includes(x)) fallo(`el cuerpo del mailto no incluye «${x}»`);
        }
        if ((await pf.locator('[data-prueba="direccion-contacto"]').innerText()) !== CONTACTO) fallo("la dirección de contacto visible no es la configurada");
        const textoListo = await listo.innerText();
        if (!/no guarda nada/.test(textoListo) || !/desde tu propia dirección/.test(textoListo)) fallo("falta el aviso de privacidad del correo");
        if (/no se envía nada/i.test(textoListo)) fallo("el modo público no debe decir «no se envía nada»");
        if (!SIN_CAPTURAS) await listo.screenshot({ path: join(CAPTURAS, "1280_formulario_correo.png") });
      }
      const aviso = pf.locator('[data-prueba="aviso-privacidad-correo"]');
      if (await aviso.count()) fallo("el aviso del formulario debería haber dado paso al correo preparado");
    } else {
      const exito = pf.locator('[data-prueba="exito"]');
      if (!(await exito.isVisible())) fallo("un formulario válido no muestra la confirmación");
      else if (!(await exito.innerText()).includes("En esta maqueta no se envía nada")) fallo("la confirmación no dice que no se envía nada");
      if (!SIN_CAPTURAS) await exito.screenshot({ path: join(CAPTURAS, "1280_formulario_exito.png") });
    }
    await pf.waitForTimeout(300);
    const sospechosas = peticionesForm.filter((p) => !/\bmailto:/.test(p));
    if (sospechosas.length) fallo(`el formulario hizo peticiones: ${sospechosas.join(", ")}`);
    if (pf.url() !== antes) fallo("el formulario navegó a otra dirección");
    // El aviso de privacidad breve debe verse antes de pulsar el botón en modo público.
    if (PUBLICO) {
      await pf.goto(BASE + "/es/pilotos/", { waitUntil: "networkidle" });
      const avisoPrevio = await pf.locator('[data-prueba="aviso-privacidad-correo"]').innerText();
      if (!/desde tu propia dirección/.test(avisoPrevio) || !/no guarda nada/.test(avisoPrevio)) fallo("falta el aviso de privacidad bajo el botón");
    }
    ok(PUBLICO ? "público con contacto: errores accesibles, correo profesional, mailto con asunto y cuerpo, aviso de privacidad, cero peticiones" : "formulario: errores accesibles, correo profesional, confirmación «no se envía nada», cero peticiones");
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
