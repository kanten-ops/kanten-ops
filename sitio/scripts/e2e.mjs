#!/usr/bin/env node
// Prueba de extremo a extremo del sitio exportado, con Playwright (instalado en el entorno, no es
// dependencia del sitio). Corre en los dos modos según OPS_PUBLICO (y OPS_CONTACTO en el público):
//   OPS_PUBLICO sin definir   modo privado: el mismo sitio, con noindex y robots.txt que prohíbe indexar.
//   OPS_PUBLICO=1             modo público: sin noindex, robots.txt y sitemap.xml, metadatos Open Graph.
//   En ambos, el formulario de demo abre un mailto al correo de ventas de src/datos/contacto.json (o al de OPS_CONTACTO,
//   que lo sobrescribe en las pruebas) y la agenda abre el correo de ventas o WhatsApp con el mensaje ya redactado.
// Comprueba en ambos:
//   1. Ninguna petición sale a un dominio que no sea el propio.
//   2. No hay enlaces internos rotos ni anclas que no existan.
//   3. Cada página tiene lang, un solo h1 y título propio; no hay cookies ni almacenamiento.
//   4. El formulario valida en el navegador y no envía nada por red.
//   5. La maqueta del fichaje cambia de entrada a salida y respeta el modo sin red.
//   6. El menú móvil y los desplegables funcionan con teclado.
//   7. No hay desplazamiento horizontal a 390 px.
//   8. Animaciones en bucle: vuelven a empezar, se pausan fuera de pantalla, con la pestaña oculta y con el botón
//      «Pausar animaciones», y respetan prefers-reduced-motion (sin avance automático hasta «Reanudar animaciones»).
//   9. Nota de precios de hardware junto a cada precio de hardware, y siguiente paso «Pedir cotización», sin carrito.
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
const contactoJson = JSON.parse(readFileSync(new URL("../src/datos/contacto.json", import.meta.url), "utf8"));
const DESTINO = CONTACTO ?? contactoJson.correos.ventas;
const MODO = PUBLICO ? `público (destino ${CONTACTO ? "OPS_CONTACTO" : "contacto.json"})` : "modo privado (noindex)";
const URL_PRUEBA = (process.env.OPS_URL_SITIO ?? "").replace(/\/+$/, "") || "https://prueba.invalid";
const EXTERNOS_PERMITIDOS = new Set(["app.opskron.com", "kronjop.com", "www.sesamehr.es", "www.jibble.io", "wa.me"]); // acceso a la app, fuentes de la comparativa y el enlace de WhatsApp (solo se abre al pulsarlo)
const marcaCompleta = JSON.parse(readFileSync(new URL("../src/generado/marca.json", import.meta.url), "utf8")).completo;
const hardware = JSON.parse(readFileSync(new URL("../src/datos/hardware.json", import.meta.url), "utf8"));
const mensajesEs = JSON.parse(readFileSync(new URL("../messages/es.json", import.meta.url), "utf8"));
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const [anio, mes, dia] = hardware.fechaPrecios.split("-").map(Number);
const FECHA_NOTA = `${dia} de ${MESES[mes - 1]} de ${anio}`;
const NOTA_ESPERADA = mensajesEs.hardware.notaPrecios.replace("{fecha}", FECHA_NOTA).replace(/\{marca\}/g, marcaCompleta);
const PRECIOS_HW = [...new Set(hardware.articulos.flatMap((a) => [a.venta, ...Object.values(a.alquiler ?? {})]))].map((v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")));
const REGEX_PRECIO_HW = new RegExp(`(?<![\\d,.])(?:${PRECIOS_HW.map((p) => p.replace(",", "\\,")).join("|")})(?:,00)?[\\s\u00a0]?€`);
const CON_NOTA_HW = ["/es/servicios/hardware/", "/es/servicios/instalacion/", "/es/captura/pda-rugerizada/", "/es/captura/quiosco-nfc/", "/es/precios/"];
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
      notasHw: [...document.querySelectorAll("[data-nota-hardware]")].map((n) => ({ texto: n.textContent.replace(/\s+/g, " ").trim(), visible: n.getBoundingClientRect().width > 0 && getComputedStyle(n).visibility !== "hidden" })),
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((x) => x.textContent ?? ""),
      mailtos: [...document.querySelectorAll('a[href^="mailto:"]')].map((a) => a.getAttribute("href")),
      telefonos: [...document.querySelectorAll('a[href^="tel:"]')].map((a) => a.getAttribute("href")),
      whatsapps: [...document.querySelectorAll('a[href^="https://wa.me/"]')].map((a) => ({ href: a.getAttribute("href"), rel: a.getAttribute("rel") ?? "" })),
      pieContacto: !!document.querySelector('footer [data-contacto="pie"] a[href^="https://wa.me/"]'),
      hrefsContacto: [...document.querySelectorAll('a[href^="mailto:"], a[href^="tel:"]')].map((a) => a.getAttribute("href")),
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
    if (/en desarrollo|todavía no|aún no|en curso|planificado\b|siguiente fase|por definir|no probad|sin probar/i.test(info.texto)) fallo(`${ruta}: la web pública expone un pendiente («${(info.texto.match(/en desarrollo|todavía no|aún no|en curso|planificado\b|siguiente fase|por definir|no probad|sin probar/i) ?? [""])[0]}»)`);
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
    // Nota de precios de hardware: toda página que muestra el precio de un artículo la lleva, visible y con el texto único.
    const muestraHw = REGEX_PRECIO_HW.test(info.texto);
    if ((muestraHw || CON_NOTA_HW.includes(ruta)) && !info.notasHw.length) fallo(`${ruta}: muestra precios de hardware o lo declara y no lleva la nota de precios`);
    for (const n of info.notasHw) {
      if (!n.visible) fallo(`${ruta}: la nota de precios de hardware no se ve`);
      if (!n.texto.includes(NOTA_ESPERADA)) fallo(`${ruta}: la nota de precios no es el texto único (${n.texto.slice(0, 80)}…)`);
    }
    if (!muestraHw && !CON_NOTA_HW.includes(ruta) && info.notasHw.length) fallo(`${ruta}: lleva la nota de precios de hardware sin mostrar ningún precio`);
    if (/carrito|añadir al carrito|comprar ahora|pagar ahora|pago inmediato/i.test(info.texto)) fallo(`${ruta}: ofrece carrito o pago inmediato de hardware`);
    // Los canales de contacto son enlaces normales a las direcciones de contacto.json y a wa.me: no abren nada hasta pulsarlos.
    const permitidos = [...Object.values(contactoJson.correos), DESTINO];
    for (const h of info.mailtos) if (!permitidos.includes(h.replace(/^mailto:/, "").split("?")[0])) fallo(`${ruta}: mailto: a una dirección que no es de contacto.json (${h})`);
    for (const t of info.telefonos) if (t !== `tel:${contactoJson.telefono.tel}`) fallo(`${ruta}: enlace de llamada inesperado ${t}`);
    for (const w of info.whatsapps) {
      if (!w.href.startsWith(`https://wa.me/${contactoJson.whatsapp.internacional}`)) fallo(`${ruta}: WhatsApp a otro número (${w.href})`);
      if (!/noopener/.test(w.rel)) fallo(`${ruta}: el enlace de WhatsApp no lleva rel=noopener`);
    }
    if (!info.pieContacto) fallo(`${ruta}: el pie no lleva el bloque «Contacta con nosotros» con WhatsApp`);
    if (info.cookies) fallo(`${ruta}: hay cookies (${info.cookies})`);
    if (info.almacen) fallo(`${ruta}: guarda datos en el almacenamiento del navegador`);
    if (info.sinAlt) fallo(`${ruta}: ${info.sinAlt} imágenes sin alt`);
    if (info.sinEtiqueta) fallo(`${ruta}: ${info.sinEtiqueta} campos sin etiqueta`);
    for (const h of info.hrefs) {
      if (h.startsWith("#")) {
        if (h.length > 1 && !info.ids.includes(h.slice(1))) fallo(`${ruta}: ancla rota ${h}`);
      } else if (/^(mailto|tel):/.test(h)) {
        // Se comprueban arriba: solo las direcciones de contacto.json.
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
  {
    // Con el correo de ventas de contacto.json (o el de OPS_CONTACTO): el formulario valida y prepara el mailto.
    if (await pf.locator('[data-prueba="contacto-pendiente"]').count()) fallo("aparece el aviso de contacto pendiente aunque contacto.json trae el correo de ventas");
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
        if (!href.startsWith(`mailto:${DESTINO}?subject=`)) fallo(`el enlace no es un mailto: a ${DESTINO}: ${href}`);
        const [cabecera, cuerpoCod] = href.split("&body=");
        const asunto = decodeURIComponent(cabecera.split("?subject=")[1] ?? "");
        const cuerpo = decodeURIComponent(cuerpoCod ?? "");
        if (!asunto.includes("Limpiezas de Ejemplo")) fallo(`el asunto no lleva la empresa: ${asunto}`);
        for (const x of ["Nombre: Persona Ficticia", "Correo: persona@gmail.com", "Empresa: Limpiezas de Ejemplo", "Sector: ", "Trabajadores: ", "Primera línea", "Segunda línea & más"]) {
          if (!cuerpo.includes(x)) fallo(`el cuerpo del mailto no incluye «${x}»`);
        }
        if ((await pf.locator('[data-prueba="direccion-contacto"]').innerText()) !== DESTINO) fallo("la dirección de contacto visible no es la configurada");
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
  await pp.getByRole("button", { name: "Pausar", exact: true }).click();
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
  if (!(await ppr.getByRole("button", { name: "Reanudar", exact: true }).isVisible())) fallo("con movimiento reducido falta «Reanudar»");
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

  // ---------- Plantillas RGPD, privacidad del acceso y hardware en varias sedes ----------
  console.log("Plantillas RGPD y hardware");
  const ctxR2 = await contexto(1280, 900);
  const pg = await ctxR2.newPage();
  await pg.goto(BASE + "/es/recursos/rgpd/", { waitUntil: "networkidle" });
  if ((await pg.locator(".rg-tarjeta").count()) !== 7) fallo("el índice RGPD no muestra siete plantillas");
  if (!/no constituye asesoramiento legal/.test(await pg.locator(".rg-aviso").innerText())) fallo("el índice RGPD no lleva el aviso de una línea");
  const enlacesRgpd = await pg.locator('.rg-tarjeta a[download]').evaluateAll((l) => l.map((a) => a.getAttribute("href")));
  if (enlacesRgpd.length !== 14) fallo(`el índice RGPD debe ofrecer 14 descargas (HTML y Markdown), hay ${enlacesRgpd.length}`);
  const ctxD = await browser.newContext();
  for (const h of enlacesRgpd) {
    const r = await ctxD.request.get(BASE + h);
    const cuerpo = await r.text();
    if (r.status() !== 200 || cuerpo.length < 5000) fallo(`descarga RGPD rota: ${h} (${r.status()}, ${cuerpo.length} caracteres)`);
    if (h.endsWith(".html") && !/<h1>/.test(cuerpo)) fallo(`la descarga ${h} no es un HTML con título`);
    if (h.endsWith(".md") && !/^# /.test(cuerpo)) fallo(`la descarga ${h} no es Markdown con título`);
  }
  await ctxD.close();
  const idsRgpd = (await pg.locator(".rg-tarjeta h3 a").evaluateAll((l) => l.map((a) => a.getAttribute("href")))).filter(Boolean);
  for (const h of idsRgpd) {
    await pg.goto(BASE + h, { waitUntil: "networkidle" });
    const info = await pg.evaluate(() => ({
      h2: [...document.querySelectorAll("main h2")].map((x) => x.textContent ?? ""),
      campos: document.querySelectorAll(".rg-campos li").length,
      resaltados: document.querySelectorAll(".rg-contenido .rg-campo").length,
      marcas: document.querySelectorAll(".rg-marca").length,
      hace: !!document.querySelector(".rg-caja.hace li, .rg-caja.hace p"),
      tuyo: !!document.querySelector(".rg-caja.tuyo li, .rg-caja.tuyo p"),
      descargas: [...document.querySelectorAll(".rg-descargas a[download]")].map((a) => a.getAttribute("href") ?? ""),
      texto: document.body.innerText,
    }));
    const quien = info.h2.join("|");
    for (const t of ["De un vistazo", "Cómo usar esta plantilla", "Campos que completas", "El modelo", "Ejemplo rellenado", "Qué sigue siendo tuyo", "Fuentes y marcas", "Dudas para consultar con tu abogado"]) if (!quien.includes(t)) fallo(`${h}: falta la sección «${t}»`);
    if (!/Qué hace OpskrOn por ti/.test(quien)) fallo(`${h}: falta «Qué hace OpskrOn por ti»`);
    if (info.campos < 10) fallo(`${h}: solo ${info.campos} campos`);
    if (info.resaltados < 5) fallo(`${h}: los campos del modelo no se resaltan`);
    if (info.marcas < 5) fallo(`${h}: faltan las marcas V, R o NV`);
    if (!info.hace || !info.tuyo) fallo(`${h}: las cajas «Qué hace» y «Qué sigue siendo tuyo» están vacías`);
    if (info.descargas.length !== 2 || !info.descargas.some((x) => x.endsWith(".html")) || !info.descargas.some((x) => x.endsWith(".md"))) fallo(`${h}: faltan las descargas HTML y Markdown`);
    if (/\[object|undefined|\*\*/.test(info.texto)) fallo(`${h}: queda Markdown sin interpretar o un valor vacío`);
    if (/ficticio/i.test(info.texto)) fallo(`${h}: dice «ficticio» en vez de «datos de ejemplo»`);
  }
  // Enlaces a las plantillas desde el menú, el pie y las páginas de seguridad y de fichaje.
  await pg.goto(BASE + "/es/", { waitUntil: "networkidle" });
  if (!(await pg.locator('footer a[href$="/es/recursos/rgpd/"]').count())) fallo("el pie no enlaza las plantillas RGPD");
  if (!(await pg.locator('footer a[href$="/es/legal/privacidad-acceso/"]').count())) fallo("el pie no enlaza la privacidad del acceso");
  if (!(await pg.locator('footer a[href$="/es/servicios/hardware/"]').count())) fallo("el pie no enlaza el hardware");
  await pg.locator("#boton-recursos").focus();
  await pg.keyboard.press("Enter");
  if (!(await pg.locator('#panel-recursos a[href$="/es/recursos/rgpd/"]').isVisible())) fallo("el menú Recursos no enlaza las plantillas RGPD");
  for (const ruta of ["/es/seguridad-privacidad/", "/es/producto/fichaje/", "/es/recursos/"]) {
    await pg.goto(BASE + ruta, { waitUntil: "networkidle" });
    if (!(await pg.locator('main a[href$="/es/recursos/rgpd/"]').count())) fallo(`${ruta}: falta el enlace a las plantillas RGPD`);
  }
  // Privacidad del acceso: enlazada junto a «Acceder» y «Empezar gratis».
  for (const ruta of ["/es/", "/es/probar/", "/es/servicios/hardware/"]) {
    await pg.goto(BASE + ruta, { waitUntil: "networkidle" });
    if (!(await pg.locator('.acceso-nota a[href$="/es/legal/privacidad-acceso/"]').count())) fallo(`${ruta}: falta el aviso de privacidad del acceso junto a los botones`);
  }
  await pg.goto(BASE + "/es/legal/privacidad-acceso/", { waitUntil: "networkidle" });
  if (!/segundo factor/.test(await pg.locator(".texto-legal").innerText()) || !(await pg.locator(".texto-legal li").count())) fallo("la privacidad del acceso no explica el segundo factor ni lleva fuentes");
  await pg.goto(BASE + "/es/legal/cookies/", { waitUntil: "networkidle" });
  if (await pg.locator('[role="dialog"], [class*="cookie-banner"], [id*="cookie"]').count()) fallo("hay un aviso de cookies aunque el sitio no usa ninguna");
  ok("RGPD: índice con siete plantillas, 14 descargas, secciones, cajas, marcas, enlaces desde menú, pie, seguridad y fichaje; privacidad del acceso enlazada y sin banner de cookies");

  // Hardware: la calculadora calcula en el navegador, sin red ni almacenamiento.
  const ph = await ctxR2.newPage();
  const peticionesHw = [];
  let vigilarHw = false;
  ph.on("request", (r) => {
    if (vigilarHw && !r.url().startsWith(BASE) && !r.url().startsWith("data:")) peticionesHw.push(r.url());
    if (vigilarHw && !["GET", "HEAD"].includes(r.method())) peticionesHw.push(`${r.method()} ${r.url()}`);
  });
  await ph.goto(BASE + "/es/servicios/hardware/", { waitUntil: "networkidle" });
  vigilarHw = true;
  const puntual = () => ph.locator('[data-prueba="hw-puntual"]').innerText();
  const cuotaHw = () => ph.locator('[data-prueba="hw-cuota"]').innerText();
  const norm = (t) => t.replace(/\u00a0/g, " ");
 // Nota de precios: bajo la lista, junto al resultado de la calculadora y bajo los datos de cabecera; y «Pedir cotización».
  const notasPagina = await ph.locator("[data-nota-hardware]").evaluateAll((l) => l.map((n) => ({ dentro: n.closest("#precios-hardware") ? "lista" : n.closest(".hw-resultado") ? "calculadora" : n.closest(".pagina-cabeza") ? "cabecera" : "otra", texto: n.textContent.replace(/\s+/g, " ").trim() })));
  for (const donde of ["lista", "calculadora", "cabecera"]) if (!notasPagina.some((n) => n.dentro === donde)) fallo(`/es/servicios/hardware/: falta la nota de precios en «${donde}»`);
  if (!notasPagina.every((n) => n.texto.includes(NOTA_ESPERADA))) fallo("/es/servicios/hardware/: las notas de precios no repiten el texto único");
  if (!/sin IVA, a fecha 19 de diciembre de 2026\./.test(notasPagina[0]?.texto ?? "")) fallo("la nota de precios no muestra la fecha 19 de diciembre de 2026 de hardware.json");
  const cotizar = ph.locator('a:has-text("Pedir cotización")');
  if ((await cotizar.count()) < 2 || !(await cotizar.evaluateAll((l) => l.every((a) => a.getAttribute("href")?.endsWith("/es/demo/"))))) fallo("el siguiente paso de los precios de hardware debe ser «Pedir cotización» hacia «Hablar con una persona»");
  if (await ph.locator('form, [class*="carrito"], button:has-text("Comprar"), button:has-text("Pagar")').count()) fallo("la página de hardware muestra carrito, formulario de pago o botón de compra");
  if (norm(await puntual()) !== "1075 €" || norm(await cuotaHw()) !== "130,00 €") fallo(`el ejemplo de la calculadora no da 1075 € y 130,00 € (${await puntual()}, ${await cuotaHw()})`);
  await ph.getByLabel("Cómo quieres los equipos").selectOption("compra");
  if (norm(await puntual()) !== "3025 €" || (await cuotaHw()) !== "Ninguna") fallo("comprando los equipos el ejemplo no da 3025 € y sin cuota");
  await ph.getByLabel("Cómo quieres los equipos").selectOption("alquiler36");
  if (norm(await cuotaHw()) !== "102,50 €") fallo(`a 36 meses la cuota de cinco tabletas debe ser 102,50 € (${await cuotaHw()})`);
  await ph.getByLabel("Sedes", { exact: true }).fill("1");
  await ph.getByLabel("Instalación", { exact: true }).selectOption("autoservicio");
  if (!/Permanencia de 36 meses/.test(await ph.locator(".hw-resultado").innerText())) fallo("el alquiler no muestra la permanencia");
  await ph.getByLabel("Tipo de equipo").selectOption("ninguno");
  if ((await cuotaHw()) !== "Ninguna" || (await ph.getByLabel("Cómo quieres los equipos").isEnabled())) fallo("sin equipo no debe haber cuota ni modalidad editable");
  await ph.getByLabel("Sedes", { exact: true }).fill("99999");
  if (!/\d/.test(await puntual())) fallo("una cifra enorme rompe la calculadora");
  const almacenHw = await ph.evaluate(() => ({ c: document.cookie, n: localStorage.length + sessionStorage.length }));
  if (almacenHw.c || almacenHw.n) fallo(`la calculadora de hardware guarda datos: ${JSON.stringify(almacenHw)}`);
  if (peticionesHw.length) fallo(`la calculadora de hardware hizo peticiones: ${peticionesHw.join(", ")}`);
  for (const [ruta, texto] of [["/es/probar/", /Calcula el hardware/], ["/es/precios/", /Calcular el hardware de varias sedes/]]) {
    await ph.goto(BASE + ruta, { waitUntil: "networkidle" });
    const a = ph.locator('main a[href*="/es/servicios/hardware/#sedes"]');
    if (!(await a.count()) || !texto.test(await a.first().innerText())) fallo(`${ruta}: falta el enlace a la calculadora de hardware`);
  }
  if (!SIN_CAPTURAS) {
    await ph.goto(BASE + "/es/servicios/hardware/", { waitUntil: "networkidle" });
    await ph.locator("#sedes").screenshot({ path: join(CAPTURAS, "1280_hardware_sedes.png") });
  }
  await ph.close();
  await pg.close();
  await ctxR2.close();
  const ctxHM = await contexto(390, 844);
  const phm = await ctxHM.newPage();
  await phm.goto(BASE + "/es/servicios/hardware/#sedes", { waitUntil: "networkidle" });
  const pequenosHw = await phm.evaluate(() =>
    [...document.querySelectorAll(".hw-calc input, .hw-calc select, .hw-resultado a")].filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 43.5).map((e) => `${e.tagName.toLowerCase()} ${Math.round(e.getBoundingClientRect().height)}px`),
  );
  if (pequenosHw.length) fallo(`hardware a 390 px: objetivos táctiles menores de 44 px (${pequenosHw.join(", ")})`);
  if (!SIN_CAPTURAS) await phm.locator("#sedes").screenshot({ path: join(CAPTURAS, "390_hardware_sedes.png") });
  await ctxHM.close();
  ok("hardware: calculadora con compra y alquiler, límites, sin red ni almacenamiento, enlaces desde /probar y /precios y campos táctiles");


  // ---------- Animaciones en bucle ----------
  console.log("Animaciones en bucle");
  const corriendo = (p, sel) => p.evaluate((q) => document.querySelector(q).getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation && a.playState === "running").length, sel);
  const hayAnimaciones = (p, sel) => p.evaluate((q) => document.querySelector(q).getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation).length, sel);
  const ciclo = (p, sel) => p.evaluate((q) => Number(document.querySelector(q).dataset.ciclo ?? "-1"), sel);
  const ctxA = await contexto(1280, 800);
  const pa = await ctxA.newPage();
  const SEL = "#demo-modulos";
  await pa.goto(BASE + "/es/", { waitUntil: "networkidle" });
  // Ciclo corto solo para la prueba: se declara antes de que la demostración entre en pantalla.
  await pa.evaluate((q) => { document.querySelector(q).dataset.cicloMs = "1500"; }, SEL);
  if ((await pa.evaluate(() => document.documentElement.dataset.anim)) !== "marcha" || !(await pa.evaluate(() => document.documentElement.dataset.bucles))) fallo("las animaciones no arrancan en marcha");
  const botonAnim = pa.getByRole("button", { name: "Pausar animaciones" });
  if (!(await botonAnim.isVisible())) fallo("falta el botón visible «Pausar animaciones»");
  const caja = await botonAnim.boundingBox();
  if (!caja || caja.height < 43.5 || caja.width < 43.5) fallo("el botón «Pausar animaciones» es menor de 44 px");
  // Antes de entrar en pantalla la demostración espera quieta y sin gastar nada.
  if (await pa.evaluate((q) => document.querySelector(q).hasAttribute("data-visible"), SEL)) fallo("la demostración arranca antes de entrar en pantalla");
  await pa.locator(SEL).scrollIntoViewIfNeeded();
  await pa.waitForFunction((q) => document.querySelector(q).hasAttribute("data-visible"), SEL, { timeout: 5000 });
  if ((await corriendo(pa, SEL)) < 5) fallo("al entrar en pantalla la demostración no anima");
  // 1. La animación vuelve a empezar tras acabar (bucle), una vez y otra.
  const c0 = await ciclo(pa, SEL);
  await pa.waitForTimeout(3300);
  const c1 = await ciclo(pa, SEL);
  if (c1 < c0 + 2) fallo(`la animación no vuelve a empezar tras acabar (ciclo ${c0} y después ${c1})`);
  const tiempos = await pa.evaluate((q) => document.querySelector(q).getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation).map((a) => a.currentTime), SEL);
  if (!tiempos.some((t) => t < 1500)) fallo("tras el reinicio las animaciones no empiezan desde su principio");
  // 2. Fuera de pantalla se pausa del todo: sin animaciones en marcha y el ciclo no avanza.
  await pa.evaluate(() => window.scrollTo(0, 0));
  await pa.waitForFunction((q) => document.querySelector(q).dataset.fuera === "1", SEL, { timeout: 5000 });
  if ((await corriendo(pa, SEL)) !== 0) fallo("fuera de pantalla quedan animaciones en marcha");
  const f0 = await ciclo(pa, SEL);
  await pa.waitForTimeout(2600);
  if ((await ciclo(pa, SEL)) !== f0) fallo("fuera de pantalla el ciclo sigue avanzando");
  await pa.locator(SEL).scrollIntoViewIfNeeded();
  await pa.waitForFunction((q) => !document.querySelector(q).hasAttribute("data-fuera"), SEL, { timeout: 5000 });
  await pa.waitForTimeout(1800);
  if ((await ciclo(pa, SEL)) <= f0) fallo("al volver a la pantalla la animación no se reanuda");
  // 3. Pestaña oculta: se detiene y vuelve al mostrarse.
  await pa.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
  if (!(await pa.evaluate(() => "oculta" in document.documentElement.dataset)) || (await corriendo(pa, SEL)) !== 0) fallo("con la pestaña oculta las animaciones siguen en marcha");
  const o0 = await ciclo(pa, SEL);
  await pa.waitForTimeout(2200);
  if ((await ciclo(pa, SEL)) !== o0) fallo("con la pestaña oculta el ciclo sigue avanzando");
  await pa.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); });
  await pa.waitForTimeout(1800);
  if ((await ciclo(pa, SEL)) <= o0) fallo("al mostrar la pestaña la animación no se reanuda");
  // 4. El botón pausa y reanuda todas: demostraciones, recorrido y demo en vivo.
  await botonAnim.click();
  if ((await pa.evaluate(() => document.documentElement.dataset.anim)) !== "pausa") fallo("«Pausar animaciones» no pone el estado en pausa");
  const reanudar = pa.getByRole("button", { name: "Reanudar animaciones" });
  if (!(await reanudar.isVisible()) || (await pa.getByRole("button", { name: "Pausar animaciones" }).count())) fallo("el botón no cambia a «Reanudar animaciones»");
  if ((await corriendo(pa, SEL)) !== 0 || (await corriendo(pa, "#demo-sinred")) !== 0 || (await corriendo(pa, "#demo-dia")) !== 0) fallo("en pausa quedan animaciones en marcha");
  const p0 = await ciclo(pa, SEL);
  await pa.waitForTimeout(2200);
  if ((await ciclo(pa, SEL)) !== p0) fallo("en pausa el ciclo sigue avanzando");
  await pa.locator(".recorrido").scrollIntoViewIfNeeded();
  await pa.waitForTimeout(400);
  const barraPausada = await pa.evaluate(() => [...document.querySelectorAll(".recorrido-barra i")].every((i) => i.getAnimations().every((a) => a.playState !== "running")));
  if (!barraPausada) fallo("en pausa el recorrido sigue avanzando");
  await reanudar.click();
  if ((await pa.evaluate(() => document.documentElement.dataset.anim)) !== "marcha") fallo("«Reanudar animaciones» no devuelve la marcha");
  await pa.locator(SEL).scrollIntoViewIfNeeded();
  await pa.waitForTimeout(2000);
  if ((await ciclo(pa, SEL)) <= p0) fallo("tras reanudar la animación no avanza");
  if ((await corriendo(pa, SEL)) < 5) fallo("tras reanudar no hay animaciones en marcha");
  // 5. Contenido accesible: cada escena es decorativa y lleva su texto alternativo equivalente; las paradas del día enlazan a su módulo.
  const escenas = await pa.evaluate(() => [...document.querySelectorAll(".tj-escena")].map((e) => ({ oculta: e.getAttribute("aria-hidden") === "true", alt: e.previousElementSibling?.className === "sr-only" ? e.previousElementSibling.textContent.length : 0 })));
  if (escenas.length !== 8 || escenas.some((e) => !e.oculta || e.alt < 20)) fallo(`las ocho escenas animadas deben ser decorativas y llevar texto alternativo (${JSON.stringify(escenas)})`);
  const paradas = await pa.locator(".dia-parada a").evaluateAll((l) => l.map((a) => ({ href: a.getAttribute("href"), visible: a.getBoundingClientRect().width > 0 && getComputedStyle(a).opacity === "1" })));
  const esperadas = ["/es/producto/fichaje/", "/es/producto/rondas/", "/es/producto/cuadrantes/", "/es/producto/partes/"];
  if (paradas.length !== 4 || paradas.some((x, k) => x.href !== esperadas[k] || !x.visible)) fallo(`las paradas del día deben enlazar a su módulo y verse siempre (${JSON.stringify(paradas)})`);
  for (const [i, h] of [["tj-fichaje", /Foto de evidencia opcional/], ["tj-horas", /Vista del operador[\s\S]*Vista de la empresa/], ["tj-zona", /Lectura al fichar/]]) {
    const texto = await pa.locator(`article[aria-labelledby="${i}"]`).innerText();
    if (!h.test(texto)) fallo(`${i}: falta su texto visible (${h})`);
  }
  if (/reconocimiento facial/i.test(await pa.locator('article[aria-labelledby="tj-fichaje"] .tj-camara').innerText())) fallo("la escena del fichaje habla de reconocimiento facial");
  const almacenA = await pa.evaluate(() => ({ c: document.cookie, n: localStorage.length + sessionStorage.length }));
  if (almacenA.c || almacenA.n) fallo(`las animaciones guardan datos: ${JSON.stringify(almacenA)}`);
  if (!SIN_CAPTURAS) {
    await pa.locator("#demo-dia").scrollIntoViewIfNeeded();
    await pa.waitForTimeout(1500);
    await pa.locator("#demo-dia").screenshot({ path: join(CAPTURAS, "1280_animacion_dia.png") });
  }
  await pa.close();
  await ctxA.close();
  ok("animaciones: bucle que vuelve a empezar, pausa fuera de pantalla, con la pestaña oculta y con el botón, textos alternativos y enlaces a su módulo");

  // Movimiento reducido: sin avance automático y con el botón para reanudar.
  const ctxAR = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const par = await ctxAR.newPage();
  await par.goto(BASE + "/es/", { waitUntil: "networkidle" });
  await par.evaluate(() => window.scrollTo(0, 2200));
  await par.locator(SEL).scrollIntoViewIfNeeded();
  await par.waitForTimeout(1500);
  if ((await par.evaluate(() => document.documentElement.dataset.anim)) !== "quieta" || (await par.evaluate(() => "bucles" in document.documentElement.dataset))) fallo("con movimiento reducido las animaciones no empiezan quietas");
  if (!(await par.getByRole("button", { name: "Reanudar animaciones" }).isVisible())) fallo("con movimiento reducido falta el botón «Reanudar animaciones»");
  if ((await hayAnimaciones(par, SEL)) !== 0 || (await par.evaluate((q) => document.querySelector(q).hasAttribute("data-visible"), SEL))) fallo("con movimiento reducido avanzan solas las demostraciones");
  if (await par.evaluate(() => document.querySelector(".recorrido-barra")?.dataset.activa === "1")) fallo("con movimiento reducido el recorrido avanza solo");
  const opaco = await par.evaluate(() => [".tj-estado", ".tj-recibo", ".tj-fase-3", ".tj-rp"].map((q) => getComputedStyle(document.querySelector(q)).opacity));
  if (opaco.some((o) => o === "0")) fallo(`con movimiento reducido el estado final no se ve completo (${opaco})`);
  await par.getByRole("button", { name: "Reanudar animaciones" }).click();
  await par.locator(SEL).scrollIntoViewIfNeeded();
  await par.waitForFunction((q) => document.querySelector(q).hasAttribute("data-visible"), SEL, { timeout: 5000 });
  if ((await par.evaluate(() => document.documentElement.dataset.anim)) !== "marcha" || (await corriendo(par, SEL)) < 5) fallo("«Reanudar animaciones» no pone en marcha las animaciones con movimiento reducido");
  await par.getByRole("button", { name: "Pausar animaciones" }).click();
  if ((await corriendo(par, SEL)) !== 0) fallo("con movimiento reducido, tras pausar siguen animaciones en marcha");
  await par.close();
  await ctxAR.close();
  ok("movimiento reducido: empiezan quietas con el estado final completo, y el botón «Reanudar animaciones» las pone en marcha y las pausa");

  // Sin JavaScript: el estado final, completo y quieto.
  const ctxSJ = await browser.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
  const psj = await ctxSJ.newPage();
  await psj.goto(BASE + "/es/", { waitUntil: "load" });
  const sj = await psj.evaluate(() => ({ bucles: "bucles" in document.documentElement.dataset, opaco: [".tj-estado", ".tj-recibo", ".tj-fase-3", ".tj-hitos li", ".dia-parada"].map((q) => getComputedStyle(document.querySelector(q)).opacity), animando: [...document.querySelectorAll("[data-bucle]")].flatMap((e) => e.getAnimations({ subtree: true })).filter((a) => a instanceof CSSAnimation && a.playState === "running").length }));
  if (sj.bucles || sj.opaco.some((o) => o === "0") || sj.animando) fallo(`sin JavaScript las demostraciones no se ven completas y quietas (${JSON.stringify(sj)})`);
  await ctxSJ.close();
  ok("sin JavaScript: las demostraciones se ven completas y quietas");

  // Demo en vivo de /probar: el botón global la detiene y la reanuda.
  const ctxPV = await contexto(1280, 900);
  const ppv = await ctxPV.newPage();
  await ppv.goto(BASE + "/es/probar/", { waitUntil: "networkidle" });
  const kpiV = () => ppv.locator(".pr-kpis > div", { hasText: "Fichajes de hoy" }).locator("dd").innerText();
  await ppv.waitForTimeout(3200);
  await ppv.getByRole("button", { name: "Pausar animaciones" }).click();
  const v0 = await kpiV();
  await ppv.waitForTimeout(3300);
  if ((await kpiV()) !== v0) fallo("con «Pausar animaciones» la demo en vivo de /probar sigue avanzando");
  await ppv.getByRole("button", { name: "Reanudar animaciones" }).click();
  await ppv.waitForTimeout(3300);
  if ((await kpiV()) === v0) fallo("con «Reanudar animaciones» la demo en vivo de /probar no avanza");
  await ctxPV.close();
  ok("/probar: «Pausar animaciones» detiene la demo en vivo y «Reanudar animaciones» la reanuda");

  // 390 px: el botón cabe, se ve y no desborda.
  const ctxAM = await contexto(390, 844);
  const pam = await ctxAM.newPage();
  await pam.goto(BASE + "/es/", { waitUntil: "networkidle" });
  const cm = await pam.getByRole("button", { name: "Pausar animaciones" }).boundingBox();
  if (!cm || cm.height < 43.5 || cm.x < 0 || cm.x + cm.width > 390) fallo("a 390 px el botón «Pausar animaciones» no cabe o es menor de 44 px");
  if (!SIN_CAPTURAS) {
    await pam.locator("#demo-horas").scrollIntoViewIfNeeded();
    await pam.waitForTimeout(9000);
    await pam.locator("#demo-horas").screenshot({ path: join(CAPTURAS, "390_animacion_horas.png") });
  }
  await ctxAM.close();
  ok("animaciones a 390 px: botón visible de 44 px");

  // ---------- Fichaje: anillo de marcas y proximidad continua ----------
  console.log("Fichaje (anillo) y proximidad (color continuo)");
  {
    const ctxF = await contexto(1280, 900);
    const pz = await ctxF.newPage();
    await pz.goto(BASE + "/es/", { waitUntil: "networkidle" });
    await pz.evaluate(() => { document.querySelector("#demo-modulos").dataset.cicloMs = "600000"; });
    await pz.locator("#demo-modulos").scrollIntoViewIfNeeded();
    await pz.waitForFunction(() => document.querySelector("#demo-modulos").hasAttribute("data-visible"), null, { timeout: 5000 });
    const enT = (art, t) => pz.evaluate(([a, ms]) => document.querySelector(`article[aria-labelledby="${a}"]`).getAnimations({ subtree: true }).forEach((x) => { x.pause(); x.currentTime = ms; }), [art, t]);
    const rgb = (c) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    // Anillo: 36 marcas que se encienden en secuencia; rostro dibujado (sin foto); al completarse, el círculo se llena con el visto.
    const anillo = await pz.evaluate(() => {
      const a = document.querySelector('article[aria-labelledby="tj-fichaje"]');
      return { marcas: a.querySelectorAll(".tj-marca").length, rostro: !!a.querySelector(".tj-cara path"), foto: a.querySelectorAll("img, image, canvas, video").length, rotulo: a.querySelector(".tj-etiqueta")?.textContent.trim() };
    });
    if (anillo.marcas !== 36 || !anillo.rostro || anillo.foto) fallo(`fichaje: el anillo debe tener 36 marcas y un rostro dibujado sin foto (${JSON.stringify(anillo)})`);
    if (anillo.rotulo !== "Foto de evidencia opcional") fallo(`fichaje: falta el rótulo visible «Foto de evidencia opcional» (${anillo.rotulo})`);
    const encendidas = async (t) => { await enT("tj-fichaje", t); return pz.evaluate(() => [...document.querySelectorAll('article[aria-labelledby="tj-fichaje"] .tj-marca')].filter((m) => getComputedStyle(m).backgroundColor === "rgb(47, 107, 8)").length); };
    const n1 = await encendidas(900), n2 = await encendidas(1500), n3 = await encendidas(2500);
    if (!(n1 > 0 && n1 < n2 && n2 < 36 && n3 === 36)) fallo(`fichaje: las marcas no se encienden en secuencia (${n1}, ${n2}, ${n3} de 36)`);
    const estadoAnillo = async (t) => { await enT("tj-fichaje", t); return pz.evaluate(() => { const a = document.querySelector('article[aria-labelledby="tj-fichaje"]'); const o = (q) => Number(getComputedStyle(a.querySelector(q)).opacity); return { cara: o(".tj-cara"), visto: o(".tj-visto"), estado: o(".tj-estado"), recibo: o(".tj-recibo") }; }); };
    const e0 = await estadoAnillo(1200), e1 = await estadoAnillo(4800);
    if (!(e0.cara > 0.9 && e0.visto < 0.05 && e0.estado < 0.05)) fallo(`fichaje: durante el anillo se ve el rostro y aún no el visto (${JSON.stringify(e0)})`);
    if (!(e1.cara < 0.05 && e1.visto > 0.95 && e1.estado > 0.95 && e1.recibo > 0.95)) fallo(`fichaje: al completarse el anillo se ve el visto, la entrada registrada y el recibo (${JSON.stringify(e1)})`);
    const textoFichaje = await pz.locator('article[aria-labelledby="tj-fichaje"]').innerText();
    if (!/Entrada registrada, 08:59/.test(textoFichaje) || !/Recibo/.test(textoFichaje) || /reconoce|identifica a/i.test(textoFichaje)) fallo("fichaje: falta «Entrada registrada, 08:59» y el recibo, o afirma reconocer personas");
    // Proximidad: la distancia baja de 120 a 8 m sin saltos y el color pasa de rojo a verde por naranja y amarillo, de forma continua.
    const muestras = [];
    for (let t = 400; t <= 8800; t += 200) {
      await enT("tj-zona", t);
      muestras.push(await pz.evaluate(() => {
        const a = document.querySelector('article[aria-labelledby="tj-zona"]');
        const c = (q, p) => getComputedStyle(a.querySelector(q))[p];
        const visible = [...a.querySelectorAll(".tj-tramo")].filter((x) => Number(getComputedStyle(x).opacity) > 0.5).map((x) => x.textContent.trim());
        return { dm: Number(getComputedStyle(a.querySelector(".tj-dist")).getPropertyValue("--dm")), punto: c(".tj-punto", "backgroundColor"), trazo: c(".tj-via", "stroke"), pastilla: c(".tj-prox-pastilla", "backgroundColor"), medidor: c(".tj-pista-prox i", "backgroundColor"), anillo: c(".tj-zona-aro", "stroke"), escala: getComputedStyle(a.querySelector(".tj-pista-prox i")).transform, etiquetas: visible, pos: a.querySelector(".tj-punto").getBoundingClientRect().left };
      }));
    }
    const dms = muestras.map((m) => m.dm);
    if (dms[0] < 118 || dms.at(-1) > 9) fallo(`proximidad: la distancia no va de unos 120 m a 8 m (${dms[0]} → ${dms.at(-1)})`);
    for (let k = 1; k < dms.length; k++) if (dms[k] > dms[k - 1] || dms[k - 1] - dms[k] > 4.5) fallo(`proximidad: la distancia salta o sube entre muestras (${dms[k - 1]} → ${dms[k]})`);
    const dist = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
    for (const clave of ["punto", "trazo", "pastilla", "medidor", "anillo"]) {
      for (let k = 1; k < muestras.length; k++) if (dist(muestras[k][clave], muestras[k - 1][clave]) > 34) fallo(`proximidad: el color de «${clave}» salta entre muestras (${muestras[k - 1][clave]} → ${muestras[k][clave]})`);
      const distintos = new Set(muestras.map((m) => m[clave])).size;
      if (distintos < 20) fallo(`proximidad: el color de «${clave}» cambia por saltos (solo ${distintos} valores distintos en ${muestras.length} muestras)`);
    }
    const [r0, g0] = rgb(muestras[0].punto), [r1, g1] = rgb(muestras.at(-1).punto);
    if (!(r0 > 180 && g0 < 80 && g1 > 120 && r1 < 80)) fallo(`proximidad: el punto no pasa de rojo a verde (${muestras[0].punto} → ${muestras.at(-1).punto})`);
    const amarillo = muestras.some((m) => { const [r, g, b] = rgb(m.punto); return r > 200 && g > 170 && b < 60; });
    const naranja = muestras.some((m) => { const [r, g, b] = rgb(m.punto); return r > 220 && g > 100 && g < 150 && b < 60; });
    if (!amarillo || !naranja) fallo("proximidad: el color no pasa por naranja y amarillo");
    const movimiento = muestras.map((m) => m.pos);
    for (let k = 1; k < movimiento.length; k++) if (Math.abs(movimiento[k] - movimiento[k - 1]) > 12) fallo(`proximidad: el punto salta de posición (${movimiento[k - 1]} → ${movimiento[k]})`);
    if (!(movimiento.at(-1) - movimiento[0] > 60)) fallo("proximidad: el punto no recorre la trayectoria");
    const secuencia = [...new Set(muestras.map((m) => m.etiquetas.join("")))].filter(Boolean);
    if (secuencia.join(",") !== "Fuera,Lejos,Cerca,Dentro") fallo(`proximidad: las etiquetas no van Fuera, Lejos, Cerca y Dentro (${secuencia.join(",")})`);
    if (muestras.some((m) => m.etiquetas.length > 1)) fallo("proximidad: dos etiquetas a la vez");
    const textoZona = await pz.locator('article[aria-labelledby="tj-zona"] .tj-escena').innerText();
    if (!/Si ficharas en este punto, el servidor respondería así\. La posición solo se toma al fichar\./.test(textoZona)) fallo("proximidad: falta el pie «Si ficharas en este punto…»");
    if (/seguimiento|tiempo real|en directo|rastre/i.test(textoZona)) fallo("proximidad: sugiere seguimiento continuo");
    // Contraste AA del texto de cada etiqueta sobre el fondo real de la pastilla en cada muestra.
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const peor = Math.min(...muestras.map((m) => cr([29, 29, 27], rgb(m.pastilla))));
    if (peor < 4.5) fallo(`proximidad: el contraste del texto de la etiqueta baja de 4,5:1 (${peor.toFixed(2)})`);
    ok(`fichaje: anillo de 36 marcas en secuencia (${n1}, ${n2}, ${n3}) y círculo con visto; proximidad: ${muestras.length} muestras, distancia ${dms[0]} → ${dms.at(-1)} m, color continuo, etiquetas Fuera, Lejos, Cerca y Dentro, contraste mínimo ${peor.toFixed(1)}:1`);
    await ctxF.close();
    // Movimiento reducido: sin animación, el estado final (anillo completo, visto, Dentro a 8 m en verde).
    const ctxQ = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const pq2 = await ctxQ.newPage();
    await pq2.goto(BASE + "/es/", { waitUntil: "networkidle" });
    const fin = await pq2.evaluate(() => {
      const f = document.querySelector('article[aria-labelledby="tj-fichaje"]');
      const z = document.querySelector('article[aria-labelledby="tj-zona"]');
      const o = (el, q) => Number(getComputedStyle(el.querySelector(q)).opacity);
      return { marcas: [...f.querySelectorAll(".tj-marca")].every((m) => getComputedStyle(m).backgroundColor === "rgb(47, 107, 8)"), visto: o(f, ".tj-visto"), cara: o(f, ".tj-cara"), dentro: o(z, ".tj-tramo-4"), fuera: o(z, ".tj-tramo-1"), dm: getComputedStyle(z.querySelector(".tj-dist")).getPropertyValue("--dm"), punto: getComputedStyle(z.querySelector(".tj-punto")).backgroundColor, animando: document.querySelectorAll("#demo-modulos *").length && [...document.querySelector("#demo-modulos").getAnimations({ subtree: true })].filter((a) => a instanceof CSSAnimation).length };
    });
    if (!(fin.marcas && fin.visto > 0.95 && fin.cara < 0.05 && fin.dentro > 0.95 && fin.fuera < 0.05 && fin.dm.trim() === "8" && fin.punto === "rgb(46, 158, 60)" && fin.animando === 0)) fallo(`movimiento reducido: no se ve el estado final quieto (${JSON.stringify(fin)})`);
    else ok("movimiento reducido: anillo completo con el visto y proximidad en «Dentro, 8 m», sin animaciones");
    await ctxQ.close();
  }

  // ---------- Contacto, agenda, contrato de encargo, casos de precio, estado por función y registro de jornada ----------
  console.log("Contacto, agenda y páginas nuevas");
  {
    const ctxC = await contexto(1280, 900);
    const pc = await ctxC.newPage();
    const peticionesC = [];
    let vigilarC = false;
    pc.on("request", (r) => { if (vigilarC && !["GET", "HEAD"].includes(r.method())) peticionesC.push(`${r.method()} ${r.url()}`); });
    await pc.addInitScript(() => { window.__abiertos = []; window.open = (u) => { window.__abiertos.push(String(u)); return null; }; });
    await pc.goto(BASE + "/es/demo/", { waitUntil: "networkidle" });
    // Bloque «Contacta con nosotros».
    const bloque = pc.locator('.contacto[data-contacto="completo"]');
    const hrefsBloque = await bloque.locator("a.contacto-enlace").evaluateAll((l) => l.map((a) => ({ href: a.getAttribute("href"), texto: a.innerText.replace(/\s+/g, " ").trim() })));
    const por = (k) => hrefsBloque.find((x) => x.href.includes(k));
    const wa = hrefsBloque.find((x) => x.href.startsWith("https://wa.me/"));
    if (!wa || !wa.href.startsWith("https://wa.me/34607909202?text=") || !/WhatsApp \+34 607 90 92 02/.test(wa.texto)) fallo(`contacto: WhatsApp mal armado (${JSON.stringify(wa)})`);
    else if (!/Hola, me interesa .+ y me gustaría hablar con una persona\./.test(decodeURIComponent(wa.href.split("?text=")[1]))) fallo("contacto: el enlace de WhatsApp no lleva el saludo precargado");
    for (const d of ["ventas@opskron.com", "soporte@opskron.com", "info@opskron.com"]) if (!por(`mailto:${d}`)) fallo(`contacto: falta el correo ${d}`);
    if (!por("tel:+34607909202")) fallo("contacto: falta la llamada");
    const textoBloque = await bloque.innerText();
    if (!/Consultas comerciales/.test(textoBloque) || !/Soporte para clientes/.test(textoBloque) || !/Información general/.test(textoBloque)) fallo("contacto: faltan las etiquetas de ventas, soporte e información general");
    if (/\b\d{1,2}[:.]\d{2}\s*(h|horas)?\b|lunes|viernes|de \d+ a \d+/i.test(textoBloque.replace(/\+34 607 90 92 02/g, ""))) fallo("contacto: sin horario en el JSON no debe mostrarse ninguna hora");
    if (!/Te respondemos el siguiente día hábil/.test(textoBloque)) fallo("contacto: falta «Te respondemos el siguiente día hábil»");
    if (!(await bloque.locator('a[href$="/es/legal/privacidad/"]').count()) || !/Nada sale de esta página hasta que pulsas un enlace/.test(textoBloque)) fallo("contacto: falta el texto de privacidad y su enlace");
    const otro = pc.locator('[data-prueba="otro-modelo"]');
    if (!(await otro.isVisible()) || !/¿Te interesa otro modelo de contratación\?/.test(await otro.innerText()) || !/Licencia sin pagos recurrentes, instalación a medida, varias empresas o hardware por proyecto: contacta con nosotros y agendamos\./.test(await otro.innerText())) fallo("contacto: falta el aviso destacado de otro modelo de contratación");
    if (!(await otro.locator('a[href$="/es/demo/#agendar"]').count())) fallo("contacto: el aviso no enlaza a la agenda");
    // Agenda: valida, arma el mensaje y abre el correo de ventas o WhatsApp, sin peticiones ni almacenamiento.
    const ag = pc.locator('[data-prueba="formulario-agenda"]');
    vigilarC = true;
    await ag.getByRole("button", { name: "Preparar correo a ventas" }).click();
    if (!(await pc.locator('[data-prueba="agenda-errores"]').isVisible())) fallo("agenda: enviar vacío no muestra los errores");
    await pc.fill("#agenda-nombre", "Persona de Ejemplo");
    await pc.fill("#agenda-empresa", "Limpiezas de Ejemplo");
    await pc.selectOption("#agenda-interes", "otro-modelo");
    await pc.selectOption("#agenda-canal", "llamada");
    await pc.fill("#agenda-fecha-0", "2027-01-05");
    await pc.fill("#agenda-hora-0", "10:30");
    await pc.fill("#agenda-fecha-1", "2027-01-07");
    await pc.fill("#agenda-hora-1", "16:00");
    if (!/Se abre tu aplicación de correo o de WhatsApp|se abre tu aplicación de correo o de WhatsApp/.test(await ag.innerText())) fallo("agenda: no dice que se abre tu aplicación de correo o de WhatsApp");
    await ag.getByRole("button", { name: "Preparar mensaje de WhatsApp" }).click();
    const abiertos = await pc.evaluate(() => window.__abiertos);
    if (abiertos.length !== 1 || !abiertos[0].startsWith("https://wa.me/34607909202?text=")) fallo(`agenda: WhatsApp no se abre con wa.me (${JSON.stringify(abiertos)})`);
    else {
      const msgWa = decodeURIComponent(abiertos[0].split("?text=")[1]);
      for (const x of ["Nombre: Persona de Ejemplo", "Empresa: Limpiezas de Ejemplo", "Me interesa: Otro modelo de contratación", "Canal preferido: Llamada", "1. martes 5 de enero de 2027 a las 10:30", "2. jueves 7 de enero de 2027 a las 16:00"]) if (!msgWa.includes(x)) fallo(`agenda: el mensaje de WhatsApp no incluye «${x}»`);
    }
    const listoWa = pc.locator('[data-prueba="agenda-lista"]');
    if (!(await listoWa.isVisible()) || !/No se envía nada hasta que lo mandes tú/.test(await listoWa.innerText())) fallo("agenda: tras preparar el mensaje debe decir que no se envía nada hasta que lo mandes tú");
    await listoWa.getByRole("button", { name: "Cambiar los datos" }).click();
    await pc.fill("#agenda-nombre", "Persona de Ejemplo");
    await pc.selectOption("#agenda-interes", "otro-modelo");
    await pc.fill("#agenda-fecha-0", "2027-01-05");
    await pc.fill("#agenda-hora-0", "10:30");
    await ag.getByRole("button", { name: "Preparar correo a ventas" }).click();
    const hrefAg = (await pc.locator('[data-prueba="agenda-enlace"]').getAttribute("href")) ?? "";
    if (!hrefAg.startsWith(`mailto:${DESTINO}?subject=`)) fallo(`agenda: el correo no va a ${DESTINO} (${hrefAg})`);
    else {
      const cuerpoAg = decodeURIComponent(hrefAg.split("&body=")[1] ?? "");
      if (!cuerpoAg.includes("Nombre: Persona de Ejemplo") || !cuerpoAg.includes("1. martes 5 de enero de 2027 a las 10:30")) fallo("agenda: el mailto no lleva el mensaje redactado");
    }
    const sosp = peticionesC.filter((x) => !/\bmailto:/.test(x));
    if (sosp.length) fallo(`agenda: hizo peticiones ${sosp.join(", ")}`);
    const almC = await pc.evaluate(() => ({ c: document.cookie, n: localStorage.length + sessionStorage.length }));
    if (almC.c || almC.n) fallo(`agenda: guarda datos en el navegador ${JSON.stringify(almC)}`);
    if (!SIN_CAPTURAS) { await pc.goto(BASE + "/es/demo/", { waitUntil: "networkidle" }); await pc.locator("#agendar").screenshot({ path: join(CAPTURAS, "1280_agenda.png") }); await pc.locator(".contacto-zona").screenshot({ path: join(CAPTURAS, "1280_contacto.png") }); }
    ok("contacto: WhatsApp con saludo, tres correos, llamada, sin horas, aviso de otro modelo; agenda arma el mensaje (WhatsApp y mailto) sin peticiones ni almacenamiento");

    // Llamada final de las secciones y pie: contacto en una línea y en el pie.
    await pc.goto(BASE + "/es/precios/", { waitUntil: "networkidle" });
    const linea = pc.locator('.contacto-linea[data-contacto="linea"]');
    if (!(await linea.count()) || !/WhatsApp \+34 607 90 92 02/.test(await linea.first().innerText()) || !(await linea.first().locator('a[href$="/es/demo/#agendar"]').count())) fallo("precios: la llamada final no lleva el contacto y la agenda");
    if (!/Te respondemos el siguiente día hábil/.test(await pc.locator('footer [data-contacto="pie"]').innerText())) fallo("el pie no dice «Te respondemos el siguiente día hábil»");
    // Casos de precio con cifras exactas (portada y precios).
    for (const ruta of ["/es/precios/", "/es/"]) {
      await pc.goto(BASE + ruta, { waitUntil: "networkidle" });
      const casos = await pc.locator('[data-prueba="casos-precio"] .caso-precio').evaluateAll((l) => l.map((c) => ({ id: c.dataset.caso, mes: c.querySelector('[data-prueba="caso-mes"]').innerText.replace(/\s+/g, " "), anio: c.querySelector('[data-prueba="caso-anio"]').innerText.replace(/\s+/g, " "), texto: c.innerText.replace(/\s+/g, " ") })));
      const esperado = { limpieza: ["130,00 €", "1300,00 €"], vigilancia: ["208,00 €", "2080,00 €"], mantenimiento: ["62,40 €", "624,00 €"], autonomo: ["29,00 €", "290,00 €"] };
      for (const [id, [mes, anio]] of Object.entries(esperado)) {
        const c = casos.find((x) => x.id === id);
        if (!c) { fallo(`${ruta}: falta el caso ${id}`); continue; }
        const n = (t) => t.replace(/\u00a0/g, " ");
        if (!n(c.mes).includes(mes) || !n(c.anio).includes(anio) || !/Sin IVA/.test(c.mes) || !/diez meses de doce/.test(c.texto)) fallo(`${ruta}: ${id} no da ${mes} al mes y ${anio} al año sin IVA (${c.mes} | ${c.anio})`);
      }
      if (!/mínimo de facturación del plan/.test(casos.find((x) => x.id === "autonomo")?.texto ?? "")) fallo(`${ruta}: el autónomo no explica el mínimo del plan`);
      const modulosPlan = await pc.locator('[data-prueba="casos-precio"] .casos-plan').count();
      if (modulosPlan !== 3) fallo(`${ruta}: falta «qué módulo entra en qué plan» (${modulosPlan} planes)`);
      if (!(await pc.locator('[data-prueba="casos-precio"] a[href*="/es/servicios/hardware/#sedes"]').count())) fallo(`${ruta}: falta el enlace a la calculadora de hardware`);
    }
    ok("casos de precio en portada y precios: 130, 208, 62,40 y 29 € al mes, 1300, 2080, 624 y 290 € al año, sin IVA, con módulos por plan y enlace al hardware");

    // Aviso de vulnerabilidades y security.txt; no hay tabla pública de estado ni hoja de ruta de normas.
    await pc.goto(BASE + "/es/producto/", { waitUntil: "networkidle" });
    if (await pc.locator('[data-prueba="estado-funcion"], #estado').count()) fallo("producto: no debe haber una tabla pública de estado por función");
    await pc.goto(BASE + "/es/seguridad-privacidad/", { waitUntil: "networkidle" });
    if (await pc.locator('[data-prueba="hoja-ruta-normas"], [data-prueba="estado-funcion"]').count() || /certificaci/i.test(await pc.locator("main").innerText())) fallo("seguridad: no debe haber hoja de ruta de normas ni mención a certificaciones");
    const vuln = pc.locator('[data-prueba="aviso-vulnerabilidades"]');
    if (!(await vuln.locator('a[href="mailto:seguridad@opskron.com"]').count()) || !(await vuln.locator('a[href="/.well-known/security.txt"]').count())) fallo("seguridad: falta el aviso de vulnerabilidades con seguridad@opskron.com y security.txt");
    if (!(await pc.locator('main a[href$="/es/seguridad-privacidad/registro-de-jornada/"]').count())) fallo("seguridad: falta el enlace al registro de jornada");
    const rSec = await ctxC.request.get(BASE + "/.well-known/security.txt");
    const tSec = await rSec.text();
    if (rSec.status() !== 200 || !/^Contact: mailto:seguridad@opskron\.com$/m.test(tSec) || !/^Expires: /m.test(tSec) || !/text\/plain/.test(rSec.headers()["content-type"] ?? "")) fallo(`security.txt no se sirve bien (${rSec.status()}, ${rSec.headers()["content-type"]})`);
    ok("seguridad: aviso de vulnerabilidades con seguridad@opskron.com y security.txt servido como texto; sin tabla de estado ni hoja de ruta de normas");

    // Contrato de encargo y datos del titular pendientes.
    await pc.goto(BASE + "/es/legal/encargo/", { waitUntil: "networkidle" });
    const encargo = await pc.locator(".texto-legal").innerText();
    if (!/Versión borrador-2026-12-19/.test(await pc.locator('[data-prueba="version-legal"]').innerText())) fallo("encargo: no muestra la versión borrador-2026-12-19");
    if (!/Borrador sujeto a revisión jurídica/.test(await pc.locator('[data-prueba="aviso-borrador"]').innerText())) fallo("encargo: falta el aviso de una línea");
    for (let n = 1; n <= 15; n++) if (!new RegExp(`(^|\\n)${n}\\. `).test(encargo)) fallo(`encargo: falta la cláusula ${n}`);
    for (const a of ["I", "II", "III", "IV", "V"]) if (!new RegExp(`Anexo ${a}\\.`).test(encargo)) fallo(`encargo: falta el anexo ${a}`);
    if ((encargo.match(/\[por completar antes de la apertura comercial\]/g) ?? []).length < 8) fallo("encargo: los campos del proveedor no se marcan «por completar»");
    if (!/\[empresa_nombre\]/.test(encargo)) fallo("encargo: faltan los campos de la empresa cliente");
    for (const ruta of ["/es/legal/aviso-legal/", "/es/legal/privacidad/"]) {
      await pc.goto(BASE + ruta, { waitUntil: "networkidle" });
      const t = await pc.locator(".texto-legal").innerText();
      const etiquetas = ["Denominación social", "Identificación fiscal", "Domicilio", "Datos registrales", "Correo de privacidad", "Correo de contacto"];
      const filasPend = await pc.locator(".datos-titular > div").evaluateAll((l) => l.map((d) => ({ et: d.querySelector("dt").textContent, v: d.querySelector("dd").textContent })));
      for (const et of etiquetas) if (!filasPend.some((f) => f.et === et && f.v === "[por completar antes de la apertura comercial]")) fallo(`${ruta}: la línea «${et}» no sale como «[por completar antes de la apertura comercial]»`);
      void t;
    }
    await pc.goto(BASE + "/es/", { waitUntil: "networkidle" });
    if (!(await pc.locator('footer a[href$="/es/legal/encargo/"]').count())) fallo("el pie no enlaza el contrato de encargo");
    ok("encargo: versión borrador-2026-12-19, aviso, 15 cláusulas y 5 anexos con el proveedor por completar; aviso legal y privacidad muestran los datos pendientes; enlace en el pie");

    // FAQ y registro de jornada.
    await pc.goto(BASE + "/es/preguntas-frecuentes/", { waitUntil: "networkidle" });
    const faq = await pc.locator(".faq").innerText();
    if (!/¿Cuenta un autónomo como trabajador activo\?/.test(faq) || !/¿Cómo se sale de la permanencia\?/.test(faq)) fallo("faq: faltan las dos preguntas nuevas");
    if (/plan gratis/i.test(await pc.title())) fallo("faq: el título sigue hablando solo del plan gratis");
    await pc.goto(BASE + "/es/seguridad-privacidad/registro-de-jornada/", { waitUntil: "networkidle" });
    const jornada = await pc.locator("main").innerText();
    for (const x of [/Qué guarda/, /Cuánto tiempo se conserva/, /Quién responde/, /Cuatro años/, /son orientativos/, /34\.9/, /Marca V/]) if (!x.test(jornada)) fallo(`registro de jornada: falta ${x}`);
    if (!(await pc.locator('a[href$="/es/legal/encargo/"]').count())) fallo("registro de jornada: falta el enlace al contrato de encargo");
    ok("FAQ con autónomo y permanencia, y página del registro de jornada con plazos, responsable y avisos orientativos");
    await ctxC.close();
    // 390 px: el bloque de contacto, la agenda y las tablas nuevas no desbordan y los controles son táctiles.
    const ctxCM = await contexto(390, 844);
    const pcm = await ctxCM.newPage();
    await pcm.goto(BASE + "/es/demo/", { waitUntil: "networkidle" });
    const pequenosC = await pcm.evaluate(() => [...document.querySelectorAll(".contacto-enlace, .contacto-respuesta a, .contacto-privacidad a, .agenda-botones button, #agendar input, #agendar select, .otro-modelo a")].filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 43.5).map((e) => `${e.tagName.toLowerCase()} ${Math.round(e.getBoundingClientRect().height)}px`));
    if (pequenosC.length) fallo(`demo a 390 px: controles de contacto menores de 44 px (${pequenosC.join(", ")})`);
    if (!SIN_CAPTURAS) { await pcm.locator("#agendar").screenshot({ path: join(CAPTURAS, "390_agenda.png") }); await pcm.locator(".contacto-zona").screenshot({ path: join(CAPTURAS, "390_contacto.png") }); }
    await ctxCM.close();
  }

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
