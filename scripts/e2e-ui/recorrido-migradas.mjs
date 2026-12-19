#!/usr/bin/env node
// Recorrido de las pantallas migradas a la base nueva que no cubre otro recorrido: lista de personas (alta, búsqueda, orden, columnas,
// exportación, aislamiento entre empresas) y capturas en claro y oscuro de personas, incidencias, horas netas y ajustes de pausas, en
// escritorio y a 390 px. Las pruebas de pausas e incidencias propiamente dichas están en scripts/e2e-pausas/recorrido.mjs.
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:57213";
const SALIDA = process.env.E2E_CAPTURAS ?? "docs/estado/capturas-ui";
mkdirSync(SALIDA, { recursive: true });
let fallos = 0;
const ok = (c, t) => { if (!c) fallos++; console.log(`${c ? "PASA " : "FALLA"} ${t}`); };
async function entrar(page, correo, mfa) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill("Prueba-2026!");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) { await page.getByLabel("Código", { exact: true }).waitFor(); await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A)); await page.getByRole("button", { name: "Verificar" }).click(); }
  await page.waitForURL(/\/(consola|app)/, { timeout: 60000 });
}
const nav = await chromium.launch();
try {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce", acceptDownloads: true });
  const a = await ctx.newPage();
  a.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await entrar(a, "admin@piloto.test", true);
  await a.goto(`${BASE}/consola/personas`);
  const t = a.getByTestId("tabla-personas");
  await t.getByTestId("tabla-personas-fila").first().waitFor({ timeout: 30000 });
  const antes = await t.getByTestId("tabla-personas-fila").count();
  ok(antes === 6, `Personas: la sede Centro muestra sus 6 personas (${antes})`);
  await a.getByRole("button", { name: "Nueva persona" }).click();
  await a.getByLabel("Nombre").fill("Irene Lozano (ejemplo)");
  await a.getByRole("button", { name: "Guardar" }).click();
  await a.getByRole("cell", { name: /Irene Lozano/ }).waitFor();
  ok((await a.locator("[data-testid=tabla-personas] tbody tr").count()) === 7, "Personas: el alta añade la persona con el nombre descifrado (7 filas)");
  await t.getByTestId("tabla-personas-busqueda").fill("lOzÁno");
  ok((await t.getByTestId("tabla-personas-fila").count()) === 1, "Personas: la búsqueda ignora mayúsculas y tildes");
  await t.getByTestId("tabla-personas-busqueda").fill("");
  await t.getByTestId("tabla-personas-orden-nombre").click();
  ok((await t.getByTestId("tabla-personas-fila").first().innerText()).includes("Ana"), "Personas: orden por nombre ascendente");
  await t.getByTestId("tabla-personas-orden-nombre").click();
  ok((await t.getByTestId("tabla-personas-fila").first().innerText()).includes("Sara"), "Personas: orden descendente");
  await a.getByRole("button", { name: "Editar" }).first().click();
  ok(await a.getByRole("dialog").getByText("Editar persona").isVisible(), "Personas: Editar abre el diálogo nuevo");
  await a.keyboard.press("Escape");
  ok((await a.getByTestId("roles-persona").count()) === 2, "Personas: Roles solo en las dos personas con cuenta");
  const [d] = await Promise.all([a.waitForEvent("download"), (async () => { await t.getByTestId("tabla-personas-exportar").click(); await a.getByTestId("tabla-personas-exportar-csv").click(); })()]);
  const csv = readFileSync(await d.path(), "utf8");
  ok(csv.includes("Irene Lozano") && !csv.includes("Acciones") && csv.startsWith("\uFEFFNombre;"), "Personas: el CSV lleva los nombres y no la columna de botones");
  await a.waitForTimeout(500);
  const hacer = async (pag, ruta, nombre, esperar) => {
    await pag.goto(`${BASE}${ruta}`);
    await pag.getByTestId(esperar).first().waitFor({ timeout: 30000 });
    await pag.waitForTimeout(900);
    for (const tema of ["claro", "oscuro"]) {
      await pag.evaluate((x) => document.documentElement.classList.toggle("dark", x === "oscuro"), tema);
      await pag.waitForTimeout(300);
      ok(await pag.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${nombre} ${tema}: sin desbordamiento horizontal`);
      await pag.screenshot({ path: join(SALIDA, `${nombre}_${tema}.png`), fullPage: true, animations: "disabled" });
    }
    await pag.evaluate(() => document.documentElement.classList.remove("dark"));
  };
  await hacer(a, "/consola/personas", "personas_escritorio", "tabla-personas");
  await hacer(a, "/consola/incidencias", "incidencias_escritorio", "consola-incidencias-dia");
  await hacer(a, "/consola/pausas", "horas_netas_escritorio", "consola-informe-pausas");
  await hacer(a, "/consola/pausas/ajustes", "ajustes_pausas_escritorio", "tabla-motivos");
  await ctx.close();

  const cm = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce", isMobile: true, hasTouch: true });
  const m = await cm.newPage();
  await entrar(m, "admin@piloto.test", true);
  await hacer(m, "/consola/personas", "personas_movil", "tabla-personas");
  await hacer(m, "/consola/incidencias", "incidencias_movil", "consola-incidencias-dia");
  await hacer(m, "/consola/pausas", "horas_netas_movil", "consola-informe-pausas");
  await hacer(m, "/consola/pausas/ajustes", "ajustes_pausas_movil", "tabla-motivos");
  await cm.close();

  const cb = await nav.newContext({ viewport: { width: 1360, height: 900 }, locale: "es-ES" });
  const b = await cb.newPage();
  await entrar(b, "supervisor@otra.test", false);
  await b.goto(`${BASE}/consola/personas`);
  await b.getByRole("cell", { name: /Persona de la otra empresa/ }).waitFor();
  ok((await b.locator("[data-testid=tabla-personas] tbody tr").count()) === 1, "Aislamiento: la otra empresa solo ve a su persona");
  ok((await b.getByRole("button", { name: "Nueva persona" }).count()) === 0, "El supervisor no ve «Nueva persona»");
  await cb.close();
} finally { await nav.close(); }
console.log(fallos ? `\n${fallos} comprobaciones fallaron` : "\nTodo en verde");
process.exit(fallos ? 1 : 0);
