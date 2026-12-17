#!/usr/bin/env node
// Recorrido de navegador (Chromium) de la PARTE B del bloque ALTAS: la app del trabajador sin red.
// Contra la app de Next compilada (puerto 3300, con service worker), el servidor simulado (54510) y la
// base alta_e2e. Una trabajadora (Ana) con su planificación publicada:
//   1. entra con red, mira su planificación y solicitudes (se guardan cifradas en el teléfono);
//   2. se corta la red y se REABRE la app (recarga completa servida por el service worker): sigue
//      dentro, ve su planificación, su saldo y las solicitudes con la marca de cuándo se actualizaron;
//   3. sin red ficha la entrada y pide vacaciones: ambas quedan guardadas en el teléfono;
//   4. vuelve la red, pero la primera respuesta del servidor a la solicitud se PIERDE (el servidor sí la
//      procesó): el reintento con la misma clave no crea una segunda solicitud;
//   5. todo llega UNA sola vez (fichaje y solicitud) y la planificación se refresca;
//   6. una solicitud con fechas ya pasadas, hecha sin red, la rechaza el servidor al volver y la app
//      lo explica; y con el token caducado también se abre la app sin red.
// Datos sintéticos. Capturas a deviceScaleFactor 2 (390 px) en SALIDA.
import { BASE, chromium, contextoMovil, entrar, foto, id, ok, sql, terminar } from "./comun.mjs";

const A = id("tenant-a");
const ANA = id("t-ana");
const nAus = () => Number(sql(`select count(*) from l4.ausencia where tenant_id = '${A}' and worker_ref = (select worker_ref from core.trabajador where id = '${ANA}')`));
const nEv = () => Number(sql(`select count(*) from ledger.evento e where e.tenant_id = '${A}' and e.worker_ref = (select worker_ref from core.trabajador where id = '${ANA}')`));
const sumar = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

