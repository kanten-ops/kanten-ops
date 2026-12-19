#!/usr/bin/env node
// Recorrido de extremo a extremo (Chromium con Playwright) de la consola del superadministrador contra el entorno de demostración de
// scripts/e2e/arrancar.sh (cuenta plataforma@ops-demo.test con segundo factor). Datos sintéticos.
// Comprueba: llega a la lista de empresas, da de alta una empresa nueva con la referencia de un contrato, una referencia repetida se
// rechaza, las pantallas de soporte y auditoría explican lo que todavía no ofrece el servidor sin inventar datos, y la consola de una
// empresa sigue cerrada para la plataforma sin una sesión de soporte. El alta deja filas en tablas de solo inserción: para repetirlo
// hay que volver a levantar el entorno. ESTADO: escrito contra los textos y los data-testid de las pantallas; NO se ha podido
// ejecutar donde se construyó (sin Playwright ni PostgREST). Hasta que se ejecute, nada de esto cuenta como probado.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:3100";
const SALIDA = process.env.E2E_CAPTURAS ?? "docs/estado/capturas-plataforma";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55432", "-U", "postgres", "-d", process.env.E2E_DB ?? "app_ops", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
const ok = (c, t) => { if (!c) fallos++; console.log(`${c ? "PASA " : "FALLA"} ${t}`); };
const foto = (page, nombre) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: true });

// Dos cuentas libres (sin rol) para los dos administradores iniciales.
const CUENTA_1 = "2c9e4a10-7b1d-4f3a-8e55-0a1b2c3d4e51";
const CUENTA_2 = "2c9e4a10-7b1d-4f3a-8e55-0a1b2c3d4e52";
sql(`insert into auth.users (id, email) values ('${CUENTA_1}', 'nuevo1@alta.test'), ('${CUENTA_2}', 'nuevo2@alta.test') on conflict (id) do nothing`);
const REF = `contrato-e2e-${Date.now()}`;

