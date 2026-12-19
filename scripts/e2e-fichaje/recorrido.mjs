#!/usr/bin/env node
// Recorrido de navegador (Chromium + Playwright) de los métodos de fichaje, contra scripts/e2e-fichaje.
// Cada método ficha de verdad y la comprobación final mira que el evento esté en el libro con su método y
// su grado verificado por el servidor: QR dinámico escaneado con una cámara falsa, PIN en tableta (con y
// sin red), foto, llave del teléfono con un autenticador virtual, y geocerca dentro y fuera. Datos sintéticos.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";
import { escribirY4m } from "./qr-y4m.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.E2E_APP ?? "http://localhost:3200";
const API = process.env.E2E_API ?? "http://localhost:54400";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/claude-0/s/079110742797/scratchpad/fichaje";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", "55432", "-U", "postgres", "-d", "fich_app", "-c", c], { encoding: "utf8" }).trim();
const resultados = [];
const ok = (cond, texto) => { resultados.push(Boolean(cond)); console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); };
const foto = (page, n, completa = false) => page.screenshot({ path: join(SALIDA, `${n}.png`), fullPage: completa });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
// Firma con el ratón sobre el lienzo de signature_pad y la confirma.
async function firmar(page) {
  await page.getByTestId("firma-pad").waitFor();
  const c = await page.getByTestId("lienzo-firma").boundingBox();
  await page.mouse.move(c.x + 30, c.y + c.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 14; i++) await page.mouse.move(c.x + 30 + i * (c.width - 60) / 14, c.y + c.height * (0.5 + 0.25 * Math.sin(i / 2)), { steps: 3 });
  await page.mouse.up();
  await esperar(200);
  await page.getByTestId("confirmar-firma").click();
}

const BANDERAS = ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const CENTRO = { latitude: 40.416775, longitude: -3.70379, accuracy: 10 };
const LEJOS = { latitude: 40.43, longitude: -3.70379, accuracy: 10 };

async function entrar(page, correo, mfa = false) {
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
}
const ultimo = (nombre) => sql(`select e.metodo_declarado || '|' || v.metodo || '|' || v.g_verificado || '|' || coalesce(v.geocerca, '-') || '|' || e.event_type from ledger.evento e join fich.verificacion v on v.tenant_id = e.tenant_id and v.event_id = e.event_id join core.trabajador w on w.worker_ref = e.worker_ref and w.tenant_id = e.tenant_id where w.id = md5('ops-e2e:t-${nombre}')::uuid order by e.seq desc limit 1`);
const cuenta = (nombre) => Number(sql(`select count(*) from ledger.evento e join core.trabajador w on w.worker_ref = e.worker_ref and w.tenant_id = e.tenant_id where w.id = md5('ops-e2e:t-${nombre}')::uuid`));

