#!/usr/bin/env node
// Recorrido de extremo a extremo (Chromium con Playwright) del nivel de grupo contra el entorno de demostración que levanta
// scripts/e2e/arrancar.sh (app en el 3100, servidor simulado en el 54321, base app_ops en el 55432). Datos sintéticos.
// Hace lo que harán dos empresas reales: Aurora crea un grupo, invita a Talleres Norte, Talleres acepta desde su consola, el
// grupo ve las dos, Talleres sale y el grupo deja de verla en ese momento. Comprueba además que un supervisor no puede nada de
// esto. El recorrido deja filas en grupo.* (que es de solo inserción): para repetirlo hay que volver a levantar el entorno.
// ESTADO: escrito y revisado contra los textos y los data-testid de las pantallas; NO se ha podido ejecutar en el entorno donde
// se construyó (no había Playwright ni PostgREST). Hasta que se ejecute, ninguna de sus comprobaciones cuenta como probada.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "./totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:3100";
const SALIDA = process.env.E2E_CAPTURAS ?? "docs/estado/capturas-grupo";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55432", "-U", "postgres", "-d", process.env.E2E_DB ?? "app_ops", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
const ok = (c, t) => { if (!c) fallos++; console.log(`${c ? "PASA " : "FALLA"} ${t}`); };
const foto = (page, nombre) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: true });
const idEmpresa = (nombre) => sql(`select id from core.tenant where nombre like '${nombre}%'`);

async function entrar(page, correo, mfa) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña").fill("Prueba-2026!");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) { await page.getByLabel("Código").waitFor(); await page.getByLabel("Código").fill(totp(TOTP_ADMIN_A)); await page.getByRole("button", { name: "Verificar" }).click(); }
  await page.waitForURL(/\/(consola|app)/, { timeout: 60000 });
}

const AURORA = idEmpresa("Aurora");
const TALLERES = idEmpresa("Talleres Norte");
// Aurora tiene contratado el módulo de grupo (plan Completo); Talleres no lo necesita para aceptar.
sql(`insert into core.modulo_tenant (tenant_id, modulo, activo) values ('${AURORA}', 'grupo', true) on conflict (tenant_id, modulo) do update set activo = true`);

