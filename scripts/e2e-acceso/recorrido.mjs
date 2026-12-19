#!/usr/bin/env node
// Recorrido de navegador (Chromium + Playwright) del acceso escalonado y la vinculación de dispositivo, contra
// scripts/e2e-acceso/entorno.sh. Cada paso ocurre de verdad (login, firma del dispositivo, llave con un autenticador
// virtual, aprobación entre dos móviles) y se comprueba también en la base. Capturas a deviceScaleFactor 2. Datos sintéticos.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import * as OTPAuth from "otpauth";
import { TOTP_ADMIN_A } from "../e2e/totp.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:3700";
const API = process.env.E2E_API ?? "http://127.0.0.1:54910";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/acceso";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "127.0.0.1", "-p", "54900", "-U", "postgres", "-d", "acceso_app", "-c", c], { encoding: "utf8" }).trim();
const ANON = process.env.E2E_ANON ?? execFileSync("bash", ["-c", "grep -m1 '^CLAVE_ANONIMA=' /tmp/acceso-servidor.log | cut -d= -f2"], { encoding: "utf8" }).trim();
const resultados = [];
const ok = (cond, texto) => { resultados.push(Boolean(cond)); console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); };
const foto = (page, n, completa = false) => page.screenshot({ path: join(SALIDA, `${n}.png`), fullPage: completa });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const codigoTotp = () => new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(TOTP_ADMIN_A), digits: 6, period: 30 }).generate();
const UA_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const UA_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

// ---- API directa (como lo haría otro cliente) para comprobar el servidor sin pasar por la interfaz ----
async function login(correo) {
  const r = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "content-type": "application/json" }, body: JSON.stringify({ email: correo, password: CLAVE }) });
  return (await r.json()).access_token;
}
async function rpc(token, nombre, args = {}) {
  const r = await fetch(`${API}/rest/v1/rpc/${nombre}`, { method: "POST", headers: { apikey: ANON, authorization: `Bearer ${token}`, "content-type": "application/json", "content-profile": "api", "accept-profile": "api" }, body: JSON.stringify(args) });
  return { estado: r.status, cuerpo: await r.json().catch(() => null) };
}

async function contexto(browser, { movil = false, ua = undefined } = {}) {
  const ctx = await browser.newContext(movil ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: ua ?? UA_ANDROID, locale: "es-ES", timezoneId: "Europe/Madrid" }
    : { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("  [error de página]", e.message));
  return { ctx, page };
}
async function entrar(page, correo) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}
// Si la operación pidió segundo factor reciente, lo confirma con el código de la aplicación y devuelve si apareció el diálogo.
async function confirmarSiPide(page, captura) {
  const d = page.getByTestId("dialogo-reautenticar");
  const salio = await d.waitFor({ timeout: 4000 }).then(() => true, () => false);
  if (!salio) return false;
  if (captura) await foto(page, captura);
  await page.getByLabel(/Código de seis cifras/).fill(codigoTotp());
  await page.getByTestId("reauth-confirmar").click();
  await d.waitFor({ state: "detached", timeout: 10000 });
  return true;
}
async function tokenDe(page) {
  return page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.endsWith("-auth-token")); return JSON.parse(localStorage.getItem(k)).access_token; });
}

const BANDERAS = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ headless: true, args: BANDERAS });
const sedeCentro = sql("select id from core.sede where nombre = 'Sede Centro'");
const tAdminLogin = { t: 0 };

