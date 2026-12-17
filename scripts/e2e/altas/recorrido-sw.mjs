#!/usr/bin/env node
// Recorrido que prueba el SERVICE WORKER de verdad en Chromium (no solo con la red cortada): registro y activación,
// pantallas guardadas al instalar, control de la página, respuestas servidas POR el service worker sin red, página de
// reserva para lo que no está guardado, nada del servidor de datos ni de las cargas internas en la caché, y la
// actualización de una versión nueva (skipWaiting + clientsClaim). Contra la app compilada (3300) y el servidor simulado.
import { readFileSync, writeFileSync } from "node:fs";
import { BASE, API, chromium, contextoMovil, entrar, foto, ok, terminar } from "./comun.mjs";

const nav = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const ctx = await contextoMovil(nav);
  const page = await ctx.newPage();

  // ==== 1. Registro y activación =====================================================================
  await page.goto(`${BASE}/acceso`);
  const reg = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    for (let i = 0; i < 60 && r.active?.state !== "activated"; i++) await new Promise((x) => setTimeout(x, 250));
    return { scope: r.scope, script: r.active?.scriptURL, estado: r.active?.state };
  });
  ok(reg.scope === `${BASE}/` && reg.script === `${BASE}/sw.js` && reg.estado === "activated", `el service worker se registra en «${reg.scope}» (${reg.script}) y queda activado`);
  const controla = await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 10000 }).then(() => true, () => false);
  ok(controla, "y toma el control de la página abierta (clientsClaim) sin esperar a otra visita");

  // ==== 2. Pantallas guardadas al instalar ==========================================================
  const guardado = await page.evaluate(async () => {
    const nombres = await caches.keys();
    const pre = nombres.find((n) => n.includes("precache"));
    const urls = pre ? (await (await caches.open(pre)).keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search) : [];
    return { nombres, urls };
  });
  const quiero = ["/~offline", "/acceso", "/app", "/app/planificacion", "/app/fichaje", "/app/solicitudes", "/app/intercambios", "/app/cuenta"];
  const faltan = quiero.filter((u) => !guardado.urls.some((x) => x === u || x.startsWith(`${u}?`)));
  ok(faltan.length === 0, `la caché de instalación guarda las pantallas de la app (${quiero.length}) y la de reserva${faltan.length ? `; faltan ${faltan.join(", ")}` : ""}`);
  ok(guardado.urls.filter((u) => u.startsWith("/_next/static/")).length >= 5, `y los archivos de la aplicación (${guardado.urls.filter((u) => u.startsWith("/_next/static/")).length} de /_next/static)`);

  // ==== 3. Sesión y datos, y luego sin red =================================================================
  await entrar(page, "ana@piloto.test");
  await page.waitForURL("**/app");
  await page.getByTestId("tarjeta-turno").first().waitFor();
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  const resp = await page.goto(`${BASE}/app/solicitudes`);
  ok(resp?.status() === 200 && resp.fromServiceWorker(), "sin red, la pantalla de solicitudes la sirve el service worker (response.fromServiceWorker)");
  await page.getByRole("heading", { name: "Solicitudes" }).waitFor();
  const resp2 = await page.goto(`${BASE}/app`);
  ok(resp2?.fromServiceWorker() === true, "y la de inicio también");
  await page.getByTestId("tarjeta-turno").first().waitFor();
  await foto(page, "S01_sw_inicio_sin_red");
  const resp3 = await page.goto(`${BASE}/consola/personas`);
  ok(resp3?.fromServiceWorker() === true && (await page.locator("h1").innerText()).length > 3, "una pantalla que no está guardada recibe la página de reserva del service worker, no el error del navegador");
  await foto(page, "S02_sw_pagina_de_reserva");
  await ctx.setOffline(false);

  // ==== 4. Lo que NO se guarda =========================================================================
  await page.goto(`${BASE}/app/planificacion`);
  await page.getByTestId("rango-semana-app").waitFor();
  await page.getByRole("link", { name: "Intercambios" }).click();
  await page.getByRole("heading", { name: "Intercambios" }).waitFor();
  await page.waitForTimeout(1500);
  const otras = await page.evaluate(async (api) => {
    const sal = { otroOrigen: [], rsc: [] };
    for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) {
      if (r.url.startsWith(api)) sal.otroOrigen.push(r.url);
      if (new URL(r.url).pathname.startsWith("/app") && /[?&]_rsc=/.test(r.url)) sal.rsc.push(r.url);
    }
    return sal;
  }, API);
  if (otras.rsc.length) console.log("  RSC en caché:", otras.rsc.slice(0, 5));
  ok(otras.otroOrigen.length === 0, "ninguna respuesta del servidor de datos (otro origen) queda en la caché del navegador: se pidieron datos y no hay rastro");
  ok(otras.rsc.length === 0, "tampoco las cargas internas de pantallas (RSC) de la zona /app, que lleva datos de la persona");

  // ==== 5. Actualización de una versión nueva ===========================================================
  // Se publica de verdad una versión distinta: se cambia el archivo public/sw.js que sirve la app y se restaura al terminar.
  const ruta = new URL("../../../public/sw.js", import.meta.url).pathname;
  const original = readFileSync(ruta, "utf8");
  let sirviendo = 0;
  ctx.on("request", (r) => { if (r.url().endsWith("/sw.js")) sirviendo++; });
  page.on("request", (r) => { if (r.url().endsWith("/sw.js")) sirviendo++; });
  writeFileSync(ruta, `${original}\n// versión de prueba ${Date.now()}\n`);
  const cambio = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    let cambios = 0;
    navigator.serviceWorker.addEventListener("controllerchange", () => { cambios++; });
    const antes = r.active?.scriptURL;
    await r.update();
    for (let i = 0; i < 60 && (cambios === 0 || r.active?.state !== "activated"); i++) await new Promise((x) => setTimeout(x, 250));
    return { cambios, antes, ahora: r.active?.scriptURL, estado: r.active?.state, instalando: Boolean(r.installing), esperando: Boolean(r.waiting) };
  });
  writeFileSync(ruta, original);
  ok(sirviendo >= 1, "al comprobar actualizaciones el navegador vuelve a pedir /sw.js");
  ok(cambio.cambios >= 1 && cambio.estado === "activated" && !cambio.esperando, "una versión nueva se activa sola (skipWaiting) y toma el control (clientsClaim), sin dejar la anterior esperando");
  const sigue = await page.evaluate(async () => (await caches.keys()).length > 0);
  ok(sigue, "y las pantallas guardadas siguen ahí tras la actualización");
  await ctx.close();
} catch (e) {
  ok(false, `el recorrido se interrumpió: ${e.message}`);
  console.error(e);
} finally {
  await nav.close();
}
terminar();
