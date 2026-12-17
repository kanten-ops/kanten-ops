#!/usr/bin/env node
// Recorrido 5: la navegación nueva. Consola con secciones plegables, buscador, atajos y cajón en pantallas estrechas; app del
// trabajador con cuatro destinos fijos y «Más». Se prueba con todos los módulos contratados y con solo los básicos, a 1440 px
// y a 390 px, con capturas a deviceScaleFactor 2.
import { chromium, contexto, entrar, foto, ok, resultados, sql } from "./comun.mjs";
import { cuentaMas, cuentaMenu, irMas } from "../menu.mjs";

const T = "md5('kanten-e2e:tenant-a')::uuid";
const EXTRA = ["visitas", "activos", "cierre_nomina", "firma_hojas", "documentos_empleado", "asistente_ia"];
const fijarModulos = (activos) => {
  sql(`delete from core.modulo_tenant where tenant_id = ${T} and modulo in (${EXTRA.map((m) => `'${m}'`).join(",")})`);
  if (activos) sql(`insert into core.modulo_tenant (tenant_id, modulo, activo) values ${EXTRA.map((m) => `(${T}, '${m}', true)`).join(",")}`);
};
const nav = await chromium.launch({ args: ["--no-sandbox"] });
const principal = (p) => p.locator('nav[aria-label="Principal"]');
const alturas = (loc) => loc.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
let fallo = null;
let pagina = null;
try {
  // ======== Todos los módulos, escritorio ========
  fijarModulos(true);
  let ctx = await contexto(nav);
  let p = pagina = await ctx.newPage();
  p.on("pageerror", (e) => console.log("  [error de página]", e.message));
  p.setDefaultTimeout(30000);
  await entrar(p, "admin@piloto.test", true);
  await p.waitForURL("**/consola/planificacion");
  await principal(p).getByRole("link", { name: "Planificación" }).waitFor();
  ok((await cuentaMenu(p, /./)) === 23, `Escritorio, todos los módulos: las 23 entradas siguen en el menú (${await cuentaMenu(p, /./)})`);
  const botones = principal(p).locator(".menu-grupo-boton");
  ok((await botones.count()) === 6, "Escritorio: seis secciones (Planificación, Personas, Operaciones, Documentos y nómina, Conocimiento y asistente, Ajustes)");
  const abiertos = await botones.evaluateAll((b) => b.map((x) => x.getAttribute("aria-expanded")));
  ok(abiertos.join() === "true,false,false,false,false,false", `Escritorio: solo la sección de la página está abierta (${abiertos.join()})`);
  ok((await principal(p).getByRole("link", { name: "Planificación" }).getAttribute("aria-current")) === "page", "Escritorio: la entrada activa lleva aria-current");
  await foto(p, "90_consola_menu_plegado");
  await botones.nth(3).click();
  ok(await principal(p).getByRole("link", { name: "Nómina", exact: true }).isVisible(), "Escritorio: pulsar una sección la despliega");
  await foto(p, "91_consola_seccion_desplegada");
  const h = [...await alturas(principal(p).getByRole("link")), ...await alturas(botones)];
  ok(Math.min(...h) >= 44, `Escritorio: enlaces y secciones miden al menos 44 px de alto (mínimo ${Math.min(...h)})`);
  // Buscador
  await p.locator("#buscar-menu").fill("nomina");
  await principal(p).locator(".menu-resultados").getByRole("link").first().waitFor();
  const res = await principal(p).locator(".menu-resultados a").allInnerTexts();
  ok(/Nómina/.test(res[0]) && res.length >= 2, `Buscador: «nomina» (sin tilde) encuentra Nómina primero (${res.map((x) => x.split("\n")[0]).join(", ")})`);
  await foto(p, "92_consola_buscador");
  await p.locator("#buscar-menu").press("Enter");
  await p.waitForURL("**/consola/nomina");
  ok((await principal(p).locator('.menu-grupo[data-grupo="Documentos y nómina"] .menu-grupo-boton').getAttribute("aria-expanded")) === "true" && (await principal(p).getByRole("link", { name: "Nómina", exact: true }).getAttribute("aria-current")) === "page", "Buscador: Intro abre la primera coincidencia y su sección queda abierta y marcada");
  await p.locator("#buscar-menu").fill("zzzz");
  ok(/Sin resultados/.test(await principal(p).locator(".menu-resultados").innerText()), "Buscador: sin coincidencias lo dice");
  await p.locator("#buscar-menu").fill("");
  // Atajos
  await p.locator("main").click({ position: { x: 5, y: 5 } }).catch(() => {});
  await p.keyboard.press("g");
  await p.keyboard.press("c");
  await p.waitForURL("**/consola/contadores");
  ok(true, "Atajos: «g» y «c» llevan a Contadores de horas");
  await p.keyboard.press("/");
  ok(await p.evaluate(() => document.activeElement?.id) === "buscar-menu", "Atajos: «/» enfoca el buscador");
  // Teclado: Tab desde el buscador llega al primer botón de sección
  await p.keyboard.press("Tab");
  ok(await p.evaluate(() => document.activeElement?.classList.contains("menu-grupo-boton")), "Teclado: Tab pasa del buscador a las secciones");

  // ======== Todos los módulos, 390 px (cajón) ========
  const ctxE = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const e = await ctxE.newPage();
  e.on("pageerror", (x) => console.log("  [error de página estrecha]", x.message));
  e.setDefaultTimeout(30000);
  await entrar(e, "admin@piloto.test", true);
  await e.waitForURL("**/consola/planificacion");
  const boton = e.getByRole("button", { name: "Menú" });
  await boton.waitFor();
  ok(!(await principal(e).isVisible()), "390 px: el menú está cerrado y fuera del foco");
  ok((await boton.getAttribute("aria-expanded")) === "false", "390 px: el botón Menú anuncia aria-expanded=false");
  ok((await boton.boundingBox()).height >= 44, "390 px: el botón Menú mide 44 px");
  await foto(e, "93_consola_estrecha_cerrada");
  await boton.click();
  await principal(e).waitFor({ state: "visible" });
  ok(await e.evaluate(() => document.activeElement?.id) === "buscar-menu", "390 px: al abrir el cajón el foco pasa al buscador");
  await e.waitForTimeout(400);
  await foto(e, "94_consola_cajon_abierto");
  await e.keyboard.press("Escape");
  await e.waitForTimeout(300);
  ok(!(await principal(e).isVisible()) && (await e.evaluate(() => document.activeElement?.getAttribute("aria-label"))) === "Menú", "390 px: Escape cierra el cajón y devuelve el foco al botón");
  await boton.click();
  await principal(e).locator(".menu-grupo-boton").nth(1).click();
  await principal(e).getByRole("link", { name: "Personas", exact: true }).click();
  await e.waitForURL("**/consola/personas");
  await e.waitForTimeout(300);
  ok(!(await principal(e).isVisible()), "390 px: elegir una entrada navega y cierra el cajón");
  ok(await e.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "390 px: la consola no desborda en horizontal");
  await ctxE.close();

  // ======== Todos los módulos, app del trabajador a 390 px ========
  const ctxM = await contexto(nav, true);
  const m = await ctxM.newPage();
  m.on("pageerror", (x) => console.log("  [error de página móvil]", x.message));
  m.setDefaultTimeout(30000);
  await entrar(m, "ana@piloto.test");
  await m.waitForURL("**/app");
  await principal(m).waitFor();
  const itemsMovil = await principal(m).locator("a, button").count();
  ok(itemsMovil === 5, `App 390 px, todos los módulos: cinco destinos en la barra (${itemsMovil})`);
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "App 390 px: la barra no desborda");
  const hm = await alturas(principal(m).locator("a, button"));
  ok(Math.min(...hm) >= 44, `App 390 px: los destinos miden al menos 44 px (${Math.min(...hm)})`);
  const rotulos = await principal(m).locator("a, button").allInnerTexts();
  ok(["Inicio", "Turnos", "Fichaje", "Solicitudes", "Más"].every((x, i) => rotulos[i].includes(x)), `App 390 px: Inicio, Turnos, Fichaje, Solicitudes y Más (${rotulos.map((x) => x.trim()).join(" | ")})`);
  ok((await principal(m).getByRole("link", { name: "Inicio" }).getAttribute("aria-current")) === "page", "App: la pestaña activa lleva aria-current");
  await foto(m, "95_app_barra_cinco_destinos");
  await m.getByTestId("abrir-mas").click();
  await m.getByTestId("hoja-mas").waitFor();
  const grupos = await m.getByTestId("hoja-mas").locator("h3").allInnerTexts();
  const enlacesMas = await m.getByTestId("hoja-mas").getByRole("link").count();
  ok(grupos.join().toLowerCase() === "documentos,conocimiento,operaciones,mi cuenta" && enlacesMas === 7, `App: «Más» agrupa los 7 módulos restantes (${grupos.join(", ")}; ${enlacesMas} enlaces)`);
  ok(Math.min(...await alturas(m.getByTestId("hoja-mas").getByRole("link"))) >= 44, "App: los enlaces de «Más» miden al menos 44 px");
  await foto(m, "96_app_hoja_mas");
  await m.keyboard.press("Escape");
  ok(!(await m.getByTestId("hoja-mas").isVisible().catch(() => false)), "App: Escape cierra la hoja");
  await irMas(m, "Cuenta");
  await m.getByTestId("cerrar-sesion").waitFor();
  ok((await principal(m).getByTestId("abrir-mas").getAttribute("aria-current")) === "page", "App: dentro de Cuenta, «Más» queda marcado como la sección actual");
  // Sin red: «Más» sigue abriéndose y navega
  await ctxM.setOffline(true);
  await m.getByTestId("abrir-mas").click();
  ok(await m.getByTestId("hoja-mas").isVisible(), "App sin red: «Más» se abre igualmente");
  await m.keyboard.press("Escape");
  await ctxM.setOffline(false);
  await ctxM.close();
  await ctx.close();

  // ======== Solo los módulos básicos ========
  fijarModulos(false);
  ctx = await contexto(nav);
  p = pagina = await ctx.newPage();
  p.setDefaultTimeout(30000);
  await entrar(p, "admin@piloto.test", true);
  await p.waitForURL("**/consola/planificacion");
  await principal(p).getByRole("link", { name: "Planificación" }).waitFor();
  const nBasico = await cuentaMenu(p, /./);
  ok(nBasico === 14, `Escritorio, módulos básicos: 14 entradas, sin las de módulos (${nBasico})`);
  for (const n of ["Nómina", "Hojas de horas", "Asistente", "Visitas", "Activos y almacén"]) ok((await cuentaMenu(p, n)) === 0, `Escritorio, básicos: no hay «${n}»`);
  const ab2 = await principal(p).locator(".menu-grupo-boton").evaluateAll((b) => b.map((x) => x.getAttribute("aria-expanded")));
  ok(ab2.length === 5 && ab2.every((x) => x === "true"), `Escritorio, básicos: con pocas entradas el menú sale entero (${ab2.join()})`);
  await foto(p, "97_consola_menu_basico");
  await principal(p).locator(".menu-grupo-boton").nth(1).click();
  ok((await principal(p).locator(".menu-grupo-boton").nth(1).getAttribute("aria-expanded")) === "false", "Escritorio, básicos: se puede plegar una sección");
  await ctx.close();
  const ctxB = await contexto(nav, true);
  const b = await ctxB.newPage();
  b.setDefaultTimeout(30000);
  await entrar(b, "ana@piloto.test");
  await b.waitForURL("**/app");
  await principal(b).waitFor();
  ok((await principal(b).locator("a, button").count()) === 5, "App, básicos: sigue habiendo cinco destinos");
  ok((await cuentaMas(b, "Hojas")) === 0 && (await cuentaMas(b, "Asistente")) === 0 && (await cuentaMas(b, "Manuales")) === 1 && (await cuentaMas(b, "Cuenta")) === 1, "App, básicos: «Más» solo ofrece Manuales y Cuenta");
  await b.getByTestId("abrir-mas").click();
  await foto(b, "98_app_hoja_mas_basica");
  await ctxB.close();
  fijarModulos(true);
  fallo = null;
} catch (x) {
  fallo = x;
  console.log("FALLA recorrido 5:", x.message.split("\n").slice(0, 4).join(" | "));
  if (pagina) await foto(pagina, "99_fallo_5");
}
await nav.close();
console.log(`${resultados.filter((r) => r.cond).length}/${resultados.length} comprobaciones`);
process.exit(fallo || resultados.some((r) => !r.cond) ? 1 : 0);
