#!/usr/bin/env node
// Recorrido de la galería de componentes (/consola/galeria): solo administrador, ejemplos vivos, TablaDatos y lista de piezas que faltan.
import { mkdirSync } from "node:fs";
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
  for (const [nombre, vista] of [["escritorio", { width: 1360, height: 900 }], ["movil", { width: 390, height: 844 }]]) {
    const c = await nav.newContext({ viewport: vista, deviceScaleFactor: 2, locale: "es-ES", reducedMotion: "reduce", isMobile: nombre === "movil", hasTouch: nombre === "movil" });
    const p = await c.newPage();
    const errores = [];
    p.on("pageerror", (e) => { errores.push(e.message); console.log("  [error de página]", e.message); });
    await entrar(p, "admin@piloto.test", true);
    await p.goto(`${BASE}/consola/galeria`);
    await p.getByTestId("galeria").waitFor();
    ok((await p.locator('[data-testid^="pieza-"]').count()) > 60, `${nombre}: la galería enseña más de 60 piezas`);
    ok((await p.getByTestId("pieza-falta").count()) >= 20, `${nombre}: lista «Piezas que aún no existen» con 20 o más`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${nombre}: sin desbordamiento horizontal`);
    if (nombre === "escritorio") {
      // TablaDatos: orden, búsqueda, paginación, columnas, exportación.
      const t = p.getByTestId("tabla-ejemplo");
      ok((await t.getByTestId("tabla-ejemplo-fila").count()) === 3, "TablaDatos: pagina de 3 en 3");
      await t.getByTestId("tabla-ejemplo-siguiente").click();
      ok((await t.getByTestId("tabla-ejemplo-fila").count()) === 2, "TablaDatos: la segunda página trae las 2 restantes");
      await t.getByTestId("tabla-ejemplo-busqueda").fill("pabLo");
      ok((await t.getByTestId("tabla-ejemplo-fila").count()) === 1, "TablaDatos: la búsqueda no distingue mayúsculas");
      await t.getByTestId("tabla-ejemplo-busqueda").fill("");
      await t.getByTestId("tabla-ejemplo-orden-horas").click();
      ok((await t.getByTestId("tabla-ejemplo-fila").first().innerText()).includes("Luis"), "TablaDatos: ordenada por horas descendente, primero quien más tiene");
      await t.getByTestId("tabla-ejemplo-columnas").click();
      await p.getByRole("menuitemcheckbox", { name: "Sede" }).click();
      await p.keyboard.press("Escape");
      ok((await t.getByRole("columnheader", { name: "Sede" }).count()) === 0, "TablaDatos: se puede ocultar una columna");
      const [d] = await Promise.all([p.waitForEvent("download"), (async () => { await t.getByTestId("tabla-ejemplo-exportar").click(); await p.getByTestId("tabla-ejemplo-exportar-csv").click(); })()]);
      const ruta = await d.path();
      const csv = (await import("node:fs")).readFileSync(ruta, "utf8");
      ok(csv.includes("Nombre;Horas;Estado") && !csv.includes("Sede") && csv.includes("Luis (ejemplo)"), "TablaDatos: el CSV exportado respeta columnas visibles y orden");
      await p.waitForTimeout(2500);
      const [d2] = await Promise.all([p.waitForEvent("download"), (async () => { await t.getByTestId("tabla-ejemplo-exportar").click(); await p.getByTestId("tabla-ejemplo-exportar-xlsx").click(); })()]);
      const x = (await import("node:fs")).readFileSync(await d2.path());
      ok(x[0] === 0x50 && x[1] === 0x4b, "TablaDatos: el Excel exportado es un archivo zip válido (xlsx)");
      // Diálogo vivo.
      await p.getByTestId("pieza-dialog").getByRole("button", { name: "Abrir diálogo" }).click();
      ok(await p.getByRole("dialog").getByText("Título del diálogo").isVisible(), "Dialog: se abre");
      await p.keyboard.press("Escape");
    }
    await p.waitForTimeout(600);
    await p.getByTestId("pieza-tabla-datos").scrollIntoViewIfNeeded();
    await p.screenshot({ path: join(SALIDA, `galeria_${nombre}_claro.png`), animations: "disabled" });
    await p.evaluate(() => document.documentElement.classList.add("dark"));
    await p.waitForTimeout(400);
    await p.screenshot({ path: join(SALIDA, `galeria_${nombre}_oscuro.png`), animations: "disabled" });
    ok(errores.length === 0, `${nombre}: sin errores de página${errores.length ? " (" + errores[0] + ")" : ""}`);
    await c.close();
  }
  // El supervisor no tiene la galería en el menú y, si entra por la dirección, no ve nada.
  const c = await nav.newContext({ viewport: { width: 1360, height: 900 }, locale: "es-ES" });
  const p = await c.newPage();
  await entrar(p, "supervisor@piloto.test", false);
  await p.goto(`${BASE}/consola/galeria`);
  await p.getByTestId("galeria-sin-permiso").waitFor();
  ok((await p.getByTestId("galeria").count()) === 0, "El supervisor no ve la galería");
  await c.close();
} finally { await nav.close(); }
console.log(fallos ? `\n${fallos} comprobaciones fallaron` : "\nTodo en verde");
process.exit(fallos ? 1 : 0);
