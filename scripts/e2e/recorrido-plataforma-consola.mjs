#!/usr/bin/env node
// Recorrido de extremo a extremo (Chromium con Playwright) de la consola del superadministrador contra el entorno de demostración de
// scripts/e2e/arrancar.sh (cuenta plataforma@ops-demo.test con segundo factor). Datos sintéticos.
// Comprueba: llega a la lista de empresas, da de alta una empresa nueva con la referencia de un contrato, una referencia repetida se
// rechaza, la búsqueda de cuenta por correo rellena el alta sin enseñar datos de la cuenta, la lista da el plan y el estado de todas las
// empresas, el administrador de una empresa abre una sesión de soporte (con segundo factor, motivo y ticket) y la plataforma ve su
// resumen y la cierra, la auditoría registra todo eso, y la consola de una empresa sigue cerrada para la plataforma sin una sesión
// de soporte. Desde 20270118000100 la empresa elige al agente en una lista (nombre visible e identificador) que el agente alimenta
// registrándose en su pantalla, y sus sesiones se listan desde el servidor, abiertas y cerradas y paginadas, sin recordar nada en el navegador. El alta deja filas en tablas de solo inserción: para repetirlo hay que volver a levantar el entorno.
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
async function entrarEmpresa(page, correo) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill("Prueba-2026!");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.getByLabel("Código", { exact: true }).waitFor(); await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A)); await page.getByRole("button", { name: "Verificar" }).click();
  await page.waitForURL(/\/consola/, { timeout: 60000 });
}
sql(`update auth.users set email_confirmed_at = now() where email in ('nuevo1@alta.test', 'nuevo2@alta.test', 'admin@piloto.test')`);
const SUPER_ID = sql("select id from auth.users where email = 'plataforma@ops-demo.test'");
const REF = `contrato-e2e-${Date.now()}`;

