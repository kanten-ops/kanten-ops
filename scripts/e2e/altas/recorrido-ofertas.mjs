#!/usr/bin/env node
// Recorrido de navegador de las OFERTAS E INTERCAMBIOS DE TURNO sin red (parte B, cierre). Contra la app compilada (3300),
// el servidor simulado (54510) y la base alta_e2e recién reiniciada:
//   1. Ana abre «Intercambios» con red (se guarda en el móvil), corta la red, reabre la pantalla y ofrece un turno:
//      queda «Pendiente de envío». Al volver la red la primera respuesta del servidor se PIERDE y el reintento con la
//      misma clave no crea una segunda oferta;
//   2. Luis ve la oferta, corta la red, la acepta (queda pendiente) y al volver la red la aceptación llega UNA vez,
//      también con la primera respuesta perdida.
// Datos sintéticos. Capturas a 390 px con deviceScaleFactor 2.
import { BASE, chromium, contextoMovil, entrar, foto, id, ok, sql, terminar } from "./comun.mjs";

const A = id("tenant-a");
const nOfertas = () => Number(sql(`select count(*) from l4.oferta where tenant_id = '${A}'`));
const nAceptadas = () => Number(sql(`select count(*) from l4.oferta_estado where tenant_id = '${A}' and estado = 'aceptada'`));
const nMut = (tipo) => Number(sql(`select count(*) from altas.mutacion_cliente where tenant_id = '${A}' and tipo = '${tipo}'`));

async function irAIntercambios(page) {
  await page.getByRole("link", { name: /^Turnos/ }).first().click();
  await page.getByRole("link", { name: "Intercambios" }).click();
  await page.getByRole("heading", { name: "Intercambios" }).waitFor();
}
async function enviarAhora(page) {
  await page.getByRole("link", { name: /Cuenta/ }).first().click();
  await page.getByRole("button", { name: "Enviar ahora" }).click();
}
async function controlado(page) {
  // Sin que el service worker controle la página no puede servirla sin red: si aún no la controla, se recarga una vez con red.
  for (let i = 0; i < 2; i++) {
    if (await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 8000 }).then(() => true, () => false)) return true;
    await page.reload();
  }
  return false;
}
async function precacheado(page, ruta) {
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate(async (r) => Boolean(await caches.match(r, { ignoreSearch: true })), ruta)) return true;
    await page.waitForTimeout(500);
  }
  return false;
}

