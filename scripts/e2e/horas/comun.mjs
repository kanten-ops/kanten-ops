// Utilidades del recorrido de horas por cliente: app 3721, servidor simulado 54721, base horas_app en el PostgreSQL 55460.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire("/opt/node-tools/node_modules/");
export const { chromium } = require("playwright");
export const BASE = process.env.E2E_APP ?? "http://localhost:3721";
export const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/horas";
export const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
export const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55460", "-U", "postgres", "-d", process.env.E2E_DB ?? "horas_app", "-c", c], { encoding: "utf8" }).trim();
export const resultados = [];
export function ok(cond, texto) { resultados.push({ cond: Boolean(cond), texto }); console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); }
export const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
export async function entrar(page, correo, conSegundoFactor = false) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (conSegundoFactor) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
}
export async function contexto(navegador, movil = false) {
  return navegador.newContext({
    viewport: movil ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true,
    ...(movil ? { isMobile: true, hasTouch: true } : {}),
  });
}
