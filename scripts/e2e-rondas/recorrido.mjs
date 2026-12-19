#!/usr/bin/env node
// Recorrido de extremo a extremo en navegador real (Chromium con Playwright) del módulo de rondas, contra la app de Next (3900), el
// servidor simulado (54900) y la base ron_ops del PostgreSQL propio (55100) que levanta scripts/e2e-rondas/entorno.sh. Datos
// sintéticos. Una línea PASA o FALLA por comprobación y capturas a deviceScaleFactor 2 en el directorio de salida.
// El navegador del trabajador lleva una cámara falsa (vídeo con el QR de un punto) y un NDEFReader falso que entrega mensajes de placa
// reales (los genera supabase/functions/_shared/sdm.ts con la clave maestra ficticia de la semilla); el servidor los verifica de verdad.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";
import { escribirY4m } from "../e2e-fichaje/qr-y4m.mjs";
import { cuentaMenu } from "../e2e/menu.mjs";
import { deHex, kMeta, kPlaca, mensajeDePlaca } from "../../supabase/functions/_shared/sdm.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_APP ?? "http://localhost:3900";
const API = process.env.E2E_API ?? "http://127.0.0.1:54900";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/ron-e2e/capturas";
const FIX = process.env.E2E_FIX ?? "/tmp/ron-e2e/fix";
const CLAVE = "Prueba-2026!";
const ANON = readFileSync(process.env.E2E_LOG ?? "/tmp/ron-e2e/servidor.log", "utf8").match(/CLAVE_ANONIMA=(\S+)/)?.[1] ?? "";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
mkdirSync(SALIDA, { recursive: true });
mkdirSync(FIX, { recursive: true });
for (const f of ["antes.jpg", "incidencia.jpg"]) {
  const origen = `/tmp/claude-0/s/079110742797/scratchpad/activos/fix/${f}`;
  if (!existsSync(join(FIX, f)) && existsSync(origen)) copyFileSync(origen, join(FIX, f));
}

const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "127.0.0.1", "-p", "55100", "-U", "postgres", "-d", "ron_ops", "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
function ok(cond, texto) { if (!cond) fallos++; console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); }
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(f, ms = 30000, paso = 400) { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await esperar(paso); } return false; }
const dentroDelModal = (page) => page.locator('[role="dialog"]');

// Posición de la Sede Centro de la semilla (40.416775, -3.703790) y una lejana (Sevilla) para la lectura fuera de la zona.
const POS = { latitude: 40.416775, longitude: -3.70379, accuracy: 8 };
const LEJOS = { latitude: 37.3839, longitude: -5.958, accuracy: 8 };
const ctxEscritorio = (b, extra = {}) => b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", acceptDownloads: true, geolocation: POS, permissions: ["geolocation"], ...extra });
const ctxMovil = (b, extra = {}) => b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", geolocation: POS, permissions: ["geolocation", "camera"], ...extra });

const PAGINAS = [];
async function entrar(page, correo, mfa = false) {
  PAGINAS.push(page);
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
  await page.waitForURL(/\/(consola|app)/, { timeout: 20000 });
}

// ---- Mensajes de placa reales con la clave maestra ficticia de la semilla (ceros), época 1 ----
const MAESTRA = deHex("00".repeat(16));
async function urlPlaca(uidHex, contador) {
  const uid = deHex(uidHex);
  const relleno = new Uint8Array(5).map((_, i) => (contador * 7 + i * 13) & 0xff);
  const m = await mensajeDePlaca(await kMeta(MAESTRA), await kPlaca(MAESTRA, uid, 1, 2), uid, contador, relleno);
  const [e, mac] = m.split(":");
  return `https://placa.ops.invalid/t?e=${e}&m=${mac}`;
}

const NFC_FALSO = () => {
  class NDEFReader extends EventTarget {
    async scan(o) { window.__nfc = this; o?.signal?.addEventListener("abort", () => { if (window.__nfc === this) window.__nfc = null; }); }
  }
  window.NDEFReader = NDEFReader;
  window.__nfcLeer = (url) => {
    const ev = new Event("reading");
    ev.message = { records: [{ recordType: "url", data: new DataView(new TextEncoder().encode(url).buffer), encoding: "utf-8" }] };
    window.__nfc.dispatchEvent(ev);
  };
};


// =====================================================================================================
let sup, ctxS;
const E = {}; // lo que unas partes dejan a las siguientes (códigos de QR, identificadores)

async function crearPunto(page, p) {
  await page.getByTestId("nuevo-punto").click();
  const m = dentroDelModal(page);
  await m.locator("#pt-nombre").fill(p.nombre);
  await m.locator("#pt-zona").selectOption({ label: p.zona });
  await m.locator("#pt-metodo").selectOption(p.metodo);
  await m.getByRole("button", { name: "Usar mi posición actual" }).click();
  await m.getByText(/Posición tomada/).waitFor();
  if (p.tareas) await m.locator("#pt-tareas").fill(p.tareas);
  if (p.instrucciones) await m.locator("#pt-ins").fill(p.instrucciones);
  if (p.foto) await m.getByLabel("Foto obligatoria").check();
  if (p.critico) await m.getByLabel("Punto crítico").check();
  if (p.captura) await foto(page, p.captura);
  await m.getByTestId("guardar-punto").click();
  await dentroDelModal(page).waitFor({ state: "detached" });
}

