#!/usr/bin/env node
// Cómo se comporta el CONTENEDOR (Capacitor) sin red, que NO lleva service worker. La exportación estática
// (npm run build:app, carpeta out-app) va dentro de la app instalada: sus archivos están en el teléfono, así que abrir la
// app sin red no depende de ninguna caché del navegador. Aquí se imita así: todo lo que pide la página a «http://localhost:3399»
// lo sirve este script desde out-app en disco (como lo sirve Capacitor desde el paquete de la app), con la red cortada
// incluida; solo el servidor de datos (54510) depende de la red. Se comprueba que no hay service worker ni cachés, que la app
// abre sin red con la planificación guardada cifrada, y que una solicitud hecha sin red llega una sola vez al volver.
// Se ejecuta tras construir con: NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54510 NEXT_PUBLIC_SUPABASE_ANON_KEY=... npm run build:app
import { irMas } from "../menu.mjs";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { chromium, contextoMovil, CLAVE, foto, id, ok, sql, terminar } from "./comun.mjs";

const RAIZ = new URL("../../../out-app", import.meta.url).pathname;
const ORIGEN = "http://localhost:3399"; // «localhost» es contexto seguro, como el de Capacitor; nada escucha ahí: lo sirve el script
const TIPOS = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
const A = id("tenant-a"), ANA = id("t-ana");
const nAus = () => Number(sql(`select count(*) from l4.ausencia where tenant_id = '${A}' and worker_ref = (select worker_ref from core.trabajador where id = '${ANA}')`));
const sumar = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

function archivo(pathname) {
  let p = join(RAIZ, decodeURIComponent(pathname));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  else if (!existsSync(p) && existsSync(`${p}.html`)) p = `${p}.html`;
  return existsSync(p) && statSync(p).isFile() ? p : null;
}

if (!existsSync(join(RAIZ, "index.html"))) { console.error("Falta out-app: ejecuta npm run build:app"); process.exit(2); }
const nav = await chromium.launch({ args: ["--no-sandbox", "--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessSendPreflights"] });
try {
  const ctx = await contextoMovil(nav);
  await ctx.route(`${ORIGEN}/**`, async (route) => {
    const u = new URL(route.request().url());
    const f = archivo(u.pathname);
    if (!f) return route.fulfill({ status: 404, body: "no existe" });
    await route.fulfill({ status: 200, contentType: TIPOS[extname(f)] ?? "application/octet-stream", body: readFileSync(f) });
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("  [pageerror]", e.message));

  await page.goto(`${ORIGEN}/acceso/`);
  await page.getByLabel("Correo electrónico").fill("ana@piloto.test");
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL(/\/app\/?$/, { timeout: 20000 });
  await page.getByTestId("tarjeta-turno").first().waitFor();
  await page.getByTestId("actualizado-en").filter({ hasText: "Actualizado" }).waitFor();
  const sw = await page.evaluate(async () => ({ registros: (await navigator.serviceWorker.getRegistrations()).length, caches: (await caches.keys()).length }));
  ok(sw.registros === 0, "el contenedor no registra ningún service worker");
  ok(sw.caches === 0, "ni guarda nada en Cache Storage: lo único guardado es la copia cifrada de la persona (IndexedDB)");
  await foto(page, "C01_contenedor_con_red");
  await page.waitForTimeout(1500);

  await ctx.setOffline(true);
  await page.reload();
  await page.getByTestId("saludo").waitFor({ timeout: 20000 });
  await page.getByTestId("aviso-sin-red").waitFor();
  await page.getByTestId("tarjeta-turno").first().waitFor();
  ok((await page.getByTestId("actualizado-en").innerText()).includes("Datos guardados en el móvil"), "sin red, la app abre desde los archivos del paquete y enseña la planificación guardada con su hora de actualización");
  await foto(page, "C02_contenedor_sin_red_reabierto");
  await page.getByRole("link", { name: /Solicitudes/ }).first().click();
  await page.getByRole("heading", { name: "Solicitudes" }).waitFor();
  ok(true, "y se navega entre pantallas sin red (todas son archivos del paquete)");
  const antes = nAus();
  await page.getByRole("button", { name: "Nueva solicitud" }).click();
  await page.getByLabel("Desde").fill(sumar(50));
  await page.getByLabel("Hasta").fill(sumar(51));
  await page.getByRole("button", { name: "Enviar" }).click();
  await page.getByTestId("solicitud-pendiente").waitFor();
  await foto(page, "C03_contenedor_solicitud_pendiente");
  ok(nAus() === antes, "una solicitud hecha sin red queda guardada y pendiente");
  await ctx.setOffline(false);
  for (let i = 0; i < 80 && nAus() < antes + 1; i++) await page.waitForTimeout(250);
  await irMas(page, "Cuenta");
  await page.getByRole("button", { name: "Enviar ahora" }).click().catch(() => {});
  await page.waitForTimeout(3000);
  ok(nAus() === antes + 1, "al volver la red llega UNA sola vez");
  await ctx.close();
} catch (e) {
  ok(false, `el recorrido se interrumpió: ${e.message}`);
  console.error(e);
} finally {
  await nav.close();
}
terminar();
