#!/usr/bin/env node
// Recorrido de navegador de los campos secretos con «ojo» (src/componentes/CampoSecreto.tsx) y del marco de teléfono
// (src/componentes/MarcoMovil.tsx), contra el entorno local (scripts/entorno-local.sh arriba) y la empresa piloto simulada.
//   1. En escritorio (1440 px) la entrada se ve dentro de un teléfono de 390 por 844 px centrado y con el fondo de la página.
//   2. La contraseña de entrada tiene un botón de ojo accesible (aria-pressed, «Mostrar contraseña» y «Ocultar contraseña», 44 px),
//      que no pierde el foco, el valor ni el cursor, que funciona con el teclado y que deja intactos autoComplete e id.
//   3. El código del segundo factor se oculta solo al salir del campo; las contraseñas no.
//   4. Alta de cuenta, canje de invitación y recuperación de acceso: cada campo secreto tiene su ojo y son independientes.
//   5. La clave del asistente externo, ya dentro de la consola (pantalla completa, sin marco), tiene su ojo.
//   6. La app del trabajador (/app) cabe en el teléfono: la barra de pestañas se pega al borde del teléfono y no al de la ventana.
//   7. ?vista=completa quita el marco y se respeta al navegar dentro de la app; recargar sin él lo devuelve.
//   8. En 390 px (móvil real simulado y ventana estrecha de escritorio) no hay marco.
//   9. Nada de lo escrito se queda en localStorage, sessionStorage ni cookies.
// Datos sintéticos. Salida: una línea PASA o FALLA por comprobación y capturas en E2E_CAPTURAS. No cambia datos de la base.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_APP ?? "http://localhost:3100";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/opskron-entorno/capturas-secreto";
const CLAVE = "Prueba-2026!";
mkdirSync(SALIDA, { recursive: true });

let fallos = 0;
function ok(cond, texto) {
  if (!cond) fallos++;
  console.log(`${cond ? "PASA " : "FALLA"} ${texto}`);
}
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
const CONTEXTO = { locale: "es-ES", timezoneId: "Europe/Madrid", deviceScaleFactor: 2 };
const ESCRITORIO = { ...CONTEXTO, viewport: { width: 1440, height: 900 } };
const MOVIL = { ...CONTEXTO, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const VENTANA_ESTRECHA = { ...CONTEXTO, viewport: { width: 390, height: 844 } };
const cerca = (a, b, t = 12) => Math.abs(a - b) <= t;

const ojo = (page, id) => page.getByTestId(`ojo-${id}`);
const estado = (page, id) => page.locator(`#${id}`).evaluate((el) => ({
  tipo: el.type, valor: el.value, autocompletar: el.getAttribute("autocomplete"), enfocado: document.activeElement === el,
  mascara: getComputedStyle(el).webkitTextSecurity, desde: el.selectionStart, hasta: el.selectionEnd,
}));
const oculto = (e) => e.tipo === "password" || e.mascara === "disc";
const visible = (e) => e.tipo === "text" && e.mascara !== "disc";

async function entrar(page, correo, totpSecreto = null) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (totpSecreto) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(totpSecreto));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
}

// Lo que el navegador guarda: se busca en él cualquier cosa que la persona haya escrito en un campo secreto.
const almacenamiento = (page) => page.evaluate(() => {
  const volcar = (a) => JSON.stringify(Object.fromEntries(Array.from({ length: a.length }, (_, i) => [a.key(i), a.getItem(a.key(i))])));
  return `${volcar(localStorage)}\n${volcar(sessionStorage)}\n${document.cookie}`;
});