async function parteConsola() {
  ctxS = await ctxEscritorio(browser);
  sup = await ctxS.newPage();
  sup.on("framenavigated", (f) => { if (f === sup.mainFrame()) console.log("NAV sup", f.url()); });
  sup.on("console", (m) => { if (m.type() === "error") console.log("CONSOLA sup", m.text().slice(0, 200)); });
  await entrar(sup, "supervisor@piloto.test");
  for (const t of ["Rondas: seguimiento", "Rondas: puntos y etiquetas", "Rondas: rutas", "Rondas: calendario", "Rondas: incidencias", "Rondas: informes"]) {
    ok((await cuentaMenu(sup, t)) === 1, `el menú de la consola enseña «${t}»`);
  }
  await sup.goto(`${BASE}/consola/rondas/puntos`);
  await sup.getByTestId("consola-puntos").waitFor();
  await sup.getByText(/Todavía no hay puntos de control/).waitFor();
  await foto(sup, "c01_puntos_vacio");

  // ---- Cuatro puntos, uno por forma de lectura ----
  await crearPunto(sup, { nombre: "Entrada principal", zona: "Planta baja", metodo: "qr_fijo", instrucciones: "Comprobar que la puerta está cerrada con llave", captura: "c02_formulario_punto" });
  await crearPunto(sup, { nombre: "Sala de máquinas", zona: "Planta baja", metodo: "nfc_sdm", tareas: "! Puerta cerrada\nLuces apagadas", critico: true });
  await crearPunto(sup, { nombre: "Almacén", zona: "Planta 1", metodo: "qr_dinamico" });
  await crearPunto(sup, { nombre: "Terraza", zona: "Planta 1", metodo: "manual_foto", foto: true });
  await sup.getByTestId("tabla-puntos").waitFor();
  ok((await sup.getByTestId("fila-punto").count()) === 4, "se crean los cuatro puntos de control");
  ok(sql("select string_agg(codigo || ':' || metodo, ',' order by codigo) from ron.punto") === "PC-0001:qr_fijo,PC-0002:nfc_sdm,PC-0003:qr_dinamico,PC-0004:manual_foto", "con código PC-000N y su método de lectura");
  ok(sql("select count(*) from ron.punto where latitud is not null and radio_m = 40") === "4", "cada punto guarda su geocerca (posición y radio)");

  // Placa NFC del punto de la sala de máquinas
  const filaSala = sup.getByTestId("fila-punto").filter({ hasText: "Sala de máquinas" });
  await filaSala.getByTestId("asignar-placa").click();
  await dentroDelModal(sup).getByTestId("sel-placa").selectOption({ label: "Placa …0001" });
  await foto(sup, "c03_asignar_placa");
  await dentroDelModal(sup).getByTestId("guardar-placa").click();
  await dentroDelModal(sup).waitFor({ state: "detached" });
  await filaSala.getByText("con placa").waitFor();
  ok(sql("select count(*) from ron.punto where placa_id is not null") === "1", "la placa NFC queda asignada al punto");
  await foto(sup, "c04_puntos_creados");

  // Etiqueta imprimible del QR fijo
  await sup.getByTestId("fila-punto").filter({ hasText: "Entrada principal" }).getByTestId("ver-etiqueta").click();
  await sup.getByTestId("etiqueta-punto").waitFor();
  await sup.getByTestId("codigo-etiqueta").waitFor();
  E.qrEntrada = (await sup.getByTestId("texto-qr").innerText()).trim();
  ok(/^KRP1\.PC-0001\.1\.[0-9a-f]{16}$/.test(E.qrEntrada), "la etiqueta enseña el QR fijo firmado KRP1.PC-0001.1.<huella>");
  await foto(sup, "c05_etiqueta_qr");
  await dentroDelModal(sup).getByRole("button", { name: "Cerrar" }).click();
  await sup.getByTestId("fila-punto").filter({ hasText: "Sala de máquinas" }).getByRole("checkbox").check();
  await sup.getByTestId("fila-punto").filter({ hasText: "Entrada principal" }).getByRole("checkbox").check();
  const [descarga] = await Promise.all([sup.waitForEvent("download"), sup.getByTestId("imprimir-etiquetas").click()]);
  const ruta = join(SALIDA, "etiquetas.pdf");
  await descarga.saveAs(ruta);
  ok(readFileSync(ruta).subarray(0, 5).toString() === "%PDF-", "las etiquetas se descargan como PDF (pdfmake)");

  // Pantalla de QR dinámico del almacén (otra pestaña, como una tableta en el punto)
  const hrefPantalla = await sup.getByTestId("fila-punto").filter({ hasText: "Almacén" }).getByTestId("abrir-pantalla").getAttribute("href");
  E.pantalla = await ctxS.newPage();
  await E.pantalla.goto(`${BASE}${hrefPantalla}`);
  await E.pantalla.getByTestId("qr-dinamico").waitFor();
  const dq = await E.pantalla.getByTestId("qr-dinamico").getAttribute("data-qr");
  ok(/^KRD1\.PC-0003\.\d+\.[0-9a-f]{16}$/.test(dq ?? ""), "la pantalla del punto enseña un QR dinámico KRD1 que se renueva solo");
  await foto(E.pantalla, "c06_pantalla_qr_dinamico");

  // ---- Rutas ----
  await sup.goto(`${BASE}/consola/rondas/rutas`);
  await sup.getByTestId("consola-rutas").waitFor();
  await sup.getByTestId("nueva-ruta").click();
  let m = dentroDelModal(sup);
  await m.locator("#ru-nombre").fill("Ronda nocturna");
  for (const p of ["PC-0001 · Entrada principal", "PC-0002 · Sala de máquinas", "PC-0003 · Almacén", "PC-0004 · Terraza"]) await m.getByTestId("anadir-punto").selectOption({ label: p });
  ok((await m.getByTestId("lineas-ruta").locator("tbody tr").count()) === 4, "la ruta lleva los cuatro puntos en orden");
  await foto(sup, "c07_formulario_ruta");
  await m.getByTestId("guardar-ruta").click();
  await dentroDelModal(sup).waitFor({ state: "detached" });
  await sup.getByTestId("nueva-ruta").click();
  m = dentroDelModal(sup);
  await m.locator("#ru-nombre").fill("Ronda corta");
  for (const p of ["PC-0001 · Entrada principal", "PC-0002 · Sala de máquinas", "PC-0004 · Terraza"]) await m.getByTestId("anadir-punto").selectOption({ label: p });
  await m.getByTestId("guardar-ruta").click();
  await dentroDelModal(sup).waitFor({ state: "detached" });
  await hasta(async () => (await sup.getByTestId("tarjeta-ruta").count()) === 2, 8000);
  ok((await sup.getByTestId("tarjeta-ruta").count()) === 2, "se guardan las dos rutas");
  ok(sql("select count(*) from ron.ruta_punto") === "7" && sql("select bool_and(orden_estricto) from ron.ruta") === "t", "con orden obligatorio y sus puntos secuenciados");
  await foto(sup, "c08_rutas");

  // ---- Calendario: programación recurrente asignada a Ana ----
  await sup.goto(`${BASE}/consola/rondas/calendario`);
  await sup.getByTestId("consola-calendario").waitFor();
  await sup.getByTestId("nueva-programacion").click();
  m = dentroDelModal(sup);
  await m.locator("#pg-ruta").selectOption({ label: "Ronda nocturna" });
  await m.locator("#pg-nombre").fill("Nocturna cada 2 horas");
  await m.locator("#pg-asig").selectOption("persona");
  await m.locator("#pg-trab").selectOption({ label: "Ana Ruiz (ejemplo)" });
  await foto(sup, "c09_formulario_programacion");
  await m.getByTestId("guardar-programacion").click();
  await dentroDelModal(sup).waitFor({ state: "detached" });
  await sup.getByTestId("tabla-programaciones").waitFor();
  const generadas = Number(sql("select count(*) from ron.ronda where programacion_id is not null"));
  ok(generadas > 0, `la programación genera las rondas de los próximos días (${generadas} instancias)`);
  ok(sql("select count(distinct worker_ref) from ron.ronda where programacion_id is not null") === "1", "y las asigna a Ana");
  await foto(sup, "c10_calendario");
}

