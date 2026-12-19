#!/usr/bin/env node
// Capturas de pantallas de la consola y de la app con el entorno de scripts/e2e-ui/entorno.sh (datos sintéticos).
// Uso: node scripts/e2e-ui/capturas.mjs <carpeta de salida> [claro|oscuro] [ruta ...]
// Sirve para comprobar que la base visual nueva no cambia pantallas existentes: se corre antes y después y se compara
// con scripts/e2e-ui/comparar.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:57213";
const [salida, tema = "claro", ...rutas] = process.argv.slice(2);
if (!salida) { console.error("Falta la carpeta de salida"); process.exit(2); }
mkdirSync(salida, { recursive: true });
const CLAVE = "Prueba-2026!";
const RUTAS = rutas.length ? rutas : ["/consola/sedes", "/consola/personas", "/consola/equipos", "/consola/puestos", "/consola/pausas/ajustes", "/consola/incidencias", "/consola/pausas", "/consola/ausencias", "/consola/plantillas", "/consola/conocimiento", "/consola/fichaje", "/consola/altas", "/consola/acceso", "/facturacion"];

async function entrar(page, correo, mfa) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
  await page.waitForURL(/\/(consola|app)/, { timeout: 60000 });
}

const navegador = await chromium.launch();
try {
  for (const [nombre, vista] of [["escritorio", { width: 1280, height: 900 }], ["movil", { width: 390, height: 844 }]]) {
    const ctx = await navegador.newContext({ viewport: vista, deviceScaleFactor: 1, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce", colorScheme: tema === "oscuro" ? "dark" : "light" });
    await ctx.addInitScript((t) => { try { localStorage.setItem("ops.tema", t); } catch { /* sin almacenamiento */ } }, tema);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => console.log("  [error de página]", e.message));
    await entrar(p, "admin@piloto.test", true);
    for (const r of RUTAS) {
      await p.goto(`${BASE}${r}`);
      await p.waitForLoadState("networkidle").catch(() => {});
      await p.waitForTimeout(700);
      const f = `${nombre}${r.replace(/\//g, "_")}.png`;
      await p.screenshot({ path: join(salida, f), fullPage: true, animations: "disabled" });
      console.log("captura", f);
    }
    await ctx.close();
  }
} finally {
  await navegador.close();
}
