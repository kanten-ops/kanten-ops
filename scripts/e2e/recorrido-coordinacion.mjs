#!/usr/bin/env node
// Recorrido de extremo a extremo (Chromium con Playwright) de la consola del dispatcher contra el entorno de demostración de
// scripts/e2e/arrancar.sh. Usa al dispatcher de Talleres Norte y al administrador de la misma empresa. Datos sintéticos.
// Comprueba que el dispatcher llega a su pantalla de inicio, que su menú no ofrece lo que la base le niega, que cada una de sus
// pantallas carga sin romperse (con o sin el módulo contratado), que una ronda sin asignar se puede asignar y que nadie más entra
// en su consola. ESTADO: escrito contra los textos y los data-testid de las pantallas; NO se ha podido ejecutar donde se construyó
// (sin Playwright ni PostgREST). Hasta que se ejecute, ninguna de sus comprobaciones cuenta como probada.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:3100";
const SALIDA = process.env.E2E_CAPTURAS ?? "docs/estado/capturas-coordinacion";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55432", "-U", "postgres", "-d", process.env.E2E_DB ?? "app_ops", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
const ok = (c, t) => { if (!c) fallos++; console.log(`${c ? "PASA " : "FALLA"} ${t}`); };
const foto = (page, nombre) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: true });

async function entrar(page, correo, mfa) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill("Prueba-2026!");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) { await page.getByLabel("Código", { exact: true }).waitFor(); await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A)); await page.getByRole("button", { name: "Verificar" }).click(); }
  await page.waitForURL(/\/(consola|app)/, { timeout: 60000 });
}

const TALLERES = sql("select id from core.tenant where nombre like 'Talleres Norte%'");
const modulos = sql(`select string_agg(modulo, ',') from core.modulo_tenant where tenant_id = '${TALLERES}' and activo`).split(",");
const tiene = (m) => modulos.includes(m);

const nav = await chromium.launch();
try {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce" });
  const d = await ctx.newPage();
  d.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await entrar(d, "dispatcher@talleres.test", false);

  // 1. Su pantalla de inicio es la de coordinación
  await d.waitForURL("**/consola/coordinacion", { timeout: 30000 });
  await d.getByTestId("coordinacion-inicio").waitFor({ timeout: 30000 });
  ok(true, "Inicio: el dispatcher entra en su consola de coordinación");
  // El inicio pinta primero «Cargando…»: se espera a las cifras antes de contarlas.
  await d.getByTestId("cifras-coordinacion").waitFor({ timeout: 30000 });
  ok((await d.getByTestId("cifras-coordinacion").locator("a").count()) === 6, "Inicio: seis cifras del día, cada una con su enlace");
  const principal = d.locator('nav[aria-label="Principal"]');
  ok((await principal.getByRole("link", { name: "Coordinación", includeHidden: true }).count()) >= 1, "Menú: aparece Coordinación");
  for (const negado of ["Ausencias y saldos", "Contadores de horas", "Solicitudes"]) {
    ok((await principal.getByRole("link", { name: negado, includeHidden: true }).count()) === 0, `Menú: no ofrece «${negado}», que la base le niega al dispatcher`);
  }
  await foto(d, "01_inicio");

  // 2. Cada pantalla carga
  for (const [ruta, testid, nombre] of [
    ["/consola/coordinacion/turnos", "coordinacion-turnos", "Turnos de hoy"],
    ["/consola/coordinacion/incidencias", "coordinacion-incidencias", "Incidencias"],
    ["/consola/coordinacion/rondas", "coordinacion-rondas", "Rondas y partes"],
    ["/consola/coordinacion/mensajes", "coordinacion-mensajes", "Mensajes"],
  ]) {
    await d.goto(`${BASE}${ruta}`);
    await d.getByTestId(testid).waitFor({ timeout: 30000 });
    await d.waitForTimeout(1200);
    ok(await d.getByRole("heading", { name: nombre, level: 1 }).isVisible(), `${nombre}: la pantalla carga`);
    ok(await d.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${nombre}: sin desbordamiento horizontal`);
    ok((await d.getByRole("alert").filter({ hasText: /permiso|42501/i }).count()) === 0, `${nombre}: ninguna petición se queda sin permiso`);
    await foto(d, `02_${testid}`);
  }

  // 3. Asignar una ronda sin empezar (solo si la empresa tiene rondas y alguna ronda programada sin asignar)
  if (tiene("rondas")) {
    await d.goto(`${BASE}/consola/coordinacion/rondas`);
    await d.getByTestId("cifras-rondas").waitFor();
    if ((await d.getByTestId("asignar-ronda").count()) > 0) {
      await d.getByTestId("asignar-ronda").first().click();
      const opciones = await d.getByLabel("Persona").locator("option").count();
      ok(opciones >= 2, "Rondas: el diálogo ofrece «Sin asignar» y las personas de la sede, por su ficha");
      ok(!(await d.getByLabel("Persona").innerText()).match(/[A-ZÁÉÍÓÚ][a-záéíóú]+ [A-ZÁÉÍÓÚ][a-záéíóú]+/), "Rondas: el dispatcher no ve nombres de personas");
      await d.getByLabel("Persona").selectOption({ index: 1 });
      await d.getByTestId("guardar-asignacion").click();
      await d.getByTestId("dialogo-asignar").waitFor({ state: "detached", timeout: 30000 });
      ok(true, "Rondas: la asignación se guarda");
    } else console.log("OMITE Rondas: no hay ninguna ronda programada que asignar en esta empresa de demostración");
  }

  // 4. Nadie más entra en esta consola
  const cx = await nav.newContext({ viewport: { width: 1360, height: 900 }, locale: "es-ES" });
  const a = await cx.newPage();
  await entrar(a, "admin@talleres.test", true);
  await a.goto(`${BASE}/consola/coordinacion`);
  await a.getByTestId("coordinacion-solo-dispatcher").waitFor({ timeout: 30000 });
  ok(true, "Acceso: el administrador que abre la coordinación ve que es del dispatcher y un enlace a su inicio");
  await cx.close();

  // 5. En móvil
  const cm = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES" });
  const m = await cm.newPage();
  await entrar(m, "dispatcher@talleres.test", false);
  await m.goto(`${BASE}/consola/coordinacion`);
  await m.getByTestId("coordinacion-inicio").waitFor({ timeout: 30000 });
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Móvil (390 px): el inicio no se desborda");
  await foto(m, "03_movil_inicio");
  await cm.close();
} finally {
  await nav.close();
}
console.log(fallos === 0 ? "\nTodo correcto." : `\n${fallos} comprobación(es) fallida(s).`);
process.exit(fallos === 0 ? 0 : 1);