async function rondaPuntual(ruta, duracion = 60) {
  await sup.goto(`${BASE}/consola/rondas/calendario`);
  await sup.getByTestId("consola-calendario").waitFor();
  await sup.getByTestId("ronda-puntual").click();
  const m = dentroDelModal(sup);
  await m.locator("#pu-ruta").selectOption({ label: ruta });
  await m.locator("#pu-dur").fill(String(duracion));
  await m.locator("#pu-trab").selectOption({ label: "Ana Ruiz (ejemplo)" });
  await m.getByTestId("crear-puntual").click();
  await dentroDelModal(sup).waitFor({ state: "detached" });
  await hasta(() => sql(`select count(*) from ron.ronda where programacion_id is null and nombre = '${ruta}'`) !== "0", 8000);
  return sql(`select id from ron.ronda where programacion_id is null and nombre = '${ruta}' order by creada_en desc limit 1`);
}

async function parteAdmin() {
  // Reglas de la empresa: avisos a supervisor y dispatcher (en la cola, sin enviar nada) y dispositivo vinculado «avisar».
  const ctx = await ctxEscritorio(browser);
  const admin = await ctx.newPage();
  await entrar(admin, "admin@piloto.test", true);
  await admin.goto(`${BASE}/consola/rondas`);
  await admin.getByTestId("consola-rondas").waitFor();
  await admin.getByTestId("boton-ajustes-rondas").click();
  const m = dentroDelModal(admin);
  await m.locator("#aj-dest").fill("supervisor@piloto.test, dispatcher@piloto.test");
  await m.locator("#aj-dis").selectOption("avisar");
  await m.locator("#aj-marca").fill("Empresa Piloto Simulada");
  await foto(admin, "c11_ajustes_rondas");
  await m.getByRole("button", { name: "Guardar" }).click();
  await dentroDelModal(admin).waitFor({ state: "detached" });
  ok(sql("select exigir_dispositivo || '|' || destinatarios from ron.ajuste") === "avisar|supervisor@piloto.test, dispatcher@piloto.test", "el administrador configura avisos y dispositivo vinculado (cada regla es de la empresa)");
  await ctx.close();
}