const nav = await chromium.launch();
try {
  const ctx = (m) => nav.newContext({ viewport: m ? { width: 390, height: 844 } : { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce", isMobile: m, hasTouch: m });
  const ca = await ctx(false);
  const a = await ca.newPage();
  a.on("pageerror", (e) => console.log("  [error de página Aurora]", e.message));
  await entrar(a, "admin@aurora.test", true);

  // 1. La empresa ve su pantalla de grupo y puede crear uno
  await a.goto(`${BASE}/consola/grupo`);
  await a.getByTestId("pagina-grupo-empresa").waitFor({ timeout: 30000 });
  ok(await a.getByTestId("sin-invitaciones").isVisible(), "Grupo (empresa): sin invitaciones lo dice");
  ok(await a.getByTestId("que-ve-el-grupo").getByText("Lo que no ve nunca").isVisible(), "Grupo (empresa): explica qué no ve nunca el grupo");
  ok(await a.locator('nav[aria-label="Principal"]').getByRole("link", { name: "Grupo de empresas", includeHidden: true }).count() === 1, "Menú: «Grupo de empresas» está para el administrador");
  await foto(a, "01_empresa_sin_grupo");
  await a.getByTestId("abrir-crear-grupo").click();
  await a.getByLabel("Nombre de la organización").fill("Grupo Demo (ejemplo)");
  await a.getByTestId("crear-grupo-enviar").click();
  await a.getByText("Grupo creado").waitFor({ timeout: 30000 });
  ok(sql("select count(*) from grupo.organizacion where nombre = 'Grupo Demo (ejemplo)'") === "1", "Crear: la organización existe en la base");
  ok(sql(`select count(*) from grupo.pertenencia where tenant_id = '${AURORA}' and estado = 'activa'`) === "1", "Crear: la empresa fundadora queda activa");
  ok(sql("select count(*) from grupo.auditoria where accion = 'crear_organizacion'") === "1", "Crear: queda anotado en la auditoría del grupo");
  await a.getByTestId("abrir-vista-grupo").waitFor();
  ok(true, "Crear: aparece el acceso a la vista de grupo");

  // 2. La vista de grupo y la invitación
  await a.getByTestId("abrir-vista-grupo").click();
  await a.getByTestId("vista-grupo").waitFor({ timeout: 30000 });
  ok((await a.getByTestId("total-empresas").innerText()) === "1", "Vista de grupo: una empresa activa");
  await foto(a, "02_vista_de_grupo_una_empresa");
  await a.getByRole("tab", { name: "Empresas" }).click();
  await a.getByLabel("Identificador de la empresa").fill("no-es-un-identificador");
  ok(await a.getByTestId("enviar-invitacion").isDisabled(), "Invitar: un identificador mal escrito no se envía");
  await a.getByLabel("Identificador de la empresa").fill(TALLERES);
  await a.getByTestId("enviar-invitacion").click();
  await a.getByText("Invitación enviada").waitFor({ timeout: 30000 });
  ok(sql(`select count(*) from grupo.pertenencia where tenant_id = '${TALLERES}' and estado = 'pendiente'`) === "1", "Invitar: queda una invitación pendiente, sin acceso");
  await a.getByRole("tab", { name: "Resumen" }).click();
  ok((await a.getByTestId("total-empresas").innerText()) === "1", "Una invitación pendiente no cuenta como empresa del grupo");

  // 3. Talleres acepta desde su consola; un supervisor no puede
  const ct = await ctx(false);
  const t = await ct.newPage();
  await entrar(t, "admin@talleres.test", true);
  await t.goto(`${BASE}/consola/grupo`);
  await t.getByTestId("invitacion").waitFor({ timeout: 30000 });
  ok((await t.getByTestId("invitacion").innerText()).includes("Grupo Demo (ejemplo)"), "Aceptar: la invitación nombra la organización");
  await foto(t, "03_empresa_con_invitacion");
  await t.getByTestId("rechazar-invitacion").click();
  ok(await t.getByTestId("confirmar-grupo").isVisible(), "Rechazar: pide confirmar y explica los 30 días");
  await t.getByRole("button", { name: "Cancelar" }).click();
  await t.getByTestId("aceptar-invitacion").click();
  await t.getByTestId("confirmar-grupo-accion").click();
  await t.getByText("Tu empresa ya forma parte del grupo").waitFor({ timeout: 30000 });
  ok(sql(`select count(*) from grupo.pertenencia where tenant_id = '${TALLERES}' and estado = 'activa'`) === "1", "Aceptar: la pertenencia pasa a activa");
  ok(sql(`select count(*) from ledger.auditoria_admin where tenant_id = '${TALLERES}' and accion = 'grupo.aceptar_invitacion'`) === "1", "Aceptar: queda en la cadena de auditoría de la empresa");
  const cs = await ctx(false);
  const s = await cs.newPage();
  await entrar(s, "supervisor@talleres.test", false);
  await s.goto(`${BASE}/consola/grupo`);
  await s.getByText("lo gestiona el administrador").waitFor({ timeout: 30000 });
  ok(true, "Supervisor: la pantalla de grupo le dice que es del administrador y no ofrece acciones");
  await s.goto(`${BASE}/grupo`);
  await s.getByTestId("no-administra-grupo").waitFor({ timeout: 30000 });
  ok(true, "Supervisor: la vista de grupo le dice que su cuenta no administra ningún grupo");
  await cs.close();

  // 4. El grupo ve las dos y ninguna cifra de personas
  await a.getByRole("button", { name: "Actualizar" }).click();
  await a.getByTestId("tabla-resumen-grupo-fila").nth(1).waitFor({ timeout: 30000 });
  ok((await a.getByTestId("total-empresas").innerText()) === "2", "Vista de grupo: dos empresas activas tras aceptar");
  await foto(a, "04_vista_de_grupo_dos_empresas");
  await a.getByRole("tab", { name: "Facturación" }).click();
  await a.getByTestId("tabla-facturacion-grupo").waitFor();
  ok(true, "Facturación: la tabla consolidada se muestra");
  const texto = await a.locator("body").innerText();
  ok(!/@/.test(texto), "Vista de grupo: ninguna dirección de correo ni dato de contacto en pantalla");

  // 5. Talleres sale y el grupo deja de verla en el mismo momento
  await t.reload();
  await t.getByTestId("salir-grupo").click();
  await t.getByTestId("confirmar-grupo-accion").click();
  await t.getByText("ha salido del grupo").waitFor({ timeout: 30000 });
  ok(sql(`select count(*) from grupo.pertenencia where tenant_id = '${TALLERES}' and estado = 'baja' and baja_motivo = 'salida_de_la_empresa'`) === "1", "Salir: la pertenencia pasa a baja por salida de la empresa");
  await a.getByRole("tab", { name: "Resumen" }).click();
  await a.getByRole("button", { name: "Actualizar" }).click();
  await a.waitForFunction(() => document.querySelector('[data-testid="total-empresas"]')?.textContent === "1", null, { timeout: 30000 });
  ok(true, "Salir: la vista de grupo vuelve a mostrar una sola empresa");
  await ct.close(); await ca.close();

  // 6. En móvil la vista no se desborda
  const cm = await ctx(true);
  const m = await cm.newPage();
  await entrar(m, "admin@aurora.test", true);
  await m.goto(`${BASE}/grupo`);
  await m.getByTestId("vista-grupo").waitFor({ timeout: 30000 });
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Móvil (390 px): la vista de grupo no se desborda en horizontal");
  await foto(m, "05_movil_vista_de_grupo");
  await cm.close();
} finally {
  await nav.close();
}
console.log(fallos === 0 ? "\nTodo correcto." : `\n${fallos} comprobación(es) fallida(s).`);
process.exit(fallos === 0 ? 0 : 1);