try {
  // ============================================================================================
  // 1. El administrador no entra sin segundo factor
  // ============================================================================================
  const adm = await contexto(browser);
  await entrar(adm.page, "admin@piloto.test");
  await adm.page.getByTestId("segundo-factor").waitFor();
  ok(true, "Administrador: con la contraseña sola llega a «Un paso más para entrar»");
  await foto(adm.page, "01_admin_pide_segundo_factor");
  await adm.page.goto(`${BASE}/consola/planificacion`);
  await adm.page.waitForURL(/\/acceso/);
  ok(/\/acceso/.test(adm.page.url()), "Administrador: la consola lo devuelve a la pantalla de acceso mientras no confirme");
  const tokenAal1 = await login("admin@piloto.test");
  const r1 = await rpc(tokenAal1, "acceso_config");
  ok(r1.estado >= 400 && /42501/.test(JSON.stringify(r1.cuerpo)), "Servidor: con la contraseña sola, la configuración de acceso responde 42501 (no es solo la interfaz)");
  const r1b = await rpc(tokenAal1, "guardar_acceso_ajustes", { p: { vinculacion: "avisar" } });
  ok(r1b.estado >= 400, "Servidor: y tampoco deja guardar ajustes");
  await adm.page.getByLabel("Código", { exact: true }).fill("000000");
  await adm.page.getByRole("button", { name: "Verificar" }).click();
  await adm.page.getByText(/no es correcto/).waitFor();
  ok(true, "Administrador: un código equivocado no entra");
  await adm.page.getByLabel("Código", { exact: true }).fill(codigoTotp());
  await adm.page.getByRole("button", { name: "Verificar" }).click();
  await adm.page.waitForURL(/\/consola\//, { timeout: 20000 });
  tAdminLogin.t = Date.now();
  ok(/\/consola\//.test(adm.page.url()), "Administrador: con el código de la aplicación entra a la consola");

  // ============================================================================================
  // 2. Configuración: modo avisar y ventana de reautenticación de un minuto
  // ============================================================================================
  await adm.page.goto(`${BASE}/consola/acceso`);
  await adm.page.getByTestId("modo-avisar").waitFor();
  await foto(adm.page, "02_consola_acceso_inicio", true);
  ok(await adm.page.getByTestId("modo-apagada").isChecked(), "Consola: sin ajustes la vinculación está apagada");
  await adm.page.getByTestId("modo-avisar").click();
  await adm.page.getByText("Modo guardado.").waitFor();
  await adm.page.getByTestId("reauth-minutos").fill("1");
  await adm.page.getByTestId("reauth-minutos").blur();
  await adm.page.getByText("Ventana guardada.").waitFor();
  ok(sql("select vinculacion || ':' || reauth_minutos from acceso.ajustes") === "avisar:1", "Base: ajustes avisar y ventana de 1 minuto guardados");
  ok(Number(sql("select count(*) from ledger.auditoria_admin where objeto = 'acceso.ajustes' or objeto like 'acceso.%'")) >= 1, "Libro: el cambio de política quedó en la auditoría inmutable");

  // ============================================================================================
  // 3. El operario entra sin TOTP desde su móvil; un segundo móvil nuevo queda pendiente (en modo avisar sigue trabajando)
  // ============================================================================================
  const m1 = await contexto(browser, { movil: true });
  await entrar(m1.page, "ana@piloto.test");
  await m1.page.waitForURL(/\/app/, { timeout: 20000 });
  await m1.page.getByText(/Hoy|Turnos|Inicio/).first().waitFor();
  ok(/\/app/.test(m1.page.url()), "Operaria: entra con contraseña, sin segundo factor");
  await esperar(800);
  ok(Number(sql("select count(*) from dispositivos.dispositivo where estado = 'activo' and tipo = 'movil_personal'")) === 1, "Base: su móvil quedó vinculado como primer dispositivo");
  ok(sql("select nombre from dispositivos.dispositivo limit 1") === "Android · Chrome", "Base: el nombre es solo la familia («Android · Chrome»), sin la cadena del navegador");
  await foto(m1.page, "03_ana_movil1_entra");
  await m1.page.goto(`${BASE}/app/cuenta/dispositivos`);
  await m1.page.getByTestId("dispositivo-actual").waitFor();
  await foto(m1.page, "04_ana_mis_dispositivos", true);
  ok(true, "Operaria: «Mis dispositivos» marca el móvil actual");

  const m2 = await contexto(browser, { movil: true, ua: UA_IPHONE });
  await entrar(m2.page, "ana@piloto.test");
  await m2.page.waitForURL(/\/app/, { timeout: 20000 });
  await esperar(1000);
  ok(Number(sql("select count(*) from acceso.solicitud_dispositivo where estado = 'pendiente'")) === 1, "Base: el segundo móvil quedó como solicitud pendiente, no como dispositivo");
  ok(Number(sql("select count(*) from dispositivos.dispositivo where estado = 'activo' and usuario_id = (select id from auth.users where email = 'ana@piloto.test')")) === 1, "Base: la operaria sigue teniendo un solo dispositivo activo");

  // ============================================================================================
  // 4. Fichaje por QR desde un dispositivo no vinculado: baja el grado y queda marcado
  // ============================================================================================
  const sup = await login("supervisor@piloto.test");
  async function fichajeQr(page, tipo) {
    const q = (await rpc(sup, "emitir_qr", { p_sede: sedeCentro })).cuerpo.token;
    const tok = await tokenDe(page);
    const perfil = (await rpc(tok, "mi_perfil")).cuerpo;
    const canje = (await rpc(tok, "canjear_qr", { p_token: q })).cuerpo;
    const contenido = JSON.stringify({ event_id: crypto.randomUUID(), origen: "aparato", device_id: crypto.randomUUID(), device_seq: 1, device_prev_hash: "0".repeat(64), boot_id: crypto.randomUUID(), t_mono: 1000,
      worker_ref: perfil.trabajadores[0].worker_ref, event_type: tipo, schema_version: 1, t_wall: new Date().toISOString().replace(/\.\d+Z$/, "Z"), declared_time_quality: "no_anclada", declared_metodo: "qr_dinamico", declared_g_level: 2 });
    return (await rpc(tok, "fichar", { p_contenido: contenido, p_turno_ref: null, p_evidencia: { qr_canje: canje.canje_id } })).cuerpo;
  }
  const rNV = await fichajeQr(m2.page, "entrada");
  ok(rNV.estado === "creado" && rNV.g_verificado === 1 && rNV.avisos.includes("dispositivo_no_vinculado"), `QR desde el móvil sin vincular: entra (${rNV.estado}), grado ${rNV.g_verificado} en vez de 2 y marcado`);
  const rV = await fichajeQr(m1.page, "salida");
  ok(rV.estado === "creado" && rV.g_verificado === 2 && !rV.avisos.includes("dispositivo_no_vinculado"), `QR desde el móvil vinculado: grado ${rV.g_verificado} y sin marca`);
  ok(Number(sql("select count(*) from acceso.senal where tipo = 'fichaje_sin_vincular'")) === 1, "Base: la señal de fichaje sin vincular quedó anclada en el libro");

  // ============================================================================================
  // 5. Se exige la vinculación: el administrador confirma de nuevo (autenticación escalonada) y el móvil nuevo espera
  // ============================================================================================
  m1.page.goto(`${BASE}/app/cuenta/dispositivos`);
  await esperar(Math.max(0, 66000 - (Date.now() - tAdminLogin.t)));
  await adm.page.goto(`${BASE}/consola/acceso`);
  await adm.page.getByTestId("modo-exigir").waitFor();
  await adm.page.getByTestId("modo-exigir").click();
  const pidio = await confirmarSiPide(adm.page, "05_admin_reautenticar");
  ok(pidio, "Administrador: cambiar la política pasado el minuto pide el segundo factor otra vez (KA001) y la operación sigue tras confirmar");
  await adm.page.getByText(/cada acceso necesita un dispositivo vinculado/).waitFor({ timeout: 15000 });
  ok(sql("select vinculacion from acceso.ajustes") === "exigir", "Base: la vinculación pasó a «exigir»");
  const a2 = await adm.page.getByTestId("modo-exigir").isChecked();
  ok(a2, "Consola: el modo exigido queda marcado");
  ok(Number(sql("select count(*) from dispositivos.dispositivo where usuario_id = (select id from auth.users where email = 'admin@piloto.test') and estado = 'activo'")) === 1, "Base: para exigir, el dispositivo del administrador se vinculó antes (no se deja fuera)");
  await foto(adm.page, "06_consola_exigir", true);

  await m2.page.reload();
  await m2.page.getByTestId("dispositivo-nuevo").waitFor({ timeout: 20000 });
  const codigo = (await m2.page.getByTestId("codigo-dispositivo").innerText()).trim();
  ok(/^[0-9A-Z]{6}$/.test(codigo), `Móvil nuevo: «Este dispositivo es nuevo» con su código corto (${codigo})`);
  await foto(m2.page, "07_ana_movil2_dispositivo_nuevo");
  ok((await rpc(await tokenDe(m2.page), "mi_perfil")).estado >= 400, "Servidor: el móvil pendiente no obtiene ni su perfil (el token sale sin tenant ni rol)");

  // ============================================================================================
  // 6. Se aprueba desde el dispositivo anterior; el límite de uno retira el más antiguo
  // ============================================================================================
  await m1.page.goto(`${BASE}/app`);
  await m1.page.getByTestId("aviso-dispositivo-nuevo").waitFor({ timeout: 20000 });
  await foto(m1.page, "08_ana_movil1_aprobar");
  await m1.page.getByLabel("Código del móvil nuevo").fill("ZZZZZZ");
  await m1.page.getByTestId("aprobar-dispositivo").click();
  await m1.page.getByText(/El código no coincide/).waitFor();
  ok(true, "Aprobación: un código equivocado no aprueba");
  await m1.page.getByLabel("Código del móvil nuevo").fill(codigo);
  await m1.page.getByTestId("aprobar-dispositivo").click();
  await m1.page.getByTestId("dispositivo-revocado").waitFor({ timeout: 20000 });
  ok(true, "Límite: el móvil anterior se retira y su pantalla lo dice");
  await foto(m1.page, "09_ana_movil1_retirado");
  ok(sql("select count(*) from dispositivos.dispositivo where usuario_id = (select id from auth.users where email = 'ana@piloto.test') and estado = 'activo'") === "1", "Base: un solo móvil activo para la operaria");
  ok(sql("select count(*) from dispositivos.dispositivo where usuario_id = (select id from auth.users where email = 'ana@piloto.test') and estado = 'revocado' and motivo_revocacion = 'sustitucion'") === "1", "Base: el más antiguo quedó revocado por sustitución");
  await m2.page.waitForURL(/\/app/, { timeout: 30000 });
  await m2.page.getByText(/Hoy|Turnos|Inicio/).first().waitFor();
  ok(/\/app/.test(m2.page.url()), "Móvil nuevo: en cuanto se aprueba, entra");
  await foto(m2.page, "10_ana_movil2_entra");
  ok((await rpc(await tokenDe(m1.page), "mi_perfil")).estado >= 400, "Servidor: el móvil retirado ya no obtiene su perfil");
  await m2.page.goto(`${BASE}/app/cuenta/dispositivos`);
  await m2.page.getByTestId("dispositivo-actual").waitFor();
  await foto(m2.page, "11_ana_movil2_mis_dispositivos", true);

  // ============================================================================================
  // 7. Nivel 2 para el supervisor: llave del teléfono (huella o rostro) con un autenticador virtual
  // ============================================================================================
  await adm.page.goto(`${BASE}/consola/acceso`);
  await adm.page.getByTestId("nivel-supervisor").waitFor();
  await adm.page.getByTestId("nivel-supervisor").selectOption("2");
  await confirmarSiPide(adm.page);
  await adm.page.getByText("Política guardada.").waitFor({ timeout: 15000 });
  ok(sql("select nivel_minimo from acceso.politica where rol = 'supervisor' and sede_id is null") === "2", "Base: nivel mínimo 2 para el supervisor");
  const su = await contexto(browser, { movil: true });
  const cdp = await su.ctx.newCDPSession(su.page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await entrar(su.page, "supervisor@piloto.test");
  await su.page.getByTestId("segundo-factor").waitFor({ timeout: 20000 });
  ok(await su.page.getByTestId("activar-llave").isVisible(), "Supervisor (nivel 2): tras vincular su móvil, se le ofrece activar la llave del teléfono");
  await foto(su.page, "12_supervisor_nivel2");
  const tSup = await tokenDe(su.page);
  ok((await rpc(tSup, "mi_perfil")).estado >= 400, "Servidor: sin la llave, el supervisor no obtiene su perfil aunque su dispositivo esté vinculado");
  await su.page.getByTestId("activar-llave").click();
  await su.page.waitForURL(/\/consola\//, { timeout: 30000 });
  ok(/\/consola\//.test(su.page.url()), "Supervisor: con la huella (autenticador virtual) entra");
  ok(Number(sql("select count(*) from acceso.llave where revocada_en is null")) === 1, "Base: solo se guardó la clave pública de la llave");
  ok(sql("select uv from acceso.verificacion_sesion limit 1") === "t", "Base: la llave se comprobó con verificación de usuario");
  await foto(su.page, "13_supervisor_dentro");

  // ============================================================================================
  // 8. Vista del administrador: dispositivos por persona y señales
  // ============================================================================================
  await adm.page.goto(`${BASE}/consola/acceso`);
  await adm.page.getByTestId("senales").waitFor();
  await adm.page.getByTestId("fila-persona").first().waitFor();
  await esperar(800);
  await foto(adm.page, "14_consola_acceso_completa", true);
  const tipos = sql("select string_agg(distinct tipo, ',' order by tipo) from acceso.senal");
  ok(/alta/.test(tipos) && /aprobacion/.test(tipos) && /sustitucion/.test(tipos) && /solicitud/.test(tipos) && /fichaje_sin_vincular/.test(tipos), `Señales: ${tipos}`);
  ok(Number(sql("select count(*) from acceso.senal where libro_seq is null")) === 0, "Libro: toda señal está anclada en el libro inalterable");
  ok(sql("select (ledger.verificar_auditoria(id) ->> 'ok') from core.tenant where nombre = 'Empresa Piloto Simulada'") === "true", "Libro: la cadena de auditoría del cliente verifica");
  ok(sql("select count(*) from information_schema.columns where table_schema = 'acceso' and table_name = 'senal' and column_name ~* '^(ip|ip_.*|.*_ip|posicion.*|lat.*|lon.*|geo.*|punt.*|score|riesgo.*)$'") === "0", "Privacidad: la señal no guarda posición, IP ni puntuación");

  // Operario: no ve la consola de acceso
  await m2.page.goto(`${BASE}/consola/acceso`);
  await esperar(1500);
  ok(!/\/consola\/acceso/.test(m2.page.url()), "Operaria: no entra en la consola de acceso");
} catch (e) {
  console.log("FALLA recorrido:", e.message);
  resultados.push(false);
} finally {
  await browser.close();
}
const pasan = resultados.filter(Boolean).length;
console.log(`\n${pasan}/${resultados.length} comprobaciones pasan`);
process.exit(pasan === resultados.length ? 0 : 1);