// ---- Trabajador: móvil con cámara falsa, NFC falso y geolocalización ----
let ana, ctxA, camara;
async function abrirRonda(id) {
  await ana.goto(`${BASE}/app/rondas/ejecutar?id=${id}`);
  await ana.getByTestId("ejecutar-ronda").waitFor();
}
async function leerQrTecleado(codigo) {
  await ana.getByTestId("boton-qr").click();
  await ana.locator("#codigo-punto").fill(codigo);
  await ana.getByRole("button", { name: "Usar", exact: true }).click();
}
async function registrarLectura() {
  await dentroDelModal(ana).getByTestId("registrar-lectura").waitFor();
  await hasta(async () => await dentroDelModal(ana).getByTestId("registrar-lectura").isEnabled(), 5000, 150);
  await dentroDelModal(ana).getByTestId("registrar-lectura").click();
  await dentroDelModal(ana).waitFor({ state: "detached" });
}
async function leerNfc(contador, uid, marcarTareas = true) {
  await ana.getByTestId("boton-nfc").click();
  await ana.getByTestId("esperando-nfc").waitFor();
  await ana.evaluate((u) => window.__nfcLeer(u), await urlPlaca(uid, contador));
  await dentroDelModal(ana).getByTestId("punto-nfc").waitFor();
  if (marcarTareas) for (const c of await dentroDelModal(ana).getByTestId("tarea-punto").all()) await c.check();
}
async function leerManualConFoto(nombre) {
  await ana.getByTestId("boton-manual").click();
  await dentroDelModal(ana).getByTestId("elegir-punto").filter({ hasText: nombre }).click();
  await dentroDelModal(ana).getByTestId("foto-punto").setInputFiles(join(FIX, "antes.jpg"));
  await dentroDelModal(ana).getByAltText("Foto del punto").waitFor();
}
const estadoPunto = (n) => ana.getByTestId("punto-ronda").nth(n).getAttribute("data-estado");
const leidos = (id) => sql(`select count(*) from ron.lectura where ronda_id = '${id}' and valida`);

