#!/usr/bin/env node
// Recorrido de extremo a extremo (Chromium con Playwright) del nivel de grupo contra el entorno de demostración que levanta
// scripts/e2e/arrancar.sh (app en el 3100, servidor simulado en el 54321, base app_ops en el 55432). Datos sintéticos.
// Hace lo que harán dos empresas reales: Aurora crea un grupo, invita a Talleres Norte, Talleres acepta desde su consola, el
// grupo ve las dos, Talleres sale y el grupo deja de verla en ese momento. Comprueba además que un supervisor no puede nada de
// esto. El recorrido deja filas en grupo.* (que es de solo inserción): para repetirlo hay que volver a levantar el entorno.
// Cubre también lo que ofrecen api.grupo_mi_estado, grupo_consultas_sobre_mi_empresa, grupo_mi_organizacion, grupo_administradores,
// grupo_auditoria y grupo_perfil: pertenencia real, consultas del grupo sobre la empresa, administradores con invitación, auditoría
// paginada con su cadena verificada y una cuenta que solo administra un grupo (sin empresa) que entra en /grupo y en nada más. Cubre
// también los huecos cerrados en 20270118000100: una cuenta sin empresa con solo una invitación de administrador pendiente entra, la ve
// (sin ningún dato de ninguna empresa), tiene que aceptar el consentimiento grupo-v1 y pasa a administrar; el grupo cancela una invitación
// de administrador pendiente con rastro en su auditoría; y la pantalla no guarda nada del grupo en el navegador.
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
  await page.getByLabel("Contraseña", { exact: true }).fill("Prueba-2026!");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) { await page.getByLabel("Código", { exact: true }).waitFor(); await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A)); await page.getByRole("button", { name: "Verificar" }).click(); }
  await page.waitForURL(/\/(consola|app|grupo)/, { timeout: 60000 });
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
  await a.getByTestId("sin-invitaciones").waitFor({ timeout: 30000 });
  ok(true, "Grupo (empresa): sin invitaciones lo dice");
  ok(await a.getByTestId("sin-pertenencia").isVisible() && (await a.getByTestId("salir-grupo").count()) === 0, "Estado (empresa): sin grupo dice que no pertenece y no ofrece salir");
  await a.getByTestId("que-ve-el-grupo").waitFor({ timeout: 30000 });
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
  ok(await t.getByTestId("sin-pertenencia").isVisible() && (await t.getByTestId("salir-grupo").count()) === 0, "Estado (empresa): sin pertenencia no ofrece «Salir del grupo»");
  ok((await t.getByTestId("sin-consultas").isVisible()), "Consultas (empresa): ningún grupo ha consultado todavía");
  await foto(t, "03_empresa_con_invitacion");
  await t.getByTestId("rechazar-invitacion").click();
  ok(await t.getByTestId("confirmar-grupo").isVisible(), "Rechazar: pide confirmar y explica los 30 días");
  await t.getByRole("button", { name: "Cancelar" }).click();
  await t.getByTestId("aceptar-invitacion").click();
  ok((await t.getByTestId("consentimiento-grupo").innerText()).includes("Número de trabajadores activos"), "Aceptar: el consentimiento lista los datos que se compartirán");
  ok(await t.getByTestId("confirmar-grupo-accion").isDisabled(), "Aceptar: sin marcar el consentimiento no se puede aceptar");
  await t.getByLabel(/acepto el texto de consentimiento/).check();
  await foto(t, "03b_consentimiento");
  await t.getByTestId("confirmar-grupo-accion").click();
  await t.getByText("Tu empresa ya forma parte del grupo").waitFor({ timeout: 30000 });
  ok(sql(`select count(*) from grupo.pertenencia where tenant_id = '${TALLERES}' and estado = 'activa'`) === "1", "Aceptar: la pertenencia pasa a activa");
  ok(sql(`select count(*) from ledger.auditoria_admin where tenant_id = '${TALLERES}' and accion = 'grupo.aceptar_invitacion'`) === "1", "Aceptar: queda en la cadena de auditoría de la empresa");
  ok(sql(`select consentimiento from grupo.pertenencia where tenant_id = '${TALLERES}' and estado = 'activa'`) === "grupo-v1", "Aceptar: la pertenencia guarda la versión del consentimiento");
  await t.getByTestId("pertenencia-actual").waitFor({ timeout: 30000 });
  ok((await t.getByTestId("pertenencia-actual").innerText()).includes("Grupo Demo (ejemplo)") && (await t.getByTestId("salir-grupo").count()) === 1, "Estado (empresa): con pertenencia la pantalla la nombra y ofrece «Salir del grupo»");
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

  // Cambiar la empresa en foco no guarda nada en el navegador.
  await a.getByTestId("empresa-en-foco").selectOption({ index: 1 });
  ok((await a.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("ops.grupo")))).length === 0, "Vista de grupo: la empresa en foco no se guarda en el navegador");

  // 4b. La empresa ve que el grupo consultó sus cifras
  await t.reload();
  await t.getByTestId("lista-consultas").waitFor({ timeout: 30000 });
  ok((await t.getByTestId("consulta-del-grupo").count()) >= 1 && (await t.getByTestId("lista-consultas").innerText()).includes("Grupo Demo (ejemplo) consultó"), "Consultas (empresa): lista lo que el grupo consultó sobre ella");
  await foto(t, "04b_empresa_consultas_del_grupo");

  // 4c. Administradores: invitar a la cuenta de otra empresa, que acepta desde su consola
  await a.getByRole("tab", { name: "Administradores" }).click();
  await a.getByTestId("administrador").first().waitFor({ timeout: 30000 });
  ok((await a.getByTestId("administrador").count()) === 1 && (await a.getByTestId("administrador").first().innerText()).includes("Tú"), "Administradores: la lista muestra a quien administra, marcada como «Tú»");
  ok((await a.getByTestId("retirar-administrador").count()) === 0, "Administradores: no se ofrece retirarse a uno mismo");
  const FARO_ADMIN = sql("select id from auth.users where email = 'admin@faro.test'");
  await a.getByLabel("Identificador de la cuenta").fill(FARO_ADMIN);
  await a.getByTestId("anadir-administrador").click();
  await a.getByText("Invitación enviada. La cuenta entra como administradora").waitFor({ timeout: 30000 });
  await a.getByTestId("administrador").nth(1).waitFor();
  ok((await a.getByTestId("administrador").nth(1).getAttribute("data-estado")) === "invitado", "Administradores: la cuenta invitada aparece pendiente, sin acceso todavía");
  ok((await a.getByTestId("cancelar-invitacion-administrador").count()) === 1, "Administradores: la invitación pendiente se puede cancelar");
  await foto(a, "04c_administradores");
  const cf = await ctx(false);
  const f = await cf.newPage();
  await entrar(f, "admin@faro.test", true);
  await f.goto(`${BASE}/consola/grupo`);
  await f.getByTestId("invitacion-administrador").waitFor({ timeout: 30000 });
  await foto(f, "04d_invitacion_administrador");
  await f.getByTestId("aceptar-administrador").click();
  ok((await f.getByTestId("consentimiento-grupo").innerText()).includes("Número de trabajadores activos"), "Administradores: la invitación lista los datos que el grupo verá");
  ok(await f.getByTestId("confirmar-grupo-accion").isDisabled(), "Administradores: sin marcar el consentimiento no se puede aceptar");
  await f.getByLabel(/acepto el texto de consentimiento/).check();
  await f.getByTestId("confirmar-grupo-accion").click();
  await f.getByText("Ya administras ese grupo").waitFor({ timeout: 30000 });
  ok(sql(`select count(*) from grupo.administrador where user_id = '${FARO_ADMIN}'`) === "1", "Administradores: al aceptar con su segundo factor, la cuenta pasa a administrar el grupo");
  ok(sql(`select consentimiento from grupo.invitacion_admin where user_id = '${FARO_ADMIN}' and estado = 'aceptada'`) === "grupo-v1", "Administradores: la invitación guarda la versión del consentimiento");
  await f.getByTestId("abrir-vista-grupo").click();
  await f.getByTestId("vista-grupo").waitFor({ timeout: 30000 });
  await cf.close();
  await a.getByRole("button", { name: "Actualizar" }).click();
  await a.waitForFunction(() => document.querySelector('[data-testid="org-administradores"]')?.textContent === "2", null, { timeout: 30000 });
  ok(true, "Organización: la ficha del grupo cuenta dos administradores");

  // 4d. Auditoría: cadena verificada y paginada
  const ORG = sql("select id from grupo.organizacion where nombre = 'Grupo Demo (ejemplo)'");
  for (let i = 0; i < 30; i++) sql(`select grupo.escribir_auditoria('${ORG}', null, 'grupo', 'consulta_agregada', null, '{"funcion":"resumen_empresas"}'::jsonb)`);
  await a.getByRole("tab", { name: "Auditoría" }).click();
  await a.getByTestId("auditoria-verificada").waitFor({ timeout: 30000 });
  ok(true, "Auditoría: la cadena de hashes del grupo se verifica y lo dice");
  ok((await a.getByTestId("fila-auditoria-grupo").count()) === 25, "Auditoría: la primera página muestra 25 filas");
  ok(/página 1 de 2/.test(await a.getByTestId("auditoria-rango").innerText()), "Auditoría: dice «página 1 de 2»");
  ok(await a.getByTestId("auditoria-anterior").isDisabled(), "Auditoría: en la primera página no se puede retroceder");
  await foto(a, "04e_auditoria_pagina_1");
  await a.getByTestId("auditoria-siguiente").click();
  await a.getByText(/página 2 de 2/).waitFor({ timeout: 30000 });
  ok((await a.getByTestId("fila-auditoria-grupo").count()) > 0 && (await a.getByTestId("fila-auditoria-grupo").count()) <= 25 && await a.getByTestId("auditoria-siguiente").isDisabled(), "Auditoría: la segunda página trae el resto y no hay una tercera");
  await foto(a, "04f_auditoria_pagina_2");

  // 4g. Cancelar una invitación de administrador pendiente: queda en la auditoría encadenada y la cuenta ya no la ve
  const BRUJULA_ADMIN = sql("select id from auth.users where email = 'admin@brujula.test'");
  await a.getByRole("tab", { name: "Administradores" }).click();
  await a.getByLabel("Identificador de la cuenta").fill(BRUJULA_ADMIN);
  await a.getByTestId("anadir-administrador").click();
  await a.getByText("Invitación enviada. La cuenta entra como administradora").waitFor({ timeout: 30000 });
  await a.getByTestId("cancelar-invitacion-administrador").waitFor({ timeout: 30000 });
  ok(sql(`select count(*) from grupo.invitacion_admin where user_id = '${BRUJULA_ADMIN}' and estado = 'pendiente'`) === "1", "Cancelar: la invitación pendiente existe");
  await a.getByTestId("cancelar-invitacion-administrador").click();
  ok(await a.getByTestId("confirmar-grupo").isVisible(), "Cancelar: pide confirmar y explica que queda en la auditoría");
  await a.getByTestId("confirmar-grupo-accion").click();
  await a.getByText("Invitación de administrador cancelada").waitFor({ timeout: 30000 });
  ok(sql(`select count(*) from grupo.invitacion_admin where user_id = '${BRUJULA_ADMIN}' and estado = 'cancelada' and cancelada_por is not null and resuelta_en is not null`) === "1", "Cancelar: la invitación pasa a cancelada con su autor seudonimizado");
  ok(sql(`select count(*) from grupo.auditoria where organizacion_id = '${ORG}' and accion = 'cancelar_invitacion_administrador' and hash is not null`) === "1", "Cancelar: queda en la auditoría encadenada del grupo");
  await a.waitForFunction(() => document.querySelectorAll('[data-testid="cancelar-invitacion-administrador"]').length === 0, null, { timeout: 30000 });
  ok((await a.getByTestId("administrador").count()) === 2, "Cancelar: la lista de administradores ya no ofrece cancelarla ni la muestra pendiente");
  await foto(a, "04g_invitacion_administrador_cancelada");

  // 4h. Una cuenta sin empresa con solo una invitación de administrador: entra, la ve sin ningún dato de empresa y acepta con el consentimiento
  const INVITADO = sql("select id from auth.users where email = 'invitado@demo-grupo.test'");
  ok(sql(`select count(*) from core.rol_usuario where user_id = '${INVITADO}'`) === "0", "Invitada: la cuenta no tiene rol en ninguna empresa");
  await a.getByLabel("Identificador de la cuenta").fill(INVITADO);
  await a.getByTestId("anadir-administrador").click();
  await a.getByText("Invitación enviada. La cuenta entra como administradora").waitFor({ timeout: 30000 });
  const ci = await ctx(false);
  const inv = await ci.newPage();
  await entrar(inv, "invitado@demo-grupo.test", true);
  await inv.getByTestId("invitacion-sin-grupo").waitFor({ timeout: 60000 });
  ok(/\/grupo$/.test(inv.url()), "Invitada: abre sesión y aterriza en /grupo (antes la base le contestaba 42501 y no podía entrar)");
  ok((await inv.getByTestId("invitacion-administrador").innerText()).includes("Grupo Demo (ejemplo)"), "Invitada: ve la invitación con el nombre de la organización");
  ok((await inv.getByTestId("vista-grupo").count()) === 0 && (await inv.getByTestId("organizacion-grupo").count()) === 0, "Invitada: todavía no ve ninguna cifra del grupo");
  const textoInv = await inv.locator("body").innerText();
  ok(!/Aurora|Talleres|Faro|Brújula|Piloto/.test(textoInv) && !/@/.test(textoInv), "Invitada: ni un nombre de empresa ni un correo en pantalla");
  await foto(inv, "04h_invitada_sin_grupo");
  const comoInvitada = (c) => execFileSync(PSQL, ["-X", "-q", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55432", "-U", "postgres", "-d", process.env.E2E_DB ?? "app_ops", "-c",
    `begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${INVITADO}","role":"authenticated","aal":"aal2"}', true) as c; ${c}; rollback;`], { encoding: "utf8" }).trim().split("\n").pop();
  for (const vista of ["sedes", "trabajadores", "ausencias"]) ok(comoInvitada(`select count(*) from api.${vista}`) === "0", `Invitada: api.${vista} no devuelve ninguna fila`);
  await inv.getByTestId("aceptar-administrador").click();
  ok(await inv.getByTestId("confirmar-grupo-accion").isDisabled(), "Invitada: sin marcar el consentimiento no se puede aceptar");
  await inv.getByLabel(/acepto el texto de consentimiento/).check();
  await inv.getByTestId("confirmar-grupo-accion").click();
  await inv.getByTestId("vista-grupo").waitFor({ timeout: 60000 });
  ok(sql(`select count(*) from grupo.administrador where user_id = '${INVITADO}'`) === "1" && sql(`select consentimiento from grupo.invitacion_admin where user_id = '${INVITADO}' and estado = 'aceptada'`) === "grupo-v1", "Invitada: al aceptar con el consentimiento pasa a administrar y la invitación guarda grupo-v1");
  ok((await inv.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("ops.grupo") || k.startsWith("ops.soporte")))).length === 0, "Invitada: el navegador no guarda datos del grupo");
  await foto(inv, "04i_invitada_ya_administra");
  await ci.close();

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

  // 5b. Una cuenta que solo administra un grupo (sin empresa) entra con rol admin_grupo y solo ve la zona /grupo
  const SOLO = sql("select id from auth.users where email = 'grupo@demo-grupo.test'");
  sql(`insert into grupo.administrador (user_id, organizacion_id) values ('${SOLO}', '${ORG}')`);
  ok(sql(`select count(*) from core.rol_usuario where user_id = '${SOLO}'`) === "0", "Cuenta de grupo: no tiene rol en ninguna empresa");
  const cg = await ctx(false);
  const g = await cg.newPage();
  await entrar(g, "grupo@demo-grupo.test", true);
  await g.getByTestId("vista-grupo").waitFor({ timeout: 60000 });
  ok(/\/grupo$/.test(g.url()), "Cuenta de grupo: abre sesión y aterriza en /grupo");
  ok((await g.getByTestId("organizacion-grupo").innerText()).includes("Grupo Demo (ejemplo)"), "Cuenta de grupo: ve la organización que administra");
  ok((await g.getByRole("link", { name: "Volver a la consola" }).count()) === 0, "Cuenta de grupo: no hay enlace a ninguna consola de empresa");
  await foto(g, "05a_cuenta_solo_grupo");
  for (const ruta of ["/consola/planificacion", "/consola/personas", "/app", "/plataforma/empresas", "/facturacion"]) {
    await g.goto(`${BASE}${ruta}`);
    await g.waitForURL(/\/grupo$/, { timeout: 30000 }).catch(() => {});
    ok(/\/grupo$/.test(g.url()) || (await g.getByTestId("vista-grupo").count()) === 1 || (await g.locator("body").innerText()).includes("administrador de la empresa"), `Cuenta de grupo: ${ruta} no le da acceso a nada de empresa`);
  }
  ok(!/\/(consola|app|plataforma)/.test(g.url()), "Cuenta de grupo: tras intentar entrar en la consola, la app o la plataforma, sigue fuera de ellas");
  // El servidor tampoco le da datos: con su sesión, las vistas de empresa salen vacías.
  const comoGrupo = (c) => execFileSync(PSQL, ["-X", "-q", "-A", "-t", "-h", "localhost", "-p", process.env.E2E_PG_PORT ?? "55432", "-U", "postgres", "-d", process.env.E2E_DB ?? "app_ops", "-c",
    `begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${SOLO}","role":"authenticated","aal":"aal2"}', true) as c; ${c}; rollback;`], { encoding: "utf8" }).trim().split("\n").pop();
  for (const vista of ["sedes", "trabajadores", "ausencias"]) ok(comoGrupo(`select count(*) from api.${vista}`) === "0", `Cuenta de grupo: api.${vista} no devuelve ninguna fila`);
  await cg.close();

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