const nav = await chromium.launch({ args: BANDERAS });
let fallo = null;
let pagActual = null;
try {
  // =========================================================================================
  // 1. Administradora: política, geocerca y PIN
  // =========================================================================================
  const ctxAdmin = await nav.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid" });
  const admin = await ctxAdmin.newPage();
  pagActual = admin;
  admin.on("pageerror", (e) => console.log("  [error de página admin]", e.message));
  await entrar(admin, "admin@piloto.test", true);
  await admin.waitForURL("**/consola/planificacion");
  await admin.goto(`${BASE}/consola/fichaje`);
  await admin.getByTestId("pestana-politica").click();
  await admin.getByTestId("politica").waitFor();
  ok(await admin.getByTestId("m-pin_kiosco").isChecked(), "Política: la plantilla v2 ofrece PIN, QR, llave y sesión sin cambiar nada");
  ok(await admin.getByTestId("m-passkey").isChecked(), "Política: la llave del teléfono es una opción encendida, ya no un suelo prohibido");
  await admin.getByTestId("biometria").check();
  await admin.getByTestId("g-minimo").selectOption("1");
  // Rotación larga para que el QR que lee la cámara falsa no caduque mientras arranca el segundo navegador.
  await admin.getByTestId("qr-rotacion").fill("150");
  await foto(admin, "01_politica_escritorio");
  await admin.getByTestId("guardar-politica").click();
  await admin.getByText(/Política publicada/).waitFor();
  ok(true, "Política: la administradora publica la política de la empresa (con la biometría del teléfono exigida)");

  // Geocerca: dibuja un polígono sobre el mapa y lo guarda en modo «exigir».
  await admin.getByTestId("pestana-geocerca").click();
  await admin.getByTestId("geocerca").waitFor();
  const mapa = admin.getByTestId("mapa");
  await mapa.locator("canvas").first().waitFor();
  await esperar(2500);
  await admin.getByTestId("dibujar").click();
  await esperar(4000);
  const caja = await mapa.boundingBox();
  const cx = caja.x + caja.width / 2;
  const cy = caja.y + caja.height / 2;
  for (const [dx, dy] of [[-140, -110], [150, -110], [150, 110], [-140, 110]]) { await admin.mouse.click(cx + dx, cy + dy); await esperar(250); }
  await admin.mouse.click(cx - 140, cy + 110);
  await esperar(500);
  const puntos = await admin.getByTestId("puntos-geocerca").innerText();
  ok(/4 puntos/.test(puntos), `Geocerca: se dibujó un polígono de cuatro puntos en el mapa (${puntos})`);
  await admin.getByTestId("modo-exigir").check();
  await foto(admin, "02_geocerca_mapa_escritorio");
  await admin.getByTestId("guardar-geocerca").click();
  await admin.getByText(/Geocerca guardada/).waitFor();
  ok(Number(sql("select count(*) from fich.geocerca_sede where tipo = 'poligono'")) === 1 && sql("select geocerca_modo from core.sede where id = md5('ops-e2e:sede-centro')::uuid") === "exigir", "Geocerca: queda guardada como polígono versionado y la sede exige estar dentro");

  // PIN de dos personas sin cuenta (las usa la tableta).
  await admin.getByTestId("pestana-pin").click();
  await admin.getByTestId("pines").waitFor();
  const fila = (n) => admin.locator("tr", { hasText: n });
  await fila("Marta Vega").getByTestId("generar-pin").click();
  const pinMarta = (await admin.getByTestId("pin-nuevo").locator("strong").nth(1).innerText()).trim();
  await admin.getByRole("button", { name: "Ocultar" }).click();
  await fila("Pablo Nieto").getByTestId("generar-pin").click();
  const pinPablo = (await admin.getByTestId("pin-nuevo").locator("strong").nth(1).innerText()).trim();
  await foto(admin, "03_pines_escritorio");
  ok(/^\d{4}$/.test(pinMarta) && /^\d{4}$/.test(pinPablo), "PIN: el servidor genera los PIN y los muestra una sola vez");
  await admin.reload();
  await admin.getByTestId("pestana-pin").click();
  await fila("Marta Vega").getByText("Tiene PIN").waitFor();
  ok((await admin.getByTestId("pin-nuevo").count()) === 0, "PIN: tras recargar ya no se puede volver a ver");

  // =========================================================================================
  // 2. Tableta: QR de la sede
  // =========================================================================================
  const ctxTab = await nav.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", permissions: ["camera"] });
  const tab = await ctxTab.newPage();
  pagActual = tab;
  tab.on("pageerror", (e) => console.log("  [error de página tableta]", e.message));
  await entrar(tab, "supervisor@piloto.test");
  await tab.waitForURL("**/consola/**");
  await tab.goto(`${BASE}/quiosco/qr`);
  await tab.getByTestId("qr-sede").waitFor();
  const token1 = await tab.getByTestId("qr-sede").getAttribute("data-token");
  ok(/^K1\.[0-9a-f-]{36}\.\d+\.[0-9a-f]{64}$/.test(token1), "QR: la tableta muestra un código firmado por el servidor");
  await foto(tab, "04_tableta_qr");

  // =========================================================================================
  // 3. Trabajadora Ana (móvil, 390 px): sesión + geocerca dentro, QR, foto, llave, geocerca fuera
  // =========================================================================================
  const ctxAna = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", geolocation: CENTRO, permissions: ["geolocation", "camera"], isMobile: true, hasTouch: true });
  const ana = await ctxAna.newPage();
  pagActual = ana;
  ana.on("pageerror", (e) => console.log("  [error de página Ana]", e.message));
  await entrar(ana, "ana@piloto.test");
  await ana.waitForURL("**/app");
  await ana.goto(`${BASE}/app/fichaje`);
  await ana.getByTestId("boton-fichar").waitFor();
  await ana.getByTestId("estado-ubicacion").getByText("Estás en la zona de la sede.").waitFor();
  await foto(ana, "05_movil_fichaje_metodos");
  ok(await ana.getByTestId("metodo-qr_dinamico").isVisible() && await ana.getByTestId("metodo-passkey").isVisible(), "Móvil: ofrece sesión, QR y llave según la política");
  await ana.getByTestId("boton-fichar").click();
  await ana.getByTestId("recibo-ultimo").waitFor();
  await esperar(1200);
  ok(ultimo("ana") === "sesion_app|sesion_app|2|dentro|entrada", `Geocerca dentro: entrada con sesión, grado 2 (1 + dentro) y «dentro» en el libro (${ultimo("ana")})`);
  await foto(ana, "06_movil_recibo_entrada");

  // Fuera de la zona: el móvil avisa y no deja (modo «exigir»).
  await ctxAna.setGeolocation(LEJOS);
  await ana.reload();
  await ana.getByTestId("estado-ubicacion").getByText("Estás fuera de la zona de la sede.").waitFor({ timeout: 15000 });
  await ana.getByText("Esta sede exige estar dentro de su zona para fichar.").waitFor();
  ok(await ana.getByTestId("boton-fichar").isDisabled(), "Geocerca fuera: el botón de fichar queda bloqueado en el móvil");
  const antes = cuenta("ana");
  await foto(ana, "07_movil_fuera_de_zona");
  ok(cuenta("ana") === antes, "Geocerca fuera: el móvil no deja fichar con «exigir»");
  // Un cliente manipulado salta ese aviso: el servidor lo rechaza igualmente.
  const rechazo = await ana.evaluate(async ({ api }) => {
    const claves = Object.keys(localStorage).filter((k) => k.includes("auth-token"));
    const tok = JSON.parse(localStorage.getItem(claves[0])).access_token;
    const perfil = await (await fetch(`${api}/rest/v1/rpc/mi_perfil`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "content-type": "application/json", "content-profile": "api", apikey: tok }, body: "{}" })).json();
    const w = perfil.trabajadores[0].worker_ref;
    const id = crypto.randomUUID();
    const pos = { lat: 40.43, lon: -3.70379, precision_m: 10 };
    const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${id}:${pos.lat.toFixed(6)}:${pos.lon.toFixed(6)}:${pos.precision_m}`))), (b) => b.toString(16).padStart(2, "0")).join("");
    const contenido = JSON.stringify({ event_id: id, origen: "aparato", device_id: crypto.randomUUID(), device_seq: 1, device_prev_hash: "0".repeat(64), boot_id: crypto.randomUUID(), t_mono: 5, worker_ref: w, event_type: "salida", schema_version: 1, t_wall: new Date().toISOString(), declared_time_quality: "no_anclada", declared_metodo: "sesion_app", declared_g_level: 1, pos_commit: h, precision_m: 10 });
    const r = await fetch(`${api}/rest/v1/rpc/fichar`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "content-type": "application/json", "content-profile": "api", apikey: tok }, body: JSON.stringify({ p_contenido: contenido, p_evidencia: { posicion: pos } }) });
    return r.json();
  }, { api: API });
  ok(rechazo.estado === "rechazado" && rechazo.motivo === "fuera_de_geocerca", `Geocerca fuera: el servidor rechaza aunque el cliente lo salte (${rechazo.motivo})`);

  // Llave del teléfono con autenticador virtual.
  await ctxAna.setGeolocation(CENTRO);
  await ana.reload();
  await ana.getByTestId("metodo-passkey").waitFor();
  const cdp = await ctxAna.newCDPSession(ana);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await ana.getByTestId("metodo-passkey").check();
  await ana.getByTestId("alta-llave").click();
  await ana.getByText(/Llave dada de alta/).waitFor({ timeout: 20000 });
  ok(Number(sql("select count(*) from fich.passkey where revocada_en is null")) === 1, "Llave: se da de alta con la huella del teléfono (autenticador virtual) y solo se guarda la clave pública");
  await foto(ana, "08_movil_llave_alta");
  await ana.getByTestId("boton-llave").click();
  await ana.getByTestId("recibo-ultimo").waitFor();
  await esperar(1500);
  ok(ultimo("ana") === "passkey|passkey|5|dentro|salida", `Llave: salida con la llave, grado 5 (4 con verificación de usuario + dentro) en el libro (${ultimo("ana")})`);
  await foto(ana, "09_movil_llave_recibo");

  // Refuerzo: sesión + llave.
  await ana.getByTestId("metodo-sesion_app").check();
  await ana.getByTestId("reforzar-llave").check();
  await ana.getByTestId("boton-fichar").click();
  await ana.getByTestId("recibo-ultimo").waitFor();
  await esperar(1500);
  ok(ultimo("ana") === "sesion_app|sesion_app|3|dentro|entrada".replace("|3|", "|3|") && ultimo("ana").endsWith("|entrada"), `Refuerzo: sesión reforzada con la llave sube de grado (${ultimo("ana")})`);

  // Foto sistemática: la administradora la enciende; Ana ficha con la cámara.
  pagActual = admin;
  await admin.getByTestId("pestana-politica").click();
  await admin.getByTestId("foto-modo").selectOption("100");
  await admin.getByTestId("firma-pedir").check();
  await admin.getByTestId("guardar-politica").click();
  await admin.getByText(/Política publicada/).last().waitFor();
  pagActual = ana;
  await ana.reload();
  await ana.getByTestId("metodo-sesion_app").check();
  await ana.getByTestId("boton-fichar").click();
  await ana.getByTestId("camara-foto").waitFor();
  await esperar(800);
  await foto(ana, "10_movil_camara_foto");
  await ana.getByTestId("hacer-foto").click();
  await firmar(ana);
  await foto(ana, "10b_movil_firma");
  await ana.getByTestId("recibo-ultimo").waitFor();
  await esperar(2000);
  const fotoFila = sql("select f.sha256 || '|' || f.motivo || '|' || f.bytes from fich.foto f join core.trabajador w on w.worker_ref = f.worker_ref where w.id = md5('ops-e2e:t-ana')::uuid order by f.creada_en desc limit 1");
  ok(/^[0-9a-f]{64}\|sistematica\|\d+$/.test(fotoFila), `Foto: queda guardada como evidencia con su huella SHA-256 (${fotoFila.slice(0, 20)}…)`);

  const firmaAna = sql("select f.sha256 || '|' || f.bytes from fich.firma f join core.trabajador w on w.worker_ref = f.worker_ref where w.id = md5('ops-e2e:t-ana')::uuid order by f.creada_en desc limit 1");
  ok(/^[0-9a-f]{64}\|\d+$/.test(firmaAna), `Firma: la firma manuscrita queda guardada con su huella y ligada al evento (${firmaAna.slice(0, 16)}…)`);
  ok(sql("select count(*) from fich.foto f join fich.foto_subida u on u.tenant_id = f.tenant_id and u.ruta = f.ruta and u.sha256 = f.sha256") === sql("select count(*) from fich.foto"), "Huella: toda foto guardada tiene su huella verificada por el servidor con los bytes");
  // Un cliente no puede subir a Storage por su cuenta ni declarar una huella falsa.
  const manipulado = await ana.evaluate(async ({ api }) => {
    const claves = Object.keys(localStorage).filter((k) => k.includes("auth-token"));
    const tok = JSON.parse(localStorage.getItem(claves[0])).access_token;
    const cab = { authorization: `Bearer ${tok}`, apikey: tok };
    const perfil = await (await fetch(`${api}/rest/v1/rpc/mi_perfil`, { method: "POST", headers: { ...cab, "content-type": "application/json", "content-profile": "api" }, body: "{}" })).json();
    const ruta = `${perfil.tenant.id}/${perfil.sedes[0].id}/${crypto.randomUUID()}.jpg`;
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
    const directo = await fetch(`${api}/storage/v1/object/fichaje-fotos/${ruta}`, { method: "POST", headers: { ...cab, "content-type": "image/jpeg" }, body: bytes });
    const falsa = await fetch(`${api}/functions/v1/fichaje-foto?ruta=${ruta}&sha256=${"a".repeat(64)}`, { method: "POST", headers: cab, body: bytes });
    return { directo: directo.status, falsa: falsa.status };
  }, { api: API });
  ok(manipulado.directo === 403, `Huella: subir directamente a Storage se rechaza (${manipulado.directo})`);
  ok(manipulado.falsa === 422, `Huella: declarar un SHA-256 que no es el de los bytes se rechaza en el servidor (${manipulado.falsa})`);

  // =========================================================================================
  // 4. QR escaneado con la cámara (cámara falsa con el código de la tableta)
  // =========================================================================================
  const token = await tab.getByTestId("qr-sede").getAttribute("data-token");
  escribirY4m(join(SALIDA, "qr.y4m"), token);
  const nav2 = await chromium.launch({ args: [...BANDERAS, `--use-file-for-fake-video-capture=${join(SALIDA, "qr.y4m")}`] });
  const ctxLuis = await nav2.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", geolocation: CENTRO, permissions: ["geolocation", "camera"], isMobile: true, hasTouch: true });
  const luis = await ctxLuis.newPage();
  pagActual = luis;
  luis.on("pageerror", (e) => console.log("  [error de página Luis]", e.message));
  await entrar(luis, "luis@piloto.test");
  await luis.waitForURL("**/app");
  await luis.goto(`${BASE}/app/fichaje`);
  await luis.getByTestId("metodo-qr_dinamico").check();
  await luis.getByTestId("boton-escanear").click();
  await luis.getByTestId("escaner-qr").waitFor();
  await esperar(1500);
  await foto(luis, "11_movil_escaneando_qr");
  // La foto sistemática sigue activa: tras leer el QR pide la foto.
  await luis.getByTestId("camara-foto").waitFor({ timeout: 25000 });
  await luis.getByTestId("hacer-foto").click();
  await firmar(luis);
  await luis.getByTestId("recibo-ultimo").waitFor();
  await esperar(2000);
  ok(ultimo("luis") === "qr_dinamico|qr_dinamico|3|dentro|entrada", `QR: Luis escanea el código de la tableta con la cámara y ficha, grado 3 (2 + dentro) (${ultimo("luis")})`);
  ok(Number(sql("select usos from fich.qr_emitido order by emitido_en limit 1")) === 1, "QR: el código se agotó al usarse (no es reutilizable)");
  await esperar(2600);
  const token2 = await tab.getByTestId("qr-sede").getAttribute("data-token");
  ok(token2 !== token1 && token2 !== token, "QR: la tableta ya muestra otro código distinto");
  // Reutilizar el mismo código: el servidor lo rechaza.
  const reuso = await luis.evaluate(async ({ api, t }) => {
    const claves = Object.keys(localStorage).filter((k) => k.includes("auth-token"));
    const tok = JSON.parse(localStorage.getItem(claves[0])).access_token;
    return (await fetch(`${api}/rest/v1/rpc/canjear_qr`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "content-type": "application/json", "content-profile": "api", apikey: tok }, body: JSON.stringify({ p_token: t }) })).json();
  }, { api: API, t: token });
  ok(reuso.estado === "rechazado" && ["qr_agotado", "qr_ya_usado_por_ti", "qr_caducado"].includes(reuso.motivo), `QR: volver a canjear el mismo código se rechaza (${reuso.motivo})`);
  await nav2.close();

  // =========================================================================================
  // 5. Quiosco con PIN (tableta, 1024 px): con red, PIN malo, y sin red con cola
  // =========================================================================================
  pagActual = tab;
  await tab.goto(`${BASE}/quiosco`);
  await tab.getByTestId("lista-personas").waitFor();
  await foto(tab, "12_quiosco_personas");
  const teclear = async (pin) => { for (const d of pin) await tab.getByTestId(`tecla-${d}`).click(); };
  const persona = async (n) => tab.locator('[data-testid="persona"]', { hasText: n }).click();
  await persona("Marta Vega");
  await tab.getByTestId("tipo-entrada").click();
  await foto(tab, "13_quiosco_teclado_pin");
  await teclear(pinMarta);
  await tab.getByTestId("camara-foto").waitFor();
  await esperar(600);
  await foto(tab, "14_quiosco_foto");
  await tab.getByTestId("hacer-foto").click();
  await foto(tab, "14b_quiosco_firma");
  await firmar(tab);
  await tab.getByTestId("quiosco-resultado").waitFor();
  await foto(tab, "15_quiosco_resultado");
  ok(/Entrada registrada/.test(await tab.getByTestId("quiosco-resultado").innerText()), "Quiosco: Marta ficha su entrada con su PIN y una foto");
  ok(ultimo("marta") === "pin_kiosco|pin_kiosco|1|-|entrada", `Quiosco: el evento llega al libro con método pin_kiosco y grado 1 (${ultimo("marta")})`);
  ok(Number(sql("select count(*) from fich.foto f join core.trabajador w on w.worker_ref = f.worker_ref where w.id = md5('ops-e2e:t-marta')::uuid and f.motivo = 'tableta'")) === 1, "Quiosco: la foto de la tableta queda ligada al fichaje");

  await esperar(5200);
  await tab.getByTestId("lista-personas").waitFor();
  await persona("Pablo Nieto");
  await tab.getByTestId("tipo-entrada").click();
  await teclear(pinPablo === "9999" ? "1357" : "9999" === pinPablo ? "1357" : (pinPablo === "2468" ? "1357" : "2468"));
  await tab.getByTestId("camara-foto").waitFor();
  await tab.getByTestId("hacer-foto").click();
  await firmar(tab);
  await tab.getByTestId("quiosco-resultado").waitFor();
  await foto(tab, "16_quiosco_pin_incorrecto");
  ok(/PIN incorrecto/.test(await tab.getByTestId("quiosco-resultado").innerText()), "Quiosco: un PIN equivocado se rechaza con un mensaje claro");
  ok(cuenta("pablo") === 0, "Quiosco: el fichaje con PIN malo no entra en el libro");

  // Sin red: Pablo ficha con su PIN; queda en la cola de la tableta y se envía al volver la red.
  await esperar(5200);
  await ctxTab.setOffline(true);
  await tab.getByTestId("quiosco-sin-red").waitFor();
  await persona("Pablo Nieto");
  await tab.getByTestId("tipo-entrada").click();
  await teclear(pinPablo);
  await tab.getByTestId("camara-foto").waitFor();
  await tab.getByTestId("hacer-foto").click();
  await firmar(tab);
  await tab.getByTestId("quiosco-resultado").waitFor();
  await foto(tab, "17_quiosco_sin_red");
  ok(/guardada en la tableta/.test(await tab.getByTestId("quiosco-resultado").innerText()), "Quiosco sin red: el fichaje se guarda en la tableta y avisa");
  ok(cuenta("pablo") === 0, "Quiosco sin red: todavía no está en el libro");
  await ctxTab.setOffline(false);
  for (let i = 0; i < 30 && cuenta("pablo") === 0; i++) await esperar(1000);
  ok(ultimo("pablo") === "pin_kiosco|pin_kiosco|1|-|entrada", `Quiosco sin red: al volver la red la cola lo envía y el servidor comprueba el PIN (${ultimo("pablo")})`);

  // =========================================================================================
  // 6. Supervisión: fichajes con su evidencia
  // =========================================================================================
  pagActual = admin;
  await admin.goto(`${BASE}/consola/fichaje`);
  await admin.getByTestId("pestana-fichajes").click();
  await admin.getByTestId("fichajes-evidencia").waitFor();
  await admin.getByTestId("miniatura-foto").first().waitFor({ timeout: 20000 });
  await esperar(1000);
  await foto(admin, "18_consola_fichajes_evidencia", true);
  const metodos = await admin.locator('[data-testid="fila-fichaje"]').evaluateAll((f) => f.map((x) => x.getAttribute("data-metodo")));
  ok(["sesion_app", "qr_dinamico", "passkey", "pin_kiosco"].every((m) => metodos.includes(m)), `Consola: el supervisor ve cada fichaje con su método (${[...new Set(metodos)].join(", ")})`);
  ok((await admin.getByTestId("miniatura-foto").count()) >= 3, "Consola: las fotos se ven junto al fichaje, con la huella comprobada");
  ok((await admin.locator('[title="La huella coincide"]').count()) >= 3, "Consola: la huella SHA-256 de cada foto coincide con la guardada en la base");
  await admin.getByTestId("miniatura-firma").first().waitFor({ timeout: 20000 });
  ok((await admin.getByTestId("miniatura-firma").count()) >= 3 && (await admin.locator('[title="La huella de la firma coincide"]').count()) >= 3, "Consola: las firmas se ven junto al fichaje, con la huella comprobada");

  // =========================================================================================
  // 6b. Purga de fotos vencidas según la retención de la empresa
  // =========================================================================================
  const antes2 = Number(sql("select count(*) from fich.foto where event_id not in (select event_id from fich.foto_borrada)"));
  sql("alter table fich.foto disable trigger solo_insercion_fila; update fich.foto set creada_en = now() - interval '45 days' where motivo = 'tableta'; alter table fich.foto enable trigger solo_insercion_fila");
  const marcadas = Number(sql("select fich.purgar_fotos_vencidas()"));
  const resp = await fetch(`${API}/functions/v1/fichaje-foto?accion=purgar`, { method: "POST", headers: { "x-purga-secreto": "secreto-purga-de-prueba" } });
  const pj = await resp.json();
  ok(marcadas === 2 && pj.borradas === 2 && Number(sql("select count(*) from fich.foto_purga where borrada_en is not null")) === 2, `Purga: las fotos de la tableta, pasadas de la retención de 30 días, se marcan y la función las borra de Storage (${marcadas} marcadas, ${pj.borradas} borradas de ${antes2})`);
  ok((await fetch(`${API}/functions/v1/fichaje-foto?accion=purgar`, { method: "POST", headers: { "x-purga-secreto": "mala" } })).status === 401, "Purga: sin el secreto de la tarea programada se rechaza");
  await admin.goto(`${BASE}/consola/fichaje`);
  await admin.getByTestId("pestana-fichajes").click();
  await admin.getByTestId("fichajes-evidencia").waitFor();
  await esperar(2500);
  await foto(admin, "19_consola_tras_purga", true);
  ok(await admin.locator('[data-metodo="pin_kiosco"] [data-testid="miniatura-foto"]').count() === 0, "Purga: la consola ya no muestra las fotos purgadas, y las demás siguen");

  // =========================================================================================
  // 7. Otra empresa no ve nada
  // =========================================================================================
  const ctxB = await nav.newContext({ viewport: { width: 1440, height: 900 }, locale: "es-ES" });
  const b = await ctxB.newPage();
  await entrar(b, "supervisor@otra.test");
  await b.waitForURL("**/consola/**");
  await b.goto(`${BASE}/consola/fichaje`);
  await b.getByTestId("fichajes-evidencia").waitFor();
  await esperar(1200);
  ok((await b.locator('[data-testid="fila-fichaje"]').count()) === 0, "Aislamiento: el supervisor de la otra empresa no ve ningún fichaje de la primera");
} catch (e) {
  fallo = e;
  console.log("ERROR DEL RECORRIDO:", e.message.split("\n")[0]);
  if (pagActual) await foto(pagActual, "99_error").catch(() => {});
} finally {
  await nav.close();
}
{
  const rt = await (await fetch(`${API}/e2e/runtime-funciones`)).json();
  console.log(`Funciones de borde ejecutadas con: ${rt.runtime}` + (rt.runtime === "deno" ? ` (llamadas: passkey ${rt.llamadas["fichaje-passkey"]}, foto ${rt.llamadas["fichaje-foto"]})` : " (lógica compartida bajo Node; define E2E_DENO para usar el binario de Deno)"));
  if (rt.runtime === "deno") ok(rt.llamadas["fichaje-passkey"] > 0 && rt.llamadas["fichaje-foto"] > 0, "Deno: las dos funciones de borde atendieron llamadas reales del recorrido");
}
const malos = resultados.filter((x) => !x).length;
console.log(`\n${resultados.length - malos} de ${resultados.length} comprobaciones pasan${fallo ? " (el recorrido se interrumpió)" : ""}.`);
process.exit(malos || fallo ? 1 : 0);