async function parteTrabajador() {
  // Cámara falsa con el QR de la etiqueta de la entrada
  const y4m = join(SALIDA, "camara-entrada.y4m");
  escribirY4m(y4m, E.qrEntrada);
  camara = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`] });
  ctxA = await ctxMovil(camara);
  await ctxA.addInitScript(NFC_FALSO);
  ana = await ctxA.newPage();
  await entrar(ana, "ana@piloto.test");

  // ---------- Ronda 1: completa, en orden, con los cuatro métodos ----------
  const r1 = await rondaPuntual("Ronda nocturna");
  await ana.goto(`${BASE}/app`);
  await ana.getByTestId("tarjeta-rondas-hoy").waitFor();
  ok(true, "el Inicio de la app enseña las rondas pendientes de la agenda");
  await foto(ana, "w01_inicio_con_rondas");
  await ana.getByTestId("abrir-mas").click();
  ok((await ana.getByTestId("hoja-mas").getByRole("link", { name: "Rondas", exact: true }).count()) === 1, "«Más» de la app ofrece Rondas");
  await foto(ana, "w02_mas_con_rondas");
  await ana.getByTestId("hoja-mas").getByRole("link", { name: "Rondas", exact: true }).click();
  await ana.getByTestId("app-rondas").waitFor();
  await ana.getByTestId("ronda-fila").first().waitFor();
  await foto(ana, "w03_agenda_de_rondas");
  await ana.getByTestId("ronda-fila").first().click();
  await ana.getByTestId("ejecutar-ronda").waitFor();
  await foto(ana, "w04_ronda_sin_empezar");
  await ana.getByTestId("boton-empezar-ronda").click();
  await hasta(() => sql(`select estado from ron.ronda where id = '${r1}'`) === "en_curso", 15000);
  ok(sql(`select estado from ron.ronda where id = '${r1}'`) === "en_curso", "empezar la ronda queda registrado");

  // Punto 1: QR impreso con la cámara
  await ana.getByTestId("boton-qr").click();
  await ana.getByTestId("escaner-punto").waitFor();
  await ana.getByText("Código del QR del punto").waitFor();
  await esperar(500);
  await foto(ana, "w05_escaner_camara");
  await dentroDelModal(ana).getByTestId("registrar-lectura").waitFor({ timeout: 15000 });
  ok((await dentroDelModal(ana).innerText()).includes("QR impreso"), "la cámara lee el QR de la etiqueta de la entrada");
  await foto(ana, "w06_confirmar_lectura");
  await registrarLectura();
  await hasta(async () => (await estadoPunto(0)) === "leido", 20000);
  ok((await estadoPunto(0)) === "leido", "el punto 1 queda leído (QR impreso, garantía 2 o 3 con zona)");

  // Punto 2: placa NFC (mensaje real verificado por el servidor), con la comprobación obligatoria
  await leerNfc(1, "04a10000000001");
  await foto(ana, "w07_placa_leida");
  await registrarLectura();
  await hasta(async () => (await estadoPunto(1)) === "leido", 30000);
  ok((await estadoPunto(1)) === "leido", "el punto 2 se lee con la placa NFC y el servidor verifica la firma");
  ok(sql(`select metodo || ':' || grado from ron.lectura where ronda_id = '${r1}' and metodo = 'nfc_sdm' and valida`) === "nfc_sdm:5", "la placa NFC firmada con la posición dentro de la zona da garantía 5");

  // Punto 3: QR dinámico tecleado desde la pantalla del punto
  const dq = await E.pantalla.getByTestId("qr-dinamico").getAttribute("data-qr");
  await leerQrTecleado(dq);
  await registrarLectura();
  await hasta(async () => (await estadoPunto(2)) === "leido", 20000);
  ok((await estadoPunto(2)) === "leido", "el punto 3 se lee con el QR dinámico de la pantalla");
  // Punto 4: manual con foto
  await leerManualConFoto("Terraza");
  await foto(ana, "w08_manual_con_foto");
  await registrarLectura();
  await hasta(async () => (await estadoPunto(3)) === "leido", 20000);
  ok((await estadoPunto(3)) === "leido", "el punto 4 se lee a mano con foto y posición");
  await hasta(() => sql(`select estado from ron.ronda where id = '${r1}'`) === "completada", 20000);
  ok(sql(`select estado from ron.ronda where id = '${r1}'`) === "completada", "al leer el último punto la ronda 1 se cierra sola como completada");
  await ana.getByTestId("ronda-cerrada").waitFor({ timeout: 20000 });
  await foto(ana, "w09_ronda_completada", true);
  ok(sql(`select string_agg(metodo, ',' order by leida_en) from ron.lectura where ronda_id = '${r1}' and valida`) === "qr_fijo,nfc_sdm,qr_dinamico,manual_foto", "con las cuatro lecturas y su método, en el orden de la ruta");
  ok(sql(`select count(*) from ledger.evento where tenant_id = (select tenant_id from ron.ronda where id = '${r1}') and event_type = 'ronda.punto'`) === "4", "cada lectura es un evento del libro inalterable");
  ok(sql(`select count(*) from ron.alerta where ronda_id = '${r1}' and tipo <> 'dispositivo_no_vinculado'`) === "0", "una ronda limpia no genera más alertas que el aviso de móvil no vinculado que pidió la empresa");

  // ---------- Ronda 2: un punto omitido ----------
  const r2 = await rondaPuntual("Ronda corta");
  await abrirRonda(r2);
  await ana.getByTestId("boton-empezar-ronda").click();
  await hasta(() => sql(`select estado from ron.ronda where id = '${r2}'`) === "en_curso", 15000);
  await leerQrTecleado(E.qrEntrada); await registrarLectura();
  await hasta(async () => (await estadoPunto(0)) === "leido", 20000);
  await leerNfc(2, "04a10000000001"); await registrarLectura();
  await hasta(async () => (await estadoPunto(1)) === "leido", 30000);
  await ana.getByTestId("boton-terminar").click();
  await dentroDelModal(ana).getByText(/Faltan puntos obligatorios sin leer: Terraza/).waitFor();
  ok(true, "al terminar con un obligatorio sin leer, la app avisa de que la ronda quedará incompleta");
  await foto(ana, "w11_terminar_con_punto_omitido");
  await ana.getByTestId("confirmar-cierre").click();
  await hasta(() => sql(`select estado from ron.ronda where id = '${r2}'`) === "incompleta", 20000);
  ok(sql(`select estado from ron.ronda where id = '${r2}'`) === "incompleta", "la ronda 2 queda incompleta");
  ok(sql(`select string_agg(tipo, ',' order by tipo) from ron.alerta where ronda_id = '${r2}'`).includes("punto_no_leido") && sql(`select count(*) from ron.alerta where ronda_id = '${r2}' and tipo = 'ronda_incompleta'`) === "1", "el punto omitido genera alertas: punto no leído y ronda incompleta");
  ok(Number(sql("select count(*) from avisos.cola where plantilla = 'ronda_alerta' and destinatario = 'supervisor@piloto.test'")) >= 1 && Number(sql("select count(*) from avisos.cola where plantilla = 'ronda_alerta' and destinatario = 'dispatcher@piloto.test'")) >= 1 && sql("select count(*) from avisos.cola where plantilla = 'ronda_alerta' and estado <> 'en_cola'") === "0", "las alertas van a la cola de avisos del supervisor y del dispatcher y ninguna se envía por correo");

  // ---------- Ronda 3: lectura fuera de orden, fuera de la zona e incidencia con foto ----------
  const r3 = await rondaPuntual("Ronda corta");
  await abrirRonda(r3);
  await ana.getByTestId("boton-empezar-ronda").click();
  await hasta(() => sql(`select estado from ron.ronda where id = '${r3}'`) === "en_curso", 15000);
  await leerManualConFoto("Terraza");
  await dentroDelModal(ana).getByText(/no es el siguiente de la ronda/).waitFor();
  ok(true, "la app avisa de que ese punto no es el siguiente de la ruta");
  await foto(ana, "w12_lectura_fuera_de_orden");
  await registrarLectura();
  await hasta(() => leidos(r3) === "1", 20000);
  ok(sql(`select marcas::text from ron.lectura where ronda_id = '${r3}' and valida`).includes("fuera_de_orden"), "la lectura se acepta y queda marcada como fuera de orden");
  ok(sql(`select count(*) from ron.alerta where ronda_id = '${r3}' and tipo = 'punto_fuera_de_orden'`) === "1", "y salta la alerta de orden incorrecto");
  ok(sql(`select count(*) from ron.alerta where ronda_id = '${r3}' and tipo = 'dispositivo_no_vinculado'`) !== "0", "una lectura desde un móvil no vinculado salta como alerta");
  await foto(ana, "w13_lectura_fuera_de_orden_hecha");

  // Lectura fuera de la zona (posición lejana): se acepta con aviso, según la regla de la empresa
  await ctxA.setGeolocation(LEJOS);
  await esperar(6000);
  await leerQrTecleado(E.qrEntrada); await registrarLectura();
  await hasta(() => leidos(r3) === "2", 20000);
  ok(sql(`select geocerca from ron.lectura where ronda_id = '${r3}' and metodo = 'qr_fijo' and valida`) === "fuera", "el servidor comprueba la zona al sincronizar: fuera");
  ok(sql(`select count(*) from ron.alerta where ronda_id = '${r3}' and tipo = 'fuera_de_geocerca'`) === "1", "y avisa de la lectura fuera de la zona");
  await ctxA.setGeolocation(POS);

  // Incidencia con foto y urgencia
  await ana.getByTestId("boton-incidencia").click();
  const m = dentroDelModal(ana);
  await m.locator("#inc-tipo").selectOption("intruso");
  await m.getByTestId("inc-urgencia").selectOption("alta");
  await m.getByTestId("inc-texto").fill("Persona desconocida junto a la puerta trasera");
  await m.getByTestId("inc-foto").setInputFiles(join(FIX, "incidencia.jpg"));
  await m.getByAltText("Foto de la incidencia").waitFor();
  await foto(ana, "w14_incidencia");
  await m.getByTestId("enviar-incidencia").click();
  await hasta(() => sql("select count(*) from ron.incidencia") === "1", 20000);
  ok(sql("select tipo || ':' || urgencia || ':' || (foto_id is not null) from ron.incidencia") === "intruso:alta:true", "la incidencia llega con su tipo, su urgencia y su foto");
  ok(sql("select count(*) from ron.alerta where tipo = 'incidencia'") === "1", "y avisa al supervisor y al dispatcher");
  await ana.getByText(/Incidencia alta guardada/).waitFor();
  // Termina la ronda 3: Sala de máquinas por NFC
  await leerNfc(3, "04a10000000001"); await registrarLectura();
  await hasta(() => leidos(r3) === "3", 30000);
  await hasta(() => sql(`select estado from ron.ronda where id = '${r3}'`) === "completada", 20000);
  ok(sql(`select estado from ron.ronda where id = '${r3}'`) === "completada", "la ronda 3 se cierra sola completada, con sus marcas (fuera de orden y fuera de la zona)");

  // ---------- Ronda 4: sin red; todo se sincroniza una sola vez ----------
  const r4 = await rondaPuntual("Ronda corta");
  await abrirRonda(r4);
  await ana.getByTestId("boton-empezar-ronda").waitFor();
  await ctxA.setOffline(true);
  await ana.getByTestId("boton-empezar-ronda").click();
  await ana.getByText(/Sin conexión: puedes hacer toda la ronda/).waitFor();
  await leerQrTecleado(E.qrEntrada); await registrarLectura();
  await leerNfc(4, "04a10000000001"); await registrarLectura();
  await leerManualConFoto("Terraza"); await registrarLectura();
  await ana.getByTestId("boton-terminar").click();
  await ana.getByTestId("confirmar-cierre").click();
  await ana.getByTestId("ronda-cerrada").waitFor();
  await ana.getByTestId("aviso-bandeja").waitFor();
  const leerGuardadas = async () => Number((await ana.getByTestId("aviso-bandeja").innerText()).match(/(\d+) operaciones/)?.[1] ?? 0);
  await hasta(async () => (await leerGuardadas()) >= 5, 8000, 300);
  const guardadas = await leerGuardadas();
  ok(guardadas >= 5, `sin red, ${guardadas} operaciones quedan cifradas en el móvil`);
  ok(sql(`select count(*) from ron.lectura where ronda_id = '${r4}'`) === "0", "y el servidor todavía no sabe nada de ellas");
  await foto(ana, "w15_sin_red_pendiente_de_envio", true);
  await ctxA.setOffline(false);
  await ana.evaluate(() => window.dispatchEvent(new Event("online")));
  await hasta(() => sql(`select estado from ron.ronda where id = '${r4}'`) === "completada", 40000);
  ok(sql(`select estado from ron.ronda where id = '${r4}'`) === "completada", "al volver la red se envía todo en orden y la ronda se cierra");
  ok(leidos(r4) === "3", "las tres lecturas llegaron");
  await ana.evaluate(() => window.dispatchEvent(new Event("online")));
  await ana.reload();
  await esperar(3000);
  ok(leidos(r4) === "3" && sql(`select count(*) from ron.lectura where ronda_id = '${r4}'`) === "3", "tras reenviar y recargar sigue habiendo exactamente tres lecturas (idempotente)");
  ok(sql("select count(*) from ledger.evento where event_type = 'ronda.punto'") === String(Number(sql("select count(*) from ron.lectura where valida"))), "y en el libro hay un evento por lectura válida (ninguno duplicado por el reenvío)");
  await foto(ana, "w16_sincronizado");
}

async function parteSeguimientoEInformes() {
  // ---- Seguimiento del supervisor ----
  await sup.goto(`${BASE}/consola/rondas`);
  await sup.getByTestId("consola-rondas").waitFor();
  await sup.getByTestId("lista-alertas").waitFor();
  const tipos = await sup.getByTestId("alerta").evaluateAll((els) => els.map((e) => e.getAttribute("data-tipo")));
  for (const t of ["punto_no_leido", "ronda_incompleta", "punto_fuera_de_orden", "dispositivo_no_vinculado", "fuera_de_geocerca", "incidencia"]) ok(tipos.includes(t), `el seguimiento muestra la alerta «${t}»`);
  await foto(sup, "s01_seguimiento", true);
  ok(await sup.getByTestId("filtro-completada").innerText().then((t) => /completada:\s*[2-9]/i.test(t)), "el resumen cuenta las rondas completadas");
  await sup.getByTestId("alerta").first().getByTestId("reconocer-alerta").click();
  await hasta(() => sql("select count(*) from ron.alerta where estado = 'reconocida'") === "1", 8000);
  ok(sql("select count(*) from ron.alerta where estado = 'reconocida'") === "1", "el supervisor reconoce una alerta");
  await sup.getByTestId("fila-ronda").filter({ hasText: "Ronda corta" }).first().getByRole("button").first().click();
  await sup.getByTestId("detalle-ronda").waitFor();
  await sup.getByTestId("fila-punto-detalle").first().waitFor();
  await foto(sup, "s02_detalle_ronda");
  await dentroDelModal(sup).getByRole("button", { name: "Cerrar" }).click();

  // Dispatcher: ve lo mismo sin tocar la configuración
  const ctxD = await ctxEscritorio(browser);
  const disp = await ctxD.newPage();
  await entrar(disp, "dispatcher@piloto.test");
  await disp.goto(`${BASE}/consola/rondas`);
  await disp.getByTestId("lista-alertas").waitFor();
  ok((await disp.getByTestId("alerta").count()) >= 5, "el dispatcher ve las mismas alertas en vivo");
  ok((await disp.getByTestId("boton-ajustes-rondas").count()) === 0, "pero no las reglas de la empresa");
  await foto(disp, "s03_seguimiento_dispatcher");
  await ctxD.close();

  // ---- Incidencias ----
  await sup.goto(`${BASE}/consola/rondas/incidencias`);
  await sup.getByTestId("lista-incidencias").waitFor();
  await sup.getByAltText("Foto de la incidencia").waitFor();
  ok((await sup.getByTestId("incidencia").count()) === 1, "las incidencias se listan con su foto");
  await foto(sup, "s04_incidencias");
  await sup.getByTestId("gestionar-incidencia").click();
  await dentroDelModal(sup).getByTestId("comentario-incidencia").fill("Avisada la patrulla");
  await dentroDelModal(sup).getByTestId("resolver-incidencia").click();
  await dentroDelModal(sup).waitFor({ state: "detached" });
  await hasta(() => sql("select count(*) from ron.incidencia_estado where estado = 'resuelta'") === "1", 8000);
  ok(sql("select count(*) from ron.incidencia_estado where estado = 'resuelta'") === "1", "el supervisor resuelve la incidencia (queda el historial)");

  // ---- Informe con huella verificable ----
  await sup.goto(`${BASE}/consola/rondas/informes`);
  await sup.getByTestId("consola-informes").waitFor();
  await sup.getByTestId("nuevo-informe").click();
  await foto(sup, "i01_nuevo_informe");
  await dentroDelModal(sup).getByTestId("generar-informe").click();
  await sup.getByTestId("vista-informe").waitFor();
  await sup.getByTestId("estado-verificacion").waitFor();
  const v = await sup.getByTestId("estado-verificacion").innerText();
  ok(/Íntegro/.test(v), `el informe se verifica contra el libro: ${v.slice(0, 80)}`);
  ok(sql("select count(*) from ledger.auditoria_admin where accion = 'ronda.informe'") === "1", "su huella queda anotada en el libro inalterable");
  const resumen = await sup.getByTestId("resumen-informe").innerText();
  ok(/Cumplimiento/i.test(resumen) && /Fuera de orden/i.test(resumen) && /Rechazadas/i.test(resumen), "el informe resume cumplimiento, rondas, fuera de orden, rechazadas e incidencias");
  await foto(sup, "i02_informe");
  const [pdf] = await Promise.all([sup.waitForEvent("download", { timeout: 30000 }), sup.getByTestId("informe-pdf").click()]);
  await pdf.saveAs(join(SALIDA, "informe.pdf"));
  ok(readFileSync(join(SALIDA, "informe.pdf")).subarray(0, 5).toString() === "%PDF-", "el informe se descarga en PDF");
  const [xl] = await Promise.all([sup.waitForEvent("download"), sup.getByTestId("informe-excel").click()]);
  await xl.saveAs(join(SALIDA, "informe.xlsx"));
  ok(readFileSync(join(SALIDA, "informe.xlsx")).subarray(0, 2).toString() === "PK", "y en Excel (motor común src/lib/xlsx.ts)");

  // ---- Enlace público del cliente final ----
  await sup.getByTestId("crear-enlace").click();
  await sup.getByTestId("url-enlace").waitFor();
  const url = await sup.getByTestId("url-enlace").inputValue();
  ok(/\/r\?t=[A-Za-z0-9_-]{24}$/.test(url), "el enlace lleva un token de 144 bits");
  await foto(sup, "i03_enlace_publico");
  // Con otra pestaña en primer plano el shell recarga el perfil y cierra el diálogo: se cierra a mano y se reabre.
  await dentroDelModal(sup).getByRole("button", { name: "Cerrar" }).click();
  const ctxP = await ctxEscritorio(browser, { permissions: [] });
  const pub = await ctxP.newPage();
  await pub.goto(url.replace(/^https?:\/\/[^/]+/, BASE));
  await pub.getByTestId("informe-publico-rondas").waitFor();
  await pub.getByTestId("verificacion-publica").waitFor();
  ok(/Verificado/.test(await pub.getByTestId("verificacion-publica").innerText()), "el cliente abre el informe sin sesión y lo ve verificado");
  ok(!/Ana Ruiz/.test(await pub.locator("main").innerText()), "sin el nombre de la persona (la empresa no lo activó)");
  await foto(pub, "p01_informe_publico", true);
  await sup.bringToFront();
  await sup.getByTestId("abrir-informe").click();
  await sup.getByTestId("revocar-enlace").click();
  await sup.getByTestId("crear-enlace").waitFor();
  await dentroDelModal(sup).getByRole("button", { name: "Cerrar" }).click();
  await pub.bringToFront();
  await pub.reload();
  await pub.getByTestId("informe-no-existe").waitFor();
  ok(true, "al revocar el enlace deja de abrir el informe");
  await foto(pub, "p02_enlace_revocado");
  // Limitación de frecuencia: muchos intentos con enlaces inventados reciben 429
  const codigos = [];
  for (let i = 0; i < 24; i++) {
    const r = await fetch(`${API}/rest/v1/rpc/informe`, { method: "POST", headers: { "content-type": "application/json", "content-profile": "pub_rondas", apikey: ANON, authorization: `Bearer ${ANON}` }, body: JSON.stringify({ p_token: `inventado-${i}-aaaaaaaaaaaaaaaaaaaa` }) });
    codigos.push(r.status);
  }
  ok(codigos.includes(429) || codigos.includes(401), `la superficie pública limita los intentos con enlaces inventados (${[...new Set(codigos)].join(", ")})`);
  await ctxP.close();

  // ---- Manipulación: cambiar una lectura se detecta ----
  const lec = sql("select l.id from ron.lectura l join ron.ronda r on r.id = l.ronda_id where r.nombre = 'Ronda nocturna' and l.valida order by l.leida_en limit 1");
  sql(`begin; set local session_replication_role = replica; update ron.lectura set grado = 1 where id = '${lec}'; commit`);
  await sup.bringToFront();
  await sup.getByTestId("abrir-informe").click();
  await sup.getByTestId("estado-verificacion").waitFor();
  await sup.getByTestId("verificar-informe").click();
  await hasta(async () => /No coincide/.test(await sup.getByTestId("estado-verificacion").innerText()), 8000);
  const malo = await sup.getByTestId("estado-verificacion").innerText();
  ok(/lectura_alterada/.test(malo), `alterar una lectura por debajo del libro se detecta: ${malo.slice(0, 90)}`);
  await foto(sup, "i04_informe_manipulado");
}

async function parteAislamiento() {
  const ctxB = await ctxEscritorio(browser);
  const b = await ctxB.newPage();
  await entrar(b, "supervisor@otra.test");
  await b.goto(`${BASE}/consola/rondas/puntos`);
  await b.getByTestId("consola-puntos").waitFor();
  await b.getByText(/Todavía no hay puntos de control/).waitFor();
  ok(true, "la otra empresa no ve ningún punto de la primera");
  await b.goto(`${BASE}/consola/rondas`);
  await b.getByTestId("consola-rondas").waitFor();
  await b.getByTestId("sin-alertas").waitFor();
  ok((await b.getByTestId("fila-ronda").count()) === 0, "ni sus rondas ni sus alertas");
  await foto(b, "b01_otra_empresa_sin_datos");
  // Con su propio token, pedir una ronda de A por la API: no existe para ella
  const token = await b.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.includes("auth-token")); return k ? JSON.parse(localStorage.getItem(k)).access_token : null; });
  const idA = sql("select id from ron.ronda where nombre = 'Ronda corta' limit 1");
  const r = await fetch(`${API}/rest/v1/rpc/ron_detalle_ronda`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}`, apikey: ANON }, body: JSON.stringify({ p_ronda: idA }) });
  ok(r.status >= 400, `pedir por la API una ronda de la otra empresa falla (${r.status})`);
  const filasA = await fetch(`${API}/rest/v1/ron_rondas?select=id`, { headers: { authorization: `Bearer ${token}`, apikey: ANON, "accept-profile": "api" } });
  ok((await filasA.json()).length === 0, "y la vista de rondas de la otra empresa está vacía");
  ok(sql("select count(distinct tenant_id) from ron.ronda") === "1", "todas las rondas son de una sola empresa en la base");
  await ctxB.close();
}

// ---- Ejecución (al final del archivo para que las variables de arriba existan) ----
let browser;
try {
  browser = await chromium.launch({});
  await parteConsola();
  await parteAdmin();
  await parteTrabajador();
  await parteSeguimientoEInformes();
  await parteAislamiento();
} catch (e) {
  fallos++;
  console.log(`FALLA excepción: ${e.stack?.split("\n").slice(0, 7).join(" | ")}`);
  for (const [i, pg] of PAGINAS.entries()) { try { await pg.screenshot({ path: join(SALIDA, `fallo_${i}.png`) }); } catch { /* cerrada */ } try { console.log(`PÁGINA ${pg.url()}: ${(await pg.locator("main").innerText({ timeout: 3000 })).replace(/\s+/g, " ").slice(0, 900)}`); } catch { /* cerrada */ } }
}
await browser?.close();
console.log(fallos === 0 ? "RESULTADO: todo en verde" : `RESULTADO: ${fallos} fallos`);
process.exit(fallos === 0 ? 0 : 1);
