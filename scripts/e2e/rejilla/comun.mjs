// Utilidades del recorrido del bloque rejilla: puertos propios (app 3400, servidor simulado 54600), base rej_app.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire("/opt/node-tools/node_modules/");
export const { chromium } = require("playwright");
export const BASE = process.env.E2E_APP ?? "http://localhost:3400";
export const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/rejilla";
export const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
export const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", "55432", "-U", "postgres", "-d", process.env.E2E_DB ?? "rej_app", "-c", c], { encoding: "utf8" }).trim();
/** Espera (hasta 30 s) a que la consulta devuelva el valor esperado: la cola de la app envía en segundo plano. */
export async function esperarSql(consulta, esperado, ms = 30000) {
  const fin = Date.now() + ms;
  let v = sql(consulta);
  while (v !== esperado && Date.now() < fin) { await new Promise((r) => setTimeout(r, 400)); v = sql(consulta); }
  return v;
}
export const resultados = [];
export function ok(cond, texto) {
  resultados.push({ cond: Boolean(cond), texto });
  console.log(`${cond ? "PASA " : "FALLA"} ${texto}`);
}
export const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
export const hoyMadrid = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
export const sumar = (f, n) => { const d = new Date(`${f}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const lunesDe = (f) => { const d = new Date(`${f}T00:00:00Z`); const w = (d.getUTCDay() + 6) % 7; return sumar(f, -w); };
export const ref = (id) => sql(`select worker_ref from core.trabajador where id = md5('ops-e2e:${id}')::uuid`);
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
    viewport: movil ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid",
    ...(movil ? { isMobile: true, hasTouch: true } : {}),
  });
}