const nav = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const ctx = await contextoMovil(nav);
  const page = await ctx.newPage();
  globalThis.__page = page;
  page.on("pageerror", (e) => console.log("  [pageerror]", e.message));
  if (process.env.E2E_DEPURAR) {
    await page.addInitScript(() => { if (window.navigation) window.navigation.addEventListener("navigate", (e) => console.log("NAVIGATE " + e.destination.url + " " + e.navigationType + " user=" + e.userInitiated + " " + new Error().stack.split("\n").slice(2, 7).join(" | "))); });
    page.on("console", (m) => m.text().startsWith("NAVIGATE") && console.log("  [navigate]", m.text().slice(0, 600)));
    page.on("console", (m) => /RSC|Falling|chunk/i.test(m.text()) && console.log("  [console]", m.text().slice(0, 200)));
    page.on("framenavigated", (f) => f === page.mainFrame() && console.log("  [nav]", f.url()));
    page.on("request", (r) => r.url().startsWith(BASE + "/app") && console.log("  [req]", r.method(), r.url().replace(BASE, ""), r.isNavigationRequest() ? "NAV" : "", r.headers()["rsc"] ? "RSC" : ""));
    page.on("requestfailed", (r) => r.url().startsWith(BASE + "/app") && console.log("  [fail]", r.url().replace(BASE, ""), r.failure()?.errorText));
  }

  // ==== 1. Con red =====================================================================================
  await entrar(page, "ana@piloto.test");
  await page.waitForURL("**/app");
  await page.getByTestId("saludo").waitFor();
  await page.getByTestId("tarjeta-turno").first().waitFor();
  await page.getByTestId("actualizado-en").filter({ hasText: "Actualizado" }).waitFor();
  await foto(page, "B01_con_red_inicio");
  await page.getByRole("link", { name: /Planificación/ }).first().click();
  await page.getByTestId("rango-semana-app").waitFor();
  await page.getByRole("link", { name: /Solicitudes/ }).first().click();
  await page.getByRole("heading", { name: "Solicitudes" }).waitFor();
  await page.getByRole("link", { name: /Fichaje/ }).first().click();
  await page.getByTestId("boton-fichar").waitFor();
  await page.getByRole("link", { name: /Cuenta/ }).first().click();
  await page.getByTestId("cerrar-sesion").waitFor();
  await page.getByRole("link", { name: /Inicio/ }).first().click();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  let listo = false;
  for (let i = 0; i < 60 && !listo; i++) {
    listo = await page.evaluate(async () => Boolean(await caches.match("/app/solicitudes", { ignoreSearch: true })) && Boolean(await caches.match("/app", { ignoreSearch: true })));
    if (!listo) await page.waitForTimeout(500);
  }
  ok(listo, "el service worker guarda las pantallas de la app para abrirlas sin red");
  const cacheOtroOrigen = await page.evaluate(async () => {
    for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) if (r.url.includes(":54510")) return r.url;
    return null;
  });
  ok(cacheOtroOrigen === null, "ninguna respuesta del servidor de datos queda en la caché del navegador (solo en el almacén cifrado)");
  const almacenado = await page.evaluate(async () => {
    const dbs = (await indexedDB.databases()).map((d) => d.name);
    return dbs;
  });
  ok(almacenado.some((n) => n && n.startsWith("kanten-sinred-")), "la copia de la planificación vive en el almacén cifrado de la cuenta");
  const claro = await page.evaluate(async () => {
    const nombre = (await indexedDB.databases()).map((d) => d.name).find((n) => n && n.startsWith("kanten-sinred-"));
    const db = await new Promise((res, rej) => { const r = indexedDB.open(nombre); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const filas = await new Promise((res) => { const t = db.transaction("documentos", "readonly").objectStore("documentos").getAll(); t.onsuccess = () => res(t.result); });
    db.close();
    const texto = JSON.stringify(filas);
    return { n: filas.length, legible: /Limpieza de oficinas|Sede Centro|Ana Ruiz/.test(texto) };
  });
  ok(claro.n >= 4 && !claro.legible, "las instantáneas (perfil, turnos, saldos, solicitudes) están cifradas: no hay texto legible");

  // ==== 2. Sin red: se reabre la app ====================================================================
  await ctx.setOffline(true);
  await page.reload();
  await page.getByTestId("saludo").waitFor({ timeout: 20000 });
  ok(true, "con la red cortada, recargar la app abre la pantalla de inicio sin error");
  await page.getByTestId("aviso-sin-red").waitFor();
  await page.getByTestId("tarjeta-turno").first().waitFor();
  ok((await page.getByTestId("actualizado-en").innerText()).includes("Datos guardados en el móvil"), "el inicio dice que son datos guardados en el móvil y desde cuándo");
  ok((await page.getByTestId("saldo-vacaciones").innerText()).includes("22"), "el saldo de vacaciones se ve sin red (22 días)");
  await foto(page, "B02_sin_red_inicio_reabierta");
  await page.getByRole("link", { name: /Planificación/ }).first().click();
  await page.getByTestId("actualizado-planificacion").waitFor();
  ok((await page.getByTestId("actualizado-planificacion").innerText()).includes("Sin conexión"), "la planificación avisa de que ves la copia guardada");
  ok((await page.getByTestId("tarjeta-turno").count()) >= 1 && (await page.getByText("Limpieza de oficinas").count()) >= 1, "y enseña los turnos publicados");
  await foto(page, "B03_sin_red_planificacion");

  // ==== 3. Sin red: ficha y pide vacaciones ================================================================
  const eventosAntes = nEv();
  const ausAntes = nAus();
  await page.getByRole("link", { name: /Fichaje/ }).first().click();
  await page.getByTestId("boton-fichar").waitFor();
  await page.waitForFunction(() => !document.querySelector("[data-testid=boton-fichar]").disabled);
  await page.getByTestId("boton-fichar").click();
  await page.getByTestId("recibo-ultimo").waitFor();
  await foto(page, "B04_sin_red_fichaje");
  await page.getByRole("link", { name: /Solicitudes/ }).first().click();
  await page.getByRole("button", { name: "Nueva solicitud" }).click();
  await page.getByLabel("Desde").fill(sumar(40));
  await page.getByLabel("Hasta").fill(sumar(42));
  await page.getByRole("button", { name: "Enviar" }).click();
  await page.getByText("Sin conexión: la solicitud queda guardada").waitFor();
  await page.getByTestId("solicitud-pendiente").waitFor();
  ok(true, "sin red, la solicitud de vacaciones queda guardada en el móvil como «Pendiente de envío»");
  await foto(page, "B05_sin_red_solicitud_pendiente");
  ok(nAus() === ausAntes && nEv() === eventosAntes, "y el servidor no ha recibido nada todavía");

  // ==== 4. Vuelve la red, pero se pierde la primera respuesta ==============================================
  let perdidas = 0;
  await page.route("**/rpc/solicitar_ausencia_idem", async (route) => {
    if (perdidas === 0) {
      perdidas++;
      await route.fetch(); // el servidor la procesa...
      await route.abort("connectionreset"); // ...pero la respuesta no llega
    } else {
      await route.continue();
    }
  });
  await ctx.setOffline(false);
  await page.getByText("Pendiente de envío").first().waitFor({ state: "hidden", timeout: 60000 }).catch(() => {});
  for (let i = 0; i < 80 && nAus() < ausAntes + 1; i++) await page.waitForTimeout(250);
  // El reintento es automático (espera exponencial con azar); se fuerza con «Enviar ahora» si aún espera.
  await page.getByRole("link", { name: /Cuenta/ }).first().click();
  await page.getByRole("button", { name: "Enviar ahora" }).click();
  await page.getByRole("link", { name: /Solicitudes/ }).first().click();
  await page.waitForFunction(() => !document.querySelector("[data-testid=solicitud-pendiente]"), null, { timeout: 60000 });
  ok(perdidas === 1, "la primera respuesta del servidor se perdió en el camino");
  ok(nAus() === ausAntes + 1, "y aun así existe UNA sola solicitud nueva: el reintento con la misma clave no la duplica");
  ok(nEv() === eventosAntes + 1, "el fichaje hecho sin red llegó al libro una sola vez");
  await page.getByText("En espera (1)").waitFor();
  await foto(page, "B06_con_red_enviada_una_vez");
  await page.waitForTimeout(12000);
  ok(nAus() === ausAntes + 1 && nEv() === eventosAntes + 1, "pasado el tiempo no se envía nada más: sigue siendo una sola vez");
  ok(sql(`select count(*) from altas.mutacion_cliente where tenant_id = '${A}'`) === "1", "el servidor recuerda la clave de idempotencia de la solicitud");

  // ==== 5. Rechazo del servidor explicado ==================================================================
  await ctx.setOffline(true);
  await page.getByRole("button", { name: "Nueva solicitud" }).click();
  await page.getByLabel("Desde").fill(sumar(-3));
  await page.getByLabel("Hasta").fill(sumar(-2));
  await page.getByRole("button", { name: "Enviar" }).click();
  await page.getByTestId("solicitud-pendiente").waitFor();
  await ctx.setOffline(false);
  await page.getByTestId("solicitud-rechazada").waitFor({ timeout: 60000 });
  const texto = await page.getByTestId("solicitud-rechazada").innerText();
  ok(/fechas ya habían pasado/.test(texto), "una solicitud con fechas ya pasadas, hecha sin red, la rechaza el servidor y la app explica por qué");
  await foto(page, "B07_rechazo_explicado");
  await page.getByRole("button", { name: "Entendido" }).click();
  await page.getByTestId("solicitud-rechazada").waitFor({ state: "detached" });
  ok(true, "la persona la descarta tras leerla");

  // ==== 6. Reabrir sin red con el token caducado ===========================================================
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) {
      if (k.includes("auth-token")) { const v = JSON.parse(localStorage.getItem(k)); v.expires_at = Math.floor(Date.now() / 1000) - 100; localStorage.setItem(k, JSON.stringify(v)); }
    }
  });
  await ctx.setOffline(true);
  await page.goto(`${BASE}/app`);
  await page.getByTestId("saludo").waitFor({ timeout: 20000 });
  await page.getByTestId("tarjeta-turno").first().waitFor();
  ok(true, "con el token caducado y sin red, la app sigue abriendo con la copia local del perfil y la planificación");
  await foto(page, "B08_sin_red_token_caducado");
  await ctx.setOffline(false);
  await page.waitForFunction(() => !document.querySelector("[data-testid=aviso-sin-red]"));
  await page.getByTestId("actualizado-en").filter({ hasText: "Actualizado" }).waitFor({ timeout: 30000 });
  ok(true, "al volver la red se renueva la sesión y los datos se actualizan solos");

  // ==== 7. Cerrar sesión borra la copia ===================================================================
  await page.getByRole("link", { name: /Cuenta/ }).first().click();
  await page.getByTestId("cerrar-sesion").click();
  await page.waitForURL("**/acceso");
  const restos = await page.evaluate(async () => {
    const nombre = (await indexedDB.databases()).map((d) => d.name).find((n) => n && n.startsWith("kanten-sinred-"));
    const db = await new Promise((res, rej) => { const r = indexedDB.open(nombre); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const filas = await new Promise((res) => { const t = db.transaction("documentos", "readonly").objectStore("documentos").getAll(); t.onsuccess = () => res(t.result); });
    db.close();
    return filas.filter((f) => f.coleccion === "sinred_instantaneas").length;
  });
  ok(restos === 0, "al cerrar sesión no queda ninguna instantánea de la persona en el teléfono");
  await ctx.close();
} catch (e) {
  ok(false, `el recorrido se interrumpió: ${e.message}`);
  if (globalThis.__page) await foto(globalThis.__page, "B99_fallo").catch(() => {});
  console.error(e);
} finally {
  await nav.close();
}
terminar();
