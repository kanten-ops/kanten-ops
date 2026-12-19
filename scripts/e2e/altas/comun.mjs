// Ayudas comunes de los recorridos del bloque ALTAS (Playwright + base alta_e2e + servidor simulado).
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../totp.mjs";

const require = createRequire(import.meta.url);
export const { chromium } = require("playwright");

export const BASE = process.env.E2E_APP ?? "http://localhost:3300";
export const API = process.env.E2E_API ?? "http://127.0.0.1:54510";
export const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/altas";
export const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });

export const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "127.0.0.1", "-p", "54500", "-U", "postgres", "-d", process.env.E2E_DB ?? "alta_e2e", "-c", c], { encoding: "utf8" }).trim();
export const resultados = [];
export function ok(cond, texto) {
  resultados.push({ cond: Boolean(cond), texto });
  console.log(`${cond ? "PASA " : "FALLA"} ${texto}`);
}
export const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
export const id = (p) => sql(`select md5('ops-e2e:${p}')::uuid`);

export async function entrar(page, correo, { mfa = false, clave = CLAVE } = {}) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
}

export const contextoEscritorio = (nav) => nav.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", acceptDownloads: true });
export const contextoMovil = (nav, extra = {}) => nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", isMobile: true, hasTouch: true, ...extra });

export function terminar() {
  const fallos = resultados.filter((r) => !r.cond);
  console.log(`\n${resultados.length - fallos.length} de ${resultados.length} comprobaciones pasan.`);
  process.exit(fallos.length === 0 ? 0 : 1);
}