const nav = await chromium.launch();
try {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await p.goto(`${BASE}/acceso`);
  await p.getByLabel("Correo electrónico").fill("plataforma@ops-demo.test");
  await p.getByLabel("Contraseña").fill("Prueba-2026!");
  await p.getByRole("button", { name: "Entrar", exact: true }).click();
  await p.getByLabel("Código").waitFor(); await p.getByLabel("Código").fill(totp(TOTP_ADMIN_A)); await p.getByRole("button", { name: "Verificar" }).click();
  await p.waitForURL("**/plataforma/empresas", { timeout: 60000 });
  ok(true, "Entrada: la superadministradora llega a la lista de empresas");

  // 1. Lista
  await p.getByTestId("tabla-empresas").waitFor({ timeout: 30000 });
  const antes = Number(sql("select count(*) from core.tenant"));
  ok((await p.getByTestId("total-empresas").innerText()) === String(antes), `Lista: muestra las ${antes} empresas de la base`);
  ok(await p.getByRole("navigation", { name: "Plataforma" }).getByRole("link", { name: "Soporte" }).isVisible(), "Menú: Empresas, Soporte y Auditoría están en la plataforma");
  await foto(p, "01_empresas");

  // 2. Alta
  await p.getByTestId("abrir-alta").click();
  await p.getByTestId("alta-enviar").click();
  ok((await p.getByRole("alert").count()) >= 4, "Alta: un formulario vacío señala cada campo que falta y no envía nada");
  ok(Number(sql("select count(*) from core.tenant")) === antes, "Alta: no se creó ninguna empresa con el formulario vacío");
  await p.getByLabel("Nombre de la empresa").fill("Empresa de Alta E2E (ejemplo)");
  await p.getByLabel("Cuenta del administrador").fill(CUENTA_1);
  await p.getByLabel("Versión de las condiciones").fill("v1-e2e");
  await p.getByLabel("Referencia del contrato o pedido").fill(REF);
  await p.getByLabel("Identificador fiscal").fill("E2E12345A");
  await p.getByLabel("País").fill("ES");
  await p.getByLabel("Placas NFC").check();
  await foto(p, "02_alta_rellena");
  await p.getByTestId("alta-enviar").click();
  await p.getByTestId("alta-hecha").waitFor({ timeout: 30000 });
  ok(Number(sql("select count(*) from core.tenant")) === antes + 1, "Alta: la empresa se crea");
  ok(sql(`select count(*) from core.modulo_tenant m join core.tenant t on t.id = m.tenant_id where t.nombre = 'Empresa de Alta E2E (ejemplo)' and m.modulo = 'placas_nfc' and m.activo`) === "1", "Alta: el módulo elegido queda encendido");
  ok(sql(`select count(*) from core.aceptacion_tos a join core.tenant t on t.id = a.tenant_id where t.nombre = 'Empresa de Alta E2E (ejemplo)' and a.aceptada_por = '${CUENTA_1}'`) === "1", "Alta: la aceptación de las condiciones queda a nombre del administrador");
  // Referencia repetida con otra cuenta libre
  await p.getByTestId("abrir-alta").click();
  await p.getByLabel("Nombre de la empresa").fill("Otra Empresa E2E (ejemplo)");
  await p.getByLabel("Cuenta del administrador").fill(CUENTA_2);
  await p.getByLabel("Versión de las condiciones").fill("v1-e2e");
  await p.getByLabel("Referencia del contrato o pedido").fill(REF);
  await p.getByLabel("Identificador fiscal").fill("E2E54321B");
  await p.getByTestId("alta-enviar").click();
  await p.getByText("Ya hay una empresa dada de alta con esa referencia").waitFor({ timeout: 30000 });
  ok(Number(sql("select count(*) from core.tenant")) === antes + 1, "Alta: una referencia repetida se rechaza y no crea nada");
  await p.keyboard.press("Escape");

  // 3. Soporte y auditoría: lo que no existe se dice, no se inventa
  await p.goto(`${BASE}/plataforma/soporte`);
  await p.getByTestId("regla-soporte").waitFor({ timeout: 30000 });
  ok((await p.getByTestId("regla-soporte").innerText()).includes("Sin una sesión de soporte abierta"), "Soporte: la regla de acceso está a la vista");
  ok((await p.getByTestId("funcion-pendiente").count()) + (await p.getByTestId("sin-sesiones").count()) >= 1, "Soporte: dice que no hay sesiones o que el servidor aún no las ofrece");
  await foto(p, "03_soporte");
  await p.goto(`${BASE}/plataforma/auditoria`);
  await p.getByTestId("plataforma-auditoria").waitFor({ timeout: 30000 });
  await p.waitForTimeout(1500);
  ok((await p.getByTestId("funcion-pendiente").count()) + (await p.getByTestId("tabla-auditoria").count()) >= 1, "Auditoría: muestra el registro o dice que el servidor aún no lo ofrece");
  await foto(p, "04_auditoria");

  // 4. Sin sesión de soporte no hay acceso a datos de una empresa
  await p.goto(`${BASE}/consola/personas`);
  await p.waitForURL("**/plataforma/empresas", { timeout: 30000 });
  ok(true, "Sin sesión de soporte: la consola de una empresa sigue cerrada para la plataforma");
  // Lo mismo, desde la base: con el claim de la superadministradora y sin sesión de soporte, las vistas de la API no devuelven ni una fila de negocio.
  const SUPER = sql("select id from auth.users where email = 'plataforma@ops-demo.test'");
  const comoPlataforma = (consulta) => execFileSync(PSQL, ["-X", "-q", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55432", "-U", "postgres", "-d", process.env.E2E_DB ?? "app_ops", "-c",
    `begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${SUPER}","role":"authenticated","aal":"aal2","ops_rol":"superadmin"}', true) as c; ${consulta}; rollback;`], { encoding: "utf8" }).trim().split("\n").pop();
  for (const vista of ["sedes", "trabajadores", "cuadrantes", "ausencias"]) ok(comoPlataforma(`select count(*) from api.${vista}`) === "0", `Sin sesión de soporte: api.${vista} no devuelve ninguna fila a la plataforma`);
} finally {
  await nav.close();
}
console.log(fallos === 0 ? "\nTodo correcto." : `\n${fallos} comprobación(es) fallida(s).`);
process.exit(fallos === 0 ? 0 : 1);