const nav = await chromium.launch({ args: ["--no-sandbox"] });
try {
  // ==== 1. Ana ofrece un turno sin red ================================================================
  const ctx = await contextoMovil(nav);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("  [pageerror]", e.message));
  await entrar(page, "ana@piloto.test");
  await page.waitForURL("**/app");
  await page.getByTestId("tarjeta-turno").first().waitFor();
  await irAIntercambios(page);
  await page.getByText("Nadie te ha ofrecido nada").waitFor();
  ok(await precacheado(page, "/app/intercambios"), "el service worker guarda la pantalla de intercambios para abrirla sin red");
  await page.waitForTimeout(2500); // deja terminar la descarga de los turnos candidatos
  await foto(page, "O01_ana_intercambios_con_red");
  const ofertasAntes = nOfertas();

  await ctx.setOffline(true);
  await page.reload();
  await page.getByRole("heading", { name: "Intercambios" }).waitFor({ timeout: 20000 });
  await page.getByTestId("copia-intercambios").waitFor();
  ok((await page.getByTestId("copia-intercambios").innerText()).includes("Sin conexión"), "sin red, intercambios se abre con lo último que se supo y lo dice");
  await page.getByRole("button", { name: "Ofrecer un turno mío" }).click();
  await page.getByLabel("Qué quiero").selectOption("intercambio");
  const hayCandidatos = (await page.getByLabel("Cambiar por").count()) === 1;
  ok(hayCandidatos || (await page.getByText(/No hay turnos de compañeros|Sin conexión: todavía no se guardaron/).count()) === 1, "para cambiar, sin red se ofrecen los turnos de compañeros guardados o se explica por qué no hay");
  await page.getByLabel("Qué quiero").selectOption("cesion");
  await foto(page, "O02_ana_sin_red_ofrecer");
  await page.getByRole("button", { name: "Guardar oferta" }).click();
  await page.getByText("Sin conexión: se guarda en tu móvil").waitFor();
  await page.getByTestId("oferta-pendiente").waitFor();
  ok(true, "sin red, la oferta queda guardada y se ve como «Pendiente de envío»");
  await foto(page, "O03_ana_oferta_pendiente");
  ok(nOfertas() === ofertasAntes, "y el servidor no ha recibido nada todavía");

  let perdidas = 0;
  await page.route("**/rpc/ofrecer_turno_idem", async (route) => {
    if (perdidas === 0) { perdidas++; await route.fetch(); await route.abort("connectionreset"); } else await route.continue();
  });
  await ctx.setOffline(false);
  for (let i = 0; i < 80 && nOfertas() < ofertasAntes + 1; i++) await page.waitForTimeout(250);
  await enviarAhora(page);
  await page.getByRole("link", { name: /^Turnos/ }).first().click();
  await page.getByRole("link", { name: "Intercambios" }).click();
  await page.waitForFunction(() => !document.querySelector("[data-testid=oferta-pendiente]"), null, { timeout: 60000 });
  await page.getByText("Mis ofertas (1)").waitFor();
  ok(perdidas === 1, "la primera respuesta del servidor se perdió");
  ok(nOfertas() === ofertasAntes + 1, "y aun así hay UNA sola oferta nueva: el reintento con la misma clave no la duplica");
  ok(nMut("ofrecer_turno") === 1, "el servidor recuerda la clave de la oferta");
  await foto(page, "O04_ana_oferta_enviada");
  await page.waitForTimeout(8000);
  ok(nOfertas() === ofertasAntes + 1, "pasado el tiempo no se envía nada más");

  // ==== 2. Luis acepta sin red =========================================================================
  const ctxL = await contextoMovil(nav);
  const luis = await ctxL.newPage();
  luis.on("pageerror", (e) => console.log("  [pageerror luis]", e.message));
  await entrar(luis, "luis@piloto.test");
  await luis.waitForURL("**/app");
  await luis.getByTestId("saludo").waitFor();
  await irAIntercambios(luis);
  await luis.getByTestId("intercambios-para-mi").waitFor();
  ok(await precacheado(luis, "/app/intercambios"), "la pantalla de intercambios también está guardada en el móvil de Luis");
  await foto(luis, "O05_luis_oferta_para_mi");
  const aceptadasAntes = nAceptadas();
  ok(await controlado(luis), "el service worker ya controla la página de Luis");
  await luis.getByTestId("intercambios-para-mi").waitFor();
  await ctxL.setOffline(true);
  await luis.reload();
  await luis.getByTestId("intercambios-para-mi").waitFor({ timeout: 20000 });
  await luis.getByRole("button", { name: "Aceptar" }).first().click();
  await luis.getByText("Sin conexión: se guarda en tu móvil").waitFor();
  await luis.getByTestId("aceptacion-pendiente").waitFor();
  ok(true, "sin red, aceptar la oferta queda guardado y pendiente de envío (el botón desaparece: no se acepta dos veces)");
  await foto(luis, "O06_luis_aceptacion_pendiente");
  ok(nAceptadas() === aceptadasAntes, "el servidor no sabe aún nada de la aceptación");
  let perdidasL = 0;
  await luis.route("**/rpc/aceptar_oferta_idem", async (route) => {
    if (perdidasL === 0) { perdidasL++; await route.fetch(); await route.abort("connectionreset"); } else await route.continue();
  });
  await ctxL.setOffline(false);
  for (let i = 0; i < 80 && nAceptadas() < aceptadasAntes + 1; i++) await luis.waitForTimeout(250);
  await enviarAhora(luis);
  await luis.getByRole("link", { name: /^Turnos/ }).first().click();
  await luis.getByRole("link", { name: "Intercambios" }).click();
  await luis.waitForFunction(() => !document.querySelector("[data-testid=aceptacion-pendiente]") , null, { timeout: 60000 });
  ok(perdidasL === 1, "la primera respuesta a la aceptación se perdió");
  ok(nAceptadas() === aceptadasAntes + 1, "y aun así la oferta tiene UNA sola aceptación");
  ok(nMut("aceptar_oferta") === 1, "el servidor recuerda la clave de la aceptación");
  await foto(luis, "O07_luis_aceptada");
  await ctxL.close();
  await ctx.close();
} catch (e) {
  ok(false, `el recorrido se interrumpió: ${e.message}`);
  console.error(e);
} finally {
  await nav.close();
}
terminar();