const nav = await chromium.launch();
try {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("  [error de página]", e.message));
  await p.goto(`${BASE}/acceso`);
  await p.getByLabel("Correo electrónico").fill("plataforma@ops-demo.test");
  await p.getByLabel("Contraseña", { exact: true }).fill("Prueba-2026!");
  await p.getByRole("button", { name: "Entrar", exact: true }).click();
  await p.getByLabel("Código", { exact: true }).waitFor(); await p.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A)); await p.getByRole("button", { name: "Verificar" }).click();
  await p.waitForURL("**/plataforma/empresas", { timeout: 60000 });
  ok(true, "Entrada: la superadministradora llega a la lista de empresas");

  // 1. Lista
  await p.getByTestId("tabla-empresas").waitFor({ timeout: 30000 });
  const antes = Number(sql("select count(*) from core.tenant"));
  ok((await p.getByTestId("total-empresas").innerText()) === String(antes), `Lista: muestra las ${antes} empresas de la base`);
  ok(await p.getByRole("navigation", { name: "Plataforma" }).getByRole("link", { name: "Soporte" }).isVisible(), "Menú: Empresas, Soporte y Auditoría están en la plataforma");
  const conPlan = Number(sql("select count(*) from cobro.plan_tenant"));
  const sinPlanEsperadas = antes - conPlan;
  const textoSin = (await p.getByTestId("sin-datos-de-plan").count()) ? await p.getByTestId("sin-datos-de-plan").innerText() : "";
  ok(sinPlanEsperadas === 0 ? textoSin === "" : textoSin.startsWith(String(sinPlanEsperadas)), `Lista: el plan y el estado son de todas las empresas (${conPlan} con plan, ${sinPlanEsperadas} sin fila de plan)`);
  const planes = sql("select string_agg(distinct plan, ',') from cobro.plan_tenant");
  const cabecera = await p.getByTestId("tabla-empresas").innerText();
  ok(planes.split(",").every((x) => x === "" || cabecera.toLowerCase().includes(x.slice(0, 4))), `Lista: la tabla enseña el plan de las empresas de pago y no solo las del plan Gratis (${planes})`);
  await foto(p, "01_empresas");

  // 2. Alta
  await p.getByTestId("abrir-alta").click();
  await p.getByTestId("alta-enviar").click();
  ok((await p.getByRole("alert").count()) >= 4, "Alta: un formulario vacío señala cada campo que falta y no envía nada");
  ok(Number(sql("select count(*) from core.tenant")) === antes, "Alta: no se creó ninguna empresa con el formulario vacío");
  await p.getByLabel("Nombre de la empresa").fill("Empresa de Alta E2E (ejemplo)");
  await p.getByLabel("Correo para buscar la cuenta").fill("nadie@no-existe.test");
  await p.getByTestId("buscar-cuenta-boton").click();
  await p.getByTestId("resultado-cuenta").getByText(/No hay ninguna cuenta con ese correo/).waitFor({ timeout: 30000 });
  await p.getByLabel("Correo para buscar la cuenta").fill("admin@piloto.test");
  await p.getByTestId("buscar-cuenta-boton").click();
  await p.getByTestId("resultado-cuenta").getByText(/ya tiene un rol/).waitFor({ timeout: 30000 });
  ok(await p.getByLabel("Cuenta del administrador", { exact: true }).inputValue() === "", "Buscar cuenta: una cuenta con rol no rellena el identificador");
  await p.getByLabel("Correo para buscar la cuenta").fill("nuevo1@alta.test");
  await p.getByTestId("buscar-cuenta-boton").click();
  await p.getByTestId("resultado-cuenta").getByText(/libre para el alta/).waitFor({ timeout: 30000 });
  ok(await p.getByLabel("Cuenta del administrador", { exact: true }).inputValue() === CUENTA_1, "Buscar cuenta: una cuenta libre rellena su identificador en el alta");
  ok(Number(sql("select count(*) from plataforma.busqueda_cuenta")) === 3, "Buscar cuenta: cada búsqueda queda anotada (con huella del correo, no el correo)");
  ok(sql("select count(*) from plataforma.busqueda_cuenta where encode(huella, 'escape') like '%@%'") === "0", "Buscar cuenta: el registro no guarda el correo");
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
  await p.getByLabel("Cuenta del administrador", { exact: true }).fill(CUENTA_2);
  await p.getByLabel("Versión de las condiciones").fill("v1-e2e");
  await p.getByLabel("Referencia del contrato o pedido").fill(REF);
  await p.getByLabel("Identificador fiscal").fill("E2E54321B");
  await p.getByTestId("alta-enviar").click();
  await p.getByText("Ya hay una empresa dada de alta con esa referencia").waitFor({ timeout: 30000 });
  ok(Number(sql("select count(*) from core.tenant")) === antes + 1, "Alta: una referencia repetida se rechaza y no crea nada");
  await p.keyboard.press("Escape");

  // 3. Soporte: el administrador de una empresa abre una sesión; la plataforma la ve, pide el resumen y la cierra
  await p.goto(`${BASE}/plataforma/soporte`);
  await p.getByTestId("regla-soporte").waitFor({ timeout: 30000 });
  ok((await p.getByTestId("regla-soporte").innerText()).includes("Sin una sesión de soporte abierta"), "Soporte: la regla de acceso está a la vista");
  await p.getByTestId("sin-sesiones").waitFor({ timeout: 30000 });
  ok(true, "Soporte: sin sesiones abiertas por ninguna empresa, lo dice");
  const AGENTE = await p.getByTestId("id-agente").innerText();
  ok(AGENTE === SUPER_ID, "Soporte: enseña el identificador del agente");
  await p.getByTestId("estado-registro-agente").waitFor({ timeout: 30000 });
  ok((await p.getByTestId("estado-registro-agente").innerText()).includes("Todavía no estás registrado"), "Soporte: sin registro, el agente lo ve y sabe que ninguna empresa puede elegirlo");
  await p.getByLabel("Nombre visible para las empresas").fill("M");
  await p.getByTestId("guardar-agente").click();
  await p.getByRole("alert").filter({ hasText: "El nombre visible debe tener" }).waitFor({ timeout: 30000 });
  ok(sql("select count(*) from plataforma.agente_soporte") === "0", "Soporte: un nombre demasiado corto no se registra");
  await foto(p, "03_soporte_sin_sesiones");
  const ce = await nav.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce" });
  const e = await ce.newPage();
  await entrarEmpresa(e, "admin@talleres.test");
  await e.goto(`${BASE}/consola/soporte`);
  await e.getByTestId("abrir-sesion-soporte").waitFor({ timeout: 30000 });
  await e.getByTestId("abrir-sesion-enviar").click();
  ok((await e.getByRole("alert").count()) >= 3, "Soporte (empresa): un formulario vacío señala lo que falta y no abre nada");
  ok(sql("select count(*) from core.sesion_soporte") === "0", "Soporte (empresa): no se abrió ninguna sesión con el formulario vacío");
  // Sin ningún agente registrado, la empresa no tiene a quién elegir y no hay un campo donde escribir un identificador.
  await e.getByTestId("sin-agentes").waitFor({ timeout: 30000 });
  ok((await e.getByLabel("Agente de soporte").locator("option").count()) === 1 && (await e.getByLabel("Identificador del agente de soporte").count()) === 0, "Soporte (empresa): sin agentes registrados no se ofrece ninguno y no se escribe un identificador");
  await foto(e, "03a0_empresa_sin_agentes");
  // El agente se registra con su nombre visible en su pantalla; la empresa lo ve en la lista sin ningún dato más.
  await p.getByLabel("Nombre visible para las empresas").fill("Marta Soporte (ejemplo)");
  await p.getByTestId("guardar-agente").click();
  await p.getByText("Registro guardado. Las empresas te ven").waitFor({ timeout: 30000 });
  ok(sql(`select count(*) from plataforma.agente_soporte where user_id = '${SUPER_ID}' and nombre_visible = 'Marta Soporte (ejemplo)' and disponible`) === "1", "Soporte: el registro del agente queda en una tabla de solo inserción");
  await foto(p, "03_soporte_registro_agente");
  await e.reload();
  await e.getByTestId("abrir-sesion-soporte").waitFor({ timeout: 30000 });
  await e.getByLabel("Agente de soporte").locator("option", { hasText: "Marta Soporte (ejemplo)" }).waitFor({ state: "attached", timeout: 30000 });
  ok((await e.getByLabel("Agente de soporte").locator("option").count()) === 2, "Soporte (empresa): la lista ofrece solo al agente registrado");
  ok(!(await e.getByLabel("Agente de soporte").innerText()).includes("@"), "Soporte (empresa): la lista no enseña correos, solo el nombre visible");
  await e.getByLabel("Agente de soporte").selectOption({ label: "Marta Soporte (ejemplo)" });
  await e.getByLabel("Ticket").fill("SOP-E2E-1");
  await e.getByLabel("Motivo").fill("Revisar una importación de personas que falló");
  await e.getByLabel("Duración").selectOption("3");
  await e.getByTestId("abrir-sesion-enviar").click();
  await e.getByTestId("aviso-soporte").waitFor({ timeout: 30000 });
  ok(sql("select count(*) from core.sesion_soporte where ticket = 'SOP-E2E-1' and fin - inicio = interval '3 hours'") === "1", "Soporte (empresa): la sesión se abre con el ticket, el motivo y la duración elegida");
  ok(sql("select count(*) from ledger.auditoria_admin where accion = 'soporte.abrir'") === "1", "Soporte (empresa): la apertura queda en la cadena de auditoría de la empresa");
  ok(await e.getByTestId("sesion-abierta").first().getAttribute("data-estado") === "abierta", "Soporte (empresa): la sesión aparece abierta con su botón de cerrar");
  ok((await e.getByTestId("agente-de-la-sesion").first().innerText()).includes("Marta Soporte (ejemplo)"), "Soporte (empresa): la sesión dice con qué agente se abrió");
  await foto(e, "03a_empresa_sesion_abierta");
  // Las sesiones salen del servidor y no del navegador: otro navegador, sin nada guardado, las ve igual.
  const ce2 = await nav.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce" });
  const e2 = await ce2.newPage();
  await entrarEmpresa(e2, "admin@talleres.test");
  await e2.goto(`${BASE}/consola/soporte`);
  await e2.getByTestId("sesion-abierta").first().waitFor({ timeout: 30000 });
  ok((await e2.getByTestId("sesion-abierta").first().getAttribute("data-estado")) === "abierta" && (await e2.getByTestId("sesion-abierta").first().innerText()).includes("SOP-E2E-1"), "Soporte (empresa): desde otro navegador la sesión abierta también está en la lista");
  ok((await e.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("ops.soporte")))).length === 0, "Soporte (empresa): la pantalla no guarda sesiones en el navegador");
  await ce2.close();
  await p.reload();
  await p.getByTestId("sesion-soporte").first().waitFor({ timeout: 30000 });
  ok((await p.getByTestId("sesion-soporte").first().getAttribute("data-estado")) === "abierta", "Soporte: la plataforma ve la sesión abierta por la empresa");
  await p.getByTestId("ver-resumen-soporte").click();
  await p.getByTestId("resumen-soporte").waitFor({ timeout: 30000 });
  const resumen = await p.getByTestId("resumen-soporte").innerText();
  ok(resumen.includes("Talleres Norte") && /Trabajadores activos/.test(resumen), "Soporte: con la sesión abierta, el resumen de la empresa (sin personas)");
  ok(sql("select count(*) from ledger.auditoria_admin where accion = 'soporte.leer'") === "1", "Soporte: la lectura queda en la cadena de la empresa");
  await foto(p, "03_soporte_resumen");
  // La empresa cierra su sesión y la plataforma ya no puede pedir nada
  await e.getByTestId("cerrar-sesion").click();
  await e.getByText("Sesión cerrada. La plataforma ya no ve los datos de tu empresa.").waitFor({ timeout: 30000 });
  ok(sql("select count(*) from core.sesion_soporte_cierre") === "1", "Soporte (empresa): cerrar la sesión deja su cierre registrado");
  ok((await e.getByTestId("sesion-abierta").first().getAttribute("data-estado")) === "cerrada" && (await e.getByTestId("sesion-abierta").first().innerText()).includes("cerrada por la empresa"), "Soporte (empresa): la lista dice que la sesión está cerrada y quién la cerró");
  await foto(e, "03b_empresa_sesion_cerrada");
  await p.reload();
  await p.getByTestId("sesion-soporte").first().waitFor({ timeout: 30000 });
  ok((await p.getByTestId("sesion-soporte").first().getAttribute("data-estado")) === "cerrada" && await p.getByTestId("ver-resumen-soporte").isDisabled(), "Soporte: con la sesión cerrada, la plataforma ya no puede pedir el resumen");
  // Paginación: con más de diez sesiones la lista se reparte en páginas y solo se pueden pedir las abiertas.
  sql(`set session_replication_role = replica; insert into core.sesion_soporte (tenant_id, agente, ticket, motivo, consentimiento_por, inicio, consentimiento_en, fin)
         select t.id, '${SUPER_ID}', 'SOP-HIST-' || g, 'Sesión histórica de relleno para probar la paginación', u.id, now() - make_interval(mins => 300 + g * 10), now() - make_interval(mins => 300 + g * 10), now() - make_interval(mins => 240 + g * 10)
           from generate_series(1, 12) g, core.tenant t, auth.users u where t.nombre like 'Talleres Norte%' and u.email = 'admin@talleres.test'`);
  await e.reload();
  await e.getByTestId("sesiones-rango").waitFor({ timeout: 30000 });
  ok(/Página 1 de 2 · 13 sesiones/.test(await e.getByTestId("sesiones-rango").innerText()) && (await e.getByTestId("sesion-abierta").count()) === 10, "Soporte (empresa): con 13 sesiones, la primera página trae diez y dice «Página 1 de 2»");
  ok(await e.getByTestId("sesiones-anterior").isDisabled(), "Soporte (empresa): en la primera página no se puede retroceder");
  await e.getByTestId("sesiones-siguiente").click();
  await e.getByText(/Página 2 de 2/).waitFor({ timeout: 30000 });
  ok((await e.getByTestId("sesion-abierta").count()) === 3 && await e.getByTestId("sesiones-siguiente").isDisabled(), "Soporte (empresa): la segunda página trae las tres restantes y no hay una tercera");
  await foto(e, "03c_empresa_sesiones_paginadas");
  await e.getByLabel("Mostrar solo las sesiones abiertas").click();
  await e.getByTestId("sin-sesiones-abiertas").waitFor({ timeout: 30000 });
  ok(true, "Soporte (empresa): «solo abiertas» dice que no hay ninguna tras cerrar la suya");
  await ce.close();

  // 3b. Auditoría: lo anterior queda registrado
  await p.goto(`${BASE}/plataforma/auditoria`);
  await p.getByTestId("tabla-auditoria").waitFor({ timeout: 30000 });
  const auditoria = await p.getByTestId("tabla-auditoria").innerText();
  ok(/Sesión de soporte abierta/.test(auditoria) && /Lectura con sesión de soporte/.test(auditoria) && /Sesión de soporte cerrada/.test(auditoria) && /Alta de empresa/.test(auditoria), "Auditoría: aparecen el alta, la apertura, la lectura y el cierre de soporte");
  ok(!auditoria.includes("@"), "Auditoría: sin correos ni datos de negocio, solo autor seudonimizado");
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