const navegador = await chromium.launch({ args: ["--no-sandbox"] });
const SECRETOS = ["Secreto-Prueba-77", "424242", "ABCD-EFGH-JKMN", "gem-ficticia-secreta"];
try {
  // 1. Escritorio: la entrada dentro del marco de teléfono
  const ctx = await navegador.newContext(ESCRITORIO);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await page.goto(`${BASE}/acceso`);
  await page.locator("#clave").waitFor();
  const tel = await page.locator(".marco-movil-telefono").boundingBox();
  ok(tel && cerca(tel.width, 390, 1) && cerca(tel.height, 844, 1), `Escritorio 1440: el marco mide 390 por 844 (mide ${tel?.width} por ${tel?.height})`);
  ok(tel && cerca(tel.x + tel.width / 2, 720, 12), "Escritorio 1440: el marco está centrado en la página");
  const fondo = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  ok(fondo === "rgb(246, 247, 244)", `Escritorio 1440: la página conserva su fondo (${fondo})`);
  const caja = await page.locator(".acceso-caja").boundingBox();
  ok(tel && caja && caja.x >= tel.x - 1 && caja.x + caja.width <= tel.x + tel.width + 1, "Escritorio 1440: el formulario de entrada cabe dentro del teléfono");
  await foto(page, "01_escritorio_entrada_en_marco");

  // 2. Ojo de la contraseña
  const b = ojo(page, "clave");
  const caja44 = await b.boundingBox();
  ok(caja44 && caja44.width >= 44 && caja44.height >= 44, `Ojo: objetivo táctil de al menos 44 px (${caja44?.width} por ${caja44?.height})`);
  ok((await b.getAttribute("aria-label")) === "Mostrar contraseña" && (await b.getAttribute("aria-pressed")) === "false", "Ojo: «Mostrar contraseña» y aria-pressed falso al empezar");
  ok((await page.getByRole("button", { name: "Mostrar contraseña", exact: true }).count()) === 1, "Ojo: el lector de pantalla lo encuentra por su nombre y por su rol");
  await page.locator("#clave").fill(SECRETOS[0]);
  await page.locator("#clave").evaluate((el) => { el.focus(); el.setSelectionRange(4, 9); });
  let e = await estado(page, "clave");
  ok(oculto(e) && e.autocompletar === "current-password", "Contraseña: empieza oculta y conserva autoComplete=current-password");
  await b.click();
  e = await estado(page, "clave");
  ok(visible(e) && e.valor === SECRETOS[0], "Ojo: pulsar muestra la contraseña sin cambiarla");
  ok(e.enfocado, "Ojo: pulsar con el ratón no quita el foco del campo");
  ok(e.desde === 4 && e.hasta === 9, `Ojo: el cursor y la selección se quedan donde estaban (${e.desde}-${e.hasta})`);
  ok((await b.getAttribute("aria-label")) === "Ocultar contraseña" && (await b.getAttribute("aria-pressed")) === "true", "Ojo: pasa a «Ocultar contraseña» y aria-pressed verdadero");
  ok(e.autocompletar === "current-password" && (await page.locator("#clave").getAttribute("id")) === "clave", "Ojo: autoComplete e id no cambian al mostrar");
  await foto(page, "02_contrasena_visible");
  await b.click();
  e = await estado(page, "clave");
  ok(oculto(e) && e.valor === SECRETOS[0] && (await b.getAttribute("aria-pressed")) === "false", "Ojo: pulsar otra vez la oculta y el valor sigue igual");

  // Teclado: del campo al ojo con Tab, Espacio para alternar, el foco se queda en el botón
  await page.locator("#clave").focus();
  await page.keyboard.press("Tab");
  ok((await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) === "Mostrar contraseña", "Teclado: Tab lleva del campo al botón del ojo");
  await page.keyboard.press("Space");
  e = await estado(page, "clave");
  ok(visible(e) && (await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) === "Ocultar contraseña", "Teclado: Espacio muestra y el foco se queda en el botón");
  await page.keyboard.press("Enter");
  ok(oculto(await estado(page, "clave")), "Teclado: Intro vuelve a ocultarla");
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  ok(visible(await estado(page, "clave")) && (await ojo(page, "clave").getAttribute("aria-pressed")) === "true", "Contraseña: al salir del campo se queda como la dejó la persona");
  await ojo(page, "clave").click();
  await page.locator("#clave").fill("");
  // El teclado del gestor de contraseñas: el campo sigue siendo un input con name e id estables.
  ok((await page.locator("#clave").evaluate((el) => el.tagName)) === "INPUT" && (await page.locator("form input[autocomplete=username]").count()) === 1, "Gestores de contraseñas: el correo (username) y la contraseña siguen en el mismo formulario");

  // 3. Código del segundo factor: se oculta al salir
  await entrar(page, "admin@piloto.test");
  await page.locator("#otp").waitFor();
  await foto(page, "03_segundo_factor_oculto");
  e = await estado(page, "otp");
  ok(oculto(e) && e.autocompletar === "one-time-code", "Código: empieza oculto y conserva autoComplete=one-time-code");
  const bo = ojo(page, "otp");
  ok((await bo.getAttribute("aria-label")) === "Mostrar código", "Código: el ojo dice «Mostrar código»");
  await page.locator("#otp").fill(SECRETOS[1]);
  await bo.click();
  e = await estado(page, "otp");
  ok(visible(e) && e.valor === SECRETOS[1] && e.enfocado, "Código: el ojo lo muestra, sin perder valor ni foco");
  await foto(page, "04_segundo_factor_visible");
  await page.getByRole("heading", { name: "Un paso más para entrar" }).click();
  e = await estado(page, "otp");
  ok(oculto(e) && e.valor === SECRETOS[1] && (await bo.getAttribute("aria-pressed")) === "false", "Código: al salir del campo se vuelve a ocultar y conserva el valor");
  await page.locator("#otp").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  ok(visible(await estado(page, "otp")), "Código: con el teclado, pasar del campo al ojo no lo oculta");
  await page.keyboard.press("Tab");
  ok(oculto(await estado(page, "otp")), "Código: con el teclado, salir del botón lo oculta");
  const guardado = await almacenamiento(page);
  ok(SECRETOS.every((s) => !guardado.includes(s)), "Nada de lo escrito queda en localStorage, sessionStorage ni cookies");
  await page.locator("#otp").fill(totp(TOTP_ADMIN_A));
  await page.getByRole("button", { name: "Verificar" }).click();
  await page.waitForURL("**/consola/**", { timeout: 20000 });

  // 5. Consola: pantalla completa, sin marco, y la clave del asistente externo con su ojo
  await page.waitForSelector(".consola");
  const consola = await page.locator(".consola").boundingBox();
  ok(consola && consola.width > 1300, `Consola a 1440: sigue a pantalla completa, sin marco (${consola?.width} px)`);
  ok((await page.locator("[data-marco]").getAttribute("data-marco")) === "no", "Consola: el contenedor no marca teléfono");
  await foto(page, "05_consola_pantalla_completa");
  await page.goto(`${BASE}/consola/asistente/externo`);
  await page.waitForLoadState("networkidle");
  if (await page.locator("#ie-clave").count()) {
    const bc = ojo(page, "ie-clave");
    ok((await bc.getAttribute("aria-label")) === "Mostrar clave", "Clave del asistente externo: el ojo dice «Mostrar clave»");
    await page.locator("#ie-clave").fill(SECRETOS[3]);
    await bc.click();
    e = await estado(page, "ie-clave");
    ok(visible(e) && e.valor === SECRETOS[3], "Clave del asistente externo: el ojo la muestra");
    await bc.click();
    ok(oculto(await estado(page, "ie-clave")), "Clave del asistente externo: y la oculta");
    await foto(page, "06_clave_asistente_externo");
    await page.locator("#ie-clave").fill("");
  } else {
    console.log("NV    Clave del asistente externo: la empresa piloto no tiene el módulo del asistente contratado; no se comprobó en navegador");
  }
  for (const quiosco of ["/quiosco"]) {
    await page.goto(`${BASE}${quiosco}`);
    await page.waitForLoadState("networkidle");
    ok((await page.locator("[data-marco]").getAttribute("data-marco")) === "no" && (await page.locator(".marco-movil-telefono").boundingBox()) === null, `${quiosco}: sigue a pantalla completa, sin marco`);
  }
  await page.goto(`${BASE}/grupo`);
  await page.waitForLoadState("networkidle");
  ok((await page.locator("[data-marco]").getAttribute("data-marco")) === "no", "/grupo: sigue a pantalla completa, sin marco");
  await ctx.close();

  // 4. Alta, invitación y recuperación (sin sesión)
  const ctx2 = await navegador.newContext(ESCRITORIO);
  const p2 = await ctx2.newPage();
  await p2.goto(`${BASE}/alta`);
  await p2.locator("#alta-clave").waitFor();
  ok((await p2.locator(".marco-movil-telefono").boundingBox())?.width === 390, "Alta en 1440: dentro del teléfono");
  ok((await p2.getByRole("button", { name: "Mostrar contraseña", exact: true }).count()) === 2, "Alta: la contraseña y su repetición tienen cada una su ojo");
  await p2.locator("#alta-clave").fill(SECRETOS[0]);
  await p2.locator("#alta-clave2").fill(SECRETOS[0]);
  await ojo(p2, "alta-clave").click();
  ok(visible(await estado(p2, "alta-clave")) && oculto(await estado(p2, "alta-clave2")), "Alta: mostrar una contraseña no muestra la otra");
  ok((await estado(p2, "alta-clave")).autocompletar === "new-password" && (await estado(p2, "alta-clave2")).autocompletar === "new-password", "Alta: conservan autoComplete=new-password");
  await foto(p2, "07_alta_en_marco");

  await p2.goto(`${BASE}/acceso/invitacion`);
  await p2.locator("#codigo").waitFor();
  ok((await ojo(p2, "codigo").getAttribute("aria-label")) === "Mostrar código", "Invitación: el código tiene su ojo");
  await p2.locator("#codigo").fill(SECRETOS[2]);
  ok(oculto(await estado(p2, "codigo")), "Invitación: el código se escribe oculto");
  await ojo(p2, "codigo").click();
  e = await estado(p2, "codigo");
  ok(visible(e) && e.valor === SECRETOS[2], "Invitación: el ojo muestra el código");
  await foto(p2, "08_invitacion_codigo_visible");

  await p2.goto(`${BASE}/acceso/invitacion/recuperar`);
  await p2.locator("#codigo").waitFor();
  ok((await p2.getByRole("button", { name: /^(Mostrar|Ocultar) (contraseña|código)$/ }).count()) === 3, "Recuperar acceso: el código y las dos contraseñas nuevas tienen su ojo");
  await p2.locator("#clave").fill(SECRETOS[0]);
  await ojo(p2, "clave").click();
  ok(visible(await estado(p2, "clave")) && oculto(await estado(p2, "clave2")) && oculto(await estado(p2, "codigo")), "Recuperar acceso: los tres ojos son independientes");
  await foto(p2, "09_recuperar_acceso");
  const guardado2 = await almacenamiento(p2);
  ok(SECRETOS.every((s) => !guardado2.includes(s)), "Alta, invitación y recuperación: nada de lo escrito queda en el almacenamiento del navegador");
  await ctx2.close();

  // 6. App del trabajador dentro del teléfono: lo fijo se pega al teléfono
  const ctx3 = await navegador.newContext(ESCRITORIO);
  const p3 = await ctx3.newPage();
  await entrar(p3, "ana@piloto.test");
  await p3.waitForURL("**/app**", { timeout: 20000 });
  await p3.locator(".movil-pestanas").waitFor();
  const tel3 = await p3.locator(".marco-movil-telefono").boundingBox();
  const barra = await p3.locator(".movil-pestanas").boundingBox();
  ok(tel3 && barra && cerca(barra.x, tel3.x, 1) && cerca(barra.width, 390, 1) && cerca(barra.y + barra.height, tel3.y + 844, 1), `App /app: la barra de pestañas se pega al borde inferior del teléfono (${Math.round(barra?.y + barra?.height)} frente a ${Math.round(tel3?.y + 844)})`);
  const pagina = await p3.evaluate(() => ({ ancho: document.documentElement.scrollWidth, ventana: window.innerWidth }));
  ok(pagina.ancho <= pagina.ventana, "App /app: la página no se desborda a los lados");
  await foto(p3, "10_app_en_marco");

  // 7. ?vista=completa
  await p3.goto(`${BASE}/app?vista=completa`);
  await p3.locator(".movil-pestanas").waitFor();
  ok((await p3.locator(".marco-movil-telefono").boundingBox()) === null && (await p3.evaluate(() => document.documentElement.hasAttribute("data-vista-completa"))), "?vista=completa: no hay marco");
  const barraCompleta = await p3.locator(".movil-pestanas").boundingBox();
  ok(barraCompleta && barraCompleta.y + barraCompleta.height >= 890 && barraCompleta.width <= 520, "?vista=completa: la app se ve como siempre, la barra pegada a la ventana");
  await foto(p3, "11_app_vista_completa");
  await p3.getByRole("link", { name: /Fichar|Fichaje/ }).first().click().catch(() => undefined);
  await p3.waitForTimeout(500);
  ok((await p3.locator(".marco-movil-telefono").boundingBox()) === null, "?vista=completa: se respeta al navegar dentro de la app");
  await p3.goto(`${BASE}/app`);
  await p3.locator(".movil-pestanas").waitFor();
  ok((await p3.locator(".marco-movil-telefono").boundingBox())?.width === 390, "Recargar sin el parámetro devuelve el marco");
  await ctx3.close();

  // 8. 390 px: sin marco, en móvil real simulado y en una ventana estrecha de escritorio
  for (const [nombre, opciones] of [["móvil real simulado", MOVIL], ["ventana de escritorio de 390 px", VENTANA_ESTRECHA]]) {
    const c = await navegador.newContext(opciones);
    const pm = await c.newPage();
    await pm.goto(`${BASE}/acceso`);
    await pm.locator("#clave").waitFor();
    ok((await pm.locator(".marco-movil-telefono").boundingBox()) === null, `390 px, ${nombre}: sin marco`);
    const a = await pm.locator(".acceso").boundingBox();
    ok(a && cerca(a.width, 390, 1), `390 px, ${nombre}: la entrada ocupa la pantalla entera (${a?.width} px)`);
    const bm = await ojo(pm, "clave").boundingBox();
    ok(bm && bm.width >= 44 && bm.height >= 44, `390 px, ${nombre}: el ojo mide al menos 44 px`);
    await pm.locator("#clave").fill(SECRETOS[0]);
    if (opciones.hasTouch) await ojo(pm, "clave").tap();
    else await ojo(pm, "clave").click();
    ok(visible(await estado(pm, "clave")), `390 px, ${nombre}: el ojo muestra la contraseña`);
    await foto(pm, `12_390_${opciones.hasTouch ? "movil" : "ventana"}`);
    ok((await pm.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)), `390 px, ${nombre}: sin desbordamiento horizontal`);
    await c.close();
  }
} finally {
  await navegador.close();
}
console.log(fallos === 0 ? "\nRecorrido de campos secretos y marco de teléfono completo: todo PASA." : `\n${fallos} comprobaciones FALLAN.`);
process.exit(fallos === 0 ? 0 : 1);
