#!/usr/bin/env node
// Recorrido de extremo a extremo en navegador real (Chromium con Playwright) del fichaje con placa y tarjeta NFC, contra la app de Next
// (3920), el servidor simulado (54920) y la base nfc_ops del PostgreSQL propio (55110) que levanta scripts/e2e-nfc/entorno.sh. Datos
// sintéticos. Una línea PASA o FALLA por comprobación y capturas a deviceScaleFactor 2 en el directorio de salida.
//
// Qué es real y qué es simulado: la app, las políticas de la base, el verificador SDM, el contador, la cola cifrada del teléfono y la función de
// borde «fichaje-nfc» (su misma lógica, con la base llamada como ops_borde y la clave de envoltura en la transacción) son los de verdad. Las
// etiquetas son simuladas a nivel de protocolo con scripts/nfc/simulador.mjs (PICCData cifrado y MAC por lectura, contador de 24 bits y claves
// derivadas por UID y época) y la provisión la hace la herramienta de supabase/functions/_shared/provision.ts con una placa simulada. El lector
// NFC del navegador (NDEFReader) es un doble que entrega esos mensajes. NO se comprueba el chip real, ni su APDU, ni el lector USB.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";
import { deHex } from "../../supabase/functions/_shared/sdm.ts";
import { PlacaSimulada, provisionar } from "../../supabase/functions/_shared/provision.ts";
import { EtiquetaSimulada } from "../nfc/simulador.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.E2E_APP ?? "http://localhost:3920";
const API = process.env.E2E_API ?? "http://127.0.0.1:54920";
const SALIDA = process.env.E2E_CAPTURAS ?? "/tmp/nfc-e2e/capturas";
const CLAVE = "Prueba-2026!";
const ANON = readFileSync(process.env.E2E_LOG ?? "/tmp/nfc-e2e/servidor.log", "utf8").match(/CLAVE_ANONIMA=(\S+)/)?.[1] ?? "";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
const PG = process.env.E2E_PG_PORT ?? "55110";
const DB = process.env.E2E_DB ?? "nfc_ops";
mkdirSync(SALIDA, { recursive: true });

const psql = (c, extra = []) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "127.0.0.1", "-p", PG, "-U", "postgres", "-d", DB, ...extra, "-c", c], { encoding: "utf8" }).trim();
const sql = (c) => psql(c);
let fallos = 0;
let comprobaciones = 0;
function ok(cond, texto) { comprobaciones++; if (!cond) fallos++; console.log(`${cond ? "PASA " : "FALLA"} ${texto}`); }
const foto = (page, nombre, completa = false) => page.screenshot({ path: join(SALIDA, `${nombre}.png`), fullPage: completa });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(f, ms = 30000, paso = 300) { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await esperar(paso); } return false; }

const POS = { latitude: 40.416775, longitude: -3.70379, accuracy: 8 }; // Sede Centro
const LEJOS = { latitude: 37.3839, longitude: -5.958, accuracy: 8 };
const ctxEscritorio = (b, extra = {}) => b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "Europe/Madrid", geolocation: POS, permissions: ["geolocation"], ...extra });
const ctxMovil = (b, extra = {}) => b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", geolocation: POS, permissions: ["geolocation"], ...extra });
const ctxTableta = (b, extra = {}) => b.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", geolocation: POS, permissions: ["geolocation"], ...extra });

const PAGINAS = [];
async function entrar(page, correo, mfa = false) {
  PAGINAS.push(page);
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) console.log("CONSOLA", correo, m.text().slice(0, 200)); });
  await page.goto(`${BASE}/acceso`);
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  if (mfa) {
    await page.getByLabel("Código", { exact: true }).waitFor();
    await page.getByLabel("Código", { exact: true }).fill(totp(TOTP_ADMIN_A));
    await page.getByRole("button", { name: "Verificar" }).click();
  }
  await page.waitForURL(/\/(consola|app|quiosco)/, { timeout: 20000 });
}

// ---- Etiquetas simuladas ----
const MAESTRA_A = "00".repeat(16);
const MAESTRA_B = "00112233445566778899aabbccddeeff";
const UID = { entrada: "04a1000000f001", almacen: "04a1000000f002", norte: "04a1000000f003", ana: "04a1000000f101", marta: "04a1000000f102", ana2: "04a1000000f104" };
const refDe = (uid) => sql(`select id from dispositivos.placa where uid = decode('${uid}', 'hex')`);
const etiquetas = {}; // uid -> EtiquetaSimulada (con el contador que lleva la etiqueta física)

// Doble de NDEFReader: el navegador entrega la URL (y el número de serie) que le pase el recorrido.
const NFC_FALSO = () => {
  class NDEFReader extends EventTarget {
    async scan(o) { window.__nfc = this; o?.signal?.addEventListener("abort", () => { if (window.__nfc === this) window.__nfc = null; }); }
  }
  window.NDEFReader = NDEFReader;
  window.__nfcLeer = (url, serie) => {
    const ev = new Event("reading");
    ev.message = { records: url ? [{ recordType: "url", data: new DataView(new TextEncoder().encode(url).buffer), encoding: "utf-8" }] : [] };
    if (serie) ev.serialNumber = serie;
    window.__nfc.dispatchEvent(ev);
  };
};

// ---- Herramienta de provisión con una placa simulada y la base real (borde_provision_*) ----
const ADMIN_A = sql("select user_id from core.rol_usuario where rol = 'admin_tenant' and tenant_id = (select id from core.tenant where nombre = 'Empresa Piloto Simulada')");
function comoServicio(consulta) {
  const salida = psql(`begin; select set_config('ops.kek_sdm', repeat('00', 32), true) is null; select 'R:' || (${consulta})::text; commit;`);
  return JSON.parse(salida.split("\n").find((x) => x.startsWith("R:")).slice(2));
}
const servidorProvision = {
  pedirClaves: async (uid) => comoServicio(`select dispositivos.borde_provision_claves('${ADMIN_A}'::uuid, true, decode('${Buffer.from(uid).toString("hex")}', 'hex'), null, null, 'activa')`),
  confirmar: async (placaId, sdm) => comoServicio(`select dispositivos.borde_provision_confirmar('${ADMIN_A}'::uuid, true, '${placaId}'::uuid, '${sdm}')`),
};
async function provisionarUid(uid) {
  const placa = new PlacaSimulada(deHex(uid));
  const r = await provisionar(placa, servidorProvision);
  // La etiqueta física ya lleva el contador de la confirmación (1) y las claves de su época: el simulador sigue desde ahí.
  const epoca = Number(sql(`select epoca from dispositivos.placa where uid = decode('${uid}', 'hex')`));
  etiquetas[uid] = await EtiquetaSimulada.crear({ maestra: MAESTRA_A, uid, epoca, contador: placa.contador, ref: refDe(uid) });
  return r;
}
const urlDe = async (uid) => (await etiquetas[uid].toque()).url;

// =====================================================================================================
let adm, ctxA;

async function abrirEtiquetas(page) {
  await page.goto(`${BASE}/consola/fichaje`);
  await page.getByTestId("pestana-etiquetas").click();
  await page.getByTestId("etiquetas-nfc").waitFor();
}
async function registrarEtiqueta(page, d) {
  await page.getByTestId("nueva-etiqueta").click();
  const f = page.getByTestId("formulario-etiqueta");
  await f.waitFor();
  await f.getByTestId(d.tipo === "placa" ? "tipo-placa" : "tipo-tarjeta").check();
  if (d.leer) {
    await f.getByTestId("leer-uid").click();
    await page.evaluate(([serie]) => window.__nfcLeer(null, serie), [d.uid.replace(/(..)(?=.)/g, "$1:")]);
    await hasta(async () => (await f.getByTestId("uid-etiqueta").inputValue()) === d.uid, 5000);
  } else await f.getByTestId("uid-etiqueta").fill(d.uid);
  if (d.nombre) await f.getByTestId("nombre-etiqueta").fill(d.nombre);
  if (d.zona) await f.getByTestId("zona-etiqueta").selectOption({ label: d.zona });
  if (d.persona) await f.getByTestId("persona-etiqueta").selectOption({ label: d.persona });
  if (d.captura) await foto(page, d.captura);
  await f.getByTestId("guardar-etiqueta").click();
}

async function parteAdminRegistro() {
  ctxA = await ctxEscritorio(browser);
  await ctxA.addInitScript(NFC_FALSO);
  adm = await ctxA.newPage();
  await entrar(adm, "admin@piloto.test", true);
  await abrirEtiquetas(adm);
  await adm.getByText("No hay etiquetas registradas en esta sede.").waitFor();
  await foto(adm, "a01_etiquetas_vacio");

  await registrarEtiqueta(adm, { tipo: "placa", uid: UID.entrada, nombre: "Entrada principal", zona: "Planta baja", leer: true, captura: "a02_formulario_placa" });
  await adm.getByText(/Etiqueta registrada\. Queda pendiente de provisión/).waitFor();
  ok(sql(`select estado || '/' || tipo || '/' || nombre from dispositivos.placa where uid = decode('${UID.entrada}', 'hex')`) === "en_provision/placa/Entrada principal", "el administrador registra una placa de la sede (el número lo lee del teléfono) y queda pendiente de provisión");
  ok((await adm.getByTestId("fila-etiqueta").first().innerText()).includes("Pendiente de provisión"), "la consola la muestra como pendiente de provisión");
  await registrarEtiqueta(adm, { tipo: "placa", uid: UID.almacen, nombre: "Almacén", zona: "Planta 1" });
  await adm.getByText(/Etiqueta registrada/).waitFor();
  await registrarEtiqueta(adm, { tipo: "tarjeta", uid: UID.ana, nombre: "Tarjeta de Ana", persona: "Ana Ruiz (ejemplo)", captura: "a03_formulario_tarjeta" });
  await adm.getByText(/Etiqueta registrada/).waitFor();
  await registrarEtiqueta(adm, { tipo: "tarjeta", uid: UID.marta, persona: "Marta Vega (ejemplo)" });
  await adm.getByText(/Etiqueta registrada/).waitFor();
  ok(sql("select count(*) from dispositivos.placa where tenant_id = (select id from core.tenant where nombre = 'Empresa Piloto Simulada')") === "4", "cuatro etiquetas registradas en la empresa A");
  ok(sql(`select trabajador_id is not null from dispositivos.placa where uid = decode('${UID.ana}', 'hex')`) === "t", "la tarjeta queda a nombre de la persona elegida");

  // El mismo número otra vez: error claro y sin cambios.
  await adm.getByTestId("nueva-etiqueta").click();
  const f = adm.getByTestId("formulario-etiqueta");
  await f.getByTestId("uid-etiqueta").fill(UID.entrada);
  await f.getByTestId("guardar-etiqueta").click();
  await adm.getByText("Esa etiqueta no se puede registrar: ya está en uso.").waitFor();
  ok(true, "registrar de nuevo el mismo número se rechaza con un mensaje claro");
  await adm.getByRole("button", { name: "Cancelar" }).first().click();

  // Una tarjeta viva por persona: otra tarjeta a Ana sin sustituir se rechaza.
  await registrarEtiqueta(adm, { tipo: "tarjeta", uid: UID.ana2, persona: "Ana Ruiz (ejemplo)" });
  await adm.getByText("Esa persona ya tiene una tarjeta: sustitúyela para darle otra.").waitFor();
  ok(sql(`select count(*) from dispositivos.placa where uid = decode('${UID.ana2}', 'hex')`) === "0", "una persona solo puede tener una tarjeta viva: la segunda no se registra");
  await adm.getByRole("button", { name: "Cancelar" }).first().click();

  // Placa de otra sede: se elige la sede en la consola.
  await adm.locator("#sede-fich").selectOption({ label: "Sede Norte" });
  await adm.getByTestId("etiquetas-nfc").waitFor();
  await registrarEtiqueta(adm, { tipo: "placa", uid: UID.norte, nombre: "Almacén de la Sede Norte" });
  await adm.getByText(/Etiqueta registrada/).waitFor();
  await adm.locator("#sede-fich").selectOption({ label: "Sede Centro" });

  // La herramienta de provisión (con una placa simulada) graba las claves y las activa.
  for (const uid of [UID.entrada, UID.almacen, UID.norte, UID.ana, UID.marta]) {
    const r = await provisionarUid(uid);
    ok(r.estado === "activa", `la herramienta de provisión activa la etiqueta …${uid.slice(-4)} (${r.estado})`);
  }
  await abrirEtiquetas(adm);
  await adm.getByTestId("fila-etiqueta").first().waitFor();
  ok((await adm.locator('[data-testid="fila-etiqueta"][data-estado="activa"]').count()) === 4, "la consola muestra las cuatro etiquetas de la sede Centro como activas");
  const texto = await adm.getByTestId("filas-etiquetas").innerText();
  ok(!texto.includes("04a1000000"), "la consola nunca muestra el UID entero, solo los últimos dígitos");
  await foto(adm, "a04_etiquetas_activas");
}

// ---- Ana, en su móvil, con la placa de la sede ----
let movil, ctxM;
async function leerPlaca(page, url) {
  await page.getByTestId("metodo-nfc_sdm").check();
  await page.getByTestId("boton-nfc").click();
  await page.getByTestId("esperando-nfc").waitFor();
  await page.evaluate((u) => window.__nfcLeer(u), url);
  await page.getByTestId("recibo-ultimo").waitFor();
}
const textoRecibo = async (page) => (await page.getByTestId("recibo-ultimo").innerText()).replace(/\s+/g, " ");

async function parteTrabajador() {
  ctxM = await ctxMovil(browser);
  await ctxM.addInitScript(NFC_FALSO);
  movil = await ctxM.newPage();
  await entrar(movil, "ana@piloto.test");
  await movil.goto(`${BASE}/app/fichaje`);
  // La primera vez, la app enseña «Cómo se usan tus datos» antes del primer fichaje: la persona confirma que la ha leído.
  if (await hasta(async () => (await movil.getByTestId("confirmar-lectura").count()) > 0 || (await movil.getByTestId("metodo-nfc_sdm").count()) > 0, 20000)) {
    if ((await movil.getByTestId("confirmar-lectura").count()) > 0) await movil.getByTestId("confirmar-lectura").click();
  }
  await movil.getByTestId("metodo-nfc_sdm").waitFor({ timeout: 20000 });
  ok(true, "el móvil con NFC ofrece fichar con la placa de la sede");
  await movil.getByTestId("metodo-nfc_sdm").check();
  await foto(movil, "w01_metodo_placa");
  await hasta(async () => (await movil.getByTestId("boton-nfc").isEnabled()), 20000);

  // a) Lectura con red, dentro de la geocerca.
  await leerPlaca(movil, await urlDe(UID.entrada));
  await foto(movil, "w02_placa_leida");
  ok(await hasta(() => sql("select count(*) from ledger.evento where metodo_declarado = 'nfc_sdm'") === "1", 20000), "la lectura de la placa llega al servidor y entra en el libro");
  ok(sql("select metodo || ':' || g_verificado from fich.verificacion v join ledger.evento e on e.event_id = v.event_id where e.metodo_declarado = 'nfc_sdm'") === "nfc_sdm:4", "con grado 4: placa 3 más la geocerca dentro (el servidor decide, no el móvil)");
  ok(sql("select (contenido::jsonb ->> 'sdm') ~ '^[0-9a-f]{32}:[0-9a-f]{16}$' from ledger.evento where metodo_declarado = 'nfc_sdm'") === "t", "el mensaje de la placa va dentro del evento que encadena el libro");
  ok(sql(`select contador_max from dispositivos.placa where uid = decode('${UID.entrada}', 'hex')`) === "2", "el contador de la placa sube a 2");
  await hasta(async () => /enviado/.test(await textoRecibo(movil)), 20000);
  ok(/enviado/.test(await textoRecibo(movil)), "y el recibo del móvil dice que el servidor lo recibió");

  // b) Sin red: la lectura se guarda en el móvil y el servidor la verifica al volver.
  await movil.getByTestId("tipo-salida")?.count?.();
  await ctxM.setOffline(true);
  await esperar(1200);
  await leerPlaca(movil, await urlDe(UID.entrada));
  await foto(movil, "w03_placa_sin_red");
  ok(/pendiente de envío/.test(await textoRecibo(movil)), "sin red el recibo dice «pendiente de envío»: la lectura se guardó en el móvil");
  ok(sql("select count(*) from ledger.evento where metodo_declarado = 'nfc_sdm'") === "1", "y el servidor todavía no sabe nada");
  await ctxM.setOffline(false);
  ok(await hasta(() => sql("select count(*) from ledger.evento where metodo_declarado = 'nfc_sdm'") === "2", 40000), "al volver la red, el servidor verifica la lectura (contador 3) y la admite");
  ok(sql(`select contador_max from dispositivos.placa where uid = decode('${UID.entrada}', 'hex')`) === "3", "el contador máximo de la placa sube a 3");

  // c) Repetición: otra lectura con el mismo contador (URL copiada o etiqueta clonada).
  const clon = etiquetas[UID.entrada].clon();
  const repetida = await clon.mensajeCon(3);
  await leerPlaca(movil, repetida.url);
  ok(await hasta(() => sql("select count(*) from fich.nfc_retenido where estado = 'pendiente'") === "1", 30000), "una lectura con un contador ya usado no entra: queda retenida");
  ok(sql("select count(*) from ledger.evento where metodo_declarado = 'nfc_sdm'") === "2", "no está en el libro, pero tampoco se ha borrado");
  ok(sql("select count(*) from core.registro_seguridad where tipo = 'fichaje_nfc_contador_repetido'") === "1", "y queda anotada en la cadena de rechazos");
  await hasta(async () => /revisión/.test(await textoRecibo(movil)), 20000);
  ok(/revisión/.test(await textoRecibo(movil)), "el móvil le dice que quedó en revisión");
  ok((await movil.getByTestId("motivo-rechazo").innerText()).includes("ya se había usado"), "con el motivo en castellano");
  await foto(movil, "w04_lectura_repetida");

  // d) MAC alterado.
  const buena = await etiquetas[UID.entrada].toque();
  const m = buena.sdm.split(":");
  const mal = `${m[0]}:${m[1].slice(0, -1)}${m[1].endsWith("0") ? "1" : "0"}`;
  await leerPlaca(movil, buena.url.replace(m[1], mal.split(":")[1]));
  ok(await hasta(async () => /no es válida/.test(await movil.getByTestId("lista-recibos").innerText().catch(() => "") + (await movil.getByTestId("recibo-ultimo").innerText())), 30000), "un MAC alterado se rechaza: «La etiqueta no es válida»");
  ok(sql(`select contador_max from dispositivos.placa where uid = decode('${UID.entrada}', 'hex')`) === "3", "y no gasta el contador");

  // e) Placa de otra sede (Sede Norte), por la que la persona de Centro no puede fichar.
  await leerPlaca(movil, await urlDe(UID.norte));
  ok(await hasta(async () => /otra sede/.test(await movil.getByTestId("recibo-ultimo").innerText()), 30000), "la placa de otra sede se rechaza: «Esa placa es de otra sede»");

  // f) Placa de otra empresa: no verifica con las claves de esta.
  const otra = await EtiquetaSimulada.crear({ maestra: MAESTRA_B, uid: "04b1000000f001", epoca: 1, contador: 1 });
  await leerPlaca(movil, (await otra.toque()).url);
  ok(await hasta(async () => /no es válida/.test(await movil.getByTestId("recibo-ultimo").innerText()), 30000), "la placa de otra empresa no verifica: cada empresa tiene su clave maestra");
  ok(sql("select count(*) from dispositivos.lectura_placa where tenant_id <> (select id from core.tenant where nombre = 'Empresa Piloto Simulada') and resultado <> 'provision'") === "0", "y no toca el contador de la otra empresa");

  // g) Fuera de la geocerca: el servidor avisa (la sede avisa, no exige) y da un punto menos.
  await ctxM.setGeolocation(LEJOS);
  await movil.reload();
  await movil.getByTestId("estado-ubicacion").waitFor({ timeout: 30000 });
  await leerPlaca(movil, await urlDe(UID.entrada));
  ok(await hasta(() => sql("select count(*) from ledger.evento where metodo_declarado = 'nfc_sdm'") === "3", 30000), "fuera de la zona de la sede el fichaje entra con aviso");
  ok(sql("select g_verificado || ':' || array_to_string(avisos, ',') from fich.verificacion v join ledger.evento e on e.event_id = v.event_id where e.metodo_declarado = 'nfc_sdm' order by e.seq desc limit 1") === "3:fuera_de_geocerca", "con grado 3 y el aviso fuera_de_geocerca");
  await foto(movil, "w05_fuera_de_zona", true);
  await ctxM.setGeolocation(POS);
  await movil.reload();
  await movil.getByTestId("estado-ubicacion").waitFor({ timeout: 30000 });
}

// ---- La tableta de la sede, con las tarjetas ----
let tab, ctxT;
async function leerTarjeta(page, url) {
  await page.evaluate((u) => window.__nfcLeer(u), url);
}
async function parteQuiosco() {
  ctxT = await ctxTableta(browser);
  await ctxT.addInitScript(NFC_FALSO);
  tab = await ctxT.newPage();
  await entrar(tab, "supervisor@piloto.test");
  await tab.goto(`${BASE}/quiosco`);
  await tab.getByTestId("bloque-tarjeta").waitFor({ timeout: 30000 });
  ok(true, "la tableta con NFC ofrece fichar con tarjeta además del PIN");
  await hasta(async () => /2 tarjeta\(s\)/.test(await tab.getByTestId("bloque-tarjeta").innerText()), 20000);
  ok(/2 tarjeta\(s\)/.test(await tab.getByTestId("bloque-tarjeta").innerText()), "descarga la lista de tarjetas de la sede (dos) sin UID ni claves");
  await foto(tab, "q01_quiosco_tarjetas");
  await tab.getByTestId("activar-tarjetas").click();
  await tab.getByTestId("tarjetas-activas").waitFor();

  // a) Tarjeta de Ana con red.
  await leerTarjeta(tab, await urlDe(UID.ana));
  await tab.getByTestId("tipo-entrada").waitFor();
  await foto(tab, "q02_tarjeta_reconocida");
  ok((await tab.locator("h2").first().innerText()).includes("Ana Ruiz"), "la tableta reconoce de quién es la tarjeta");
  await tab.getByTestId("tipo-entrada").click();
  await tab.getByTestId("quiosco-resultado").waitFor();
  ok(/registrada/.test(await tab.getByTestId("quiosco-resultado").innerText()), "y registra la entrada con red");
  ok(sql("select metodo || ':' || g_verificado from fich.verificacion v join ledger.evento e on e.event_id = v.event_id where e.metodo_declarado = 'tarjeta_terminal'") === "tarjeta_terminal:3", "con método tarjeta_terminal y grado 3, sin geocerca (la tableta está en la sede)");
  await foto(tab, "q03_entrada_con_tarjeta");
  await esperar(5500);

  // b) Sin red: la tarjeta de Marta (que no tiene cuenta en la app) ficha igual.
  await ctxT.setOffline(true);
  await esperar(1200);
  await tab.getByTestId("tarjetas-activas").waitFor();
  await leerTarjeta(tab, await urlDe(UID.marta));
  await tab.getByTestId("tipo-entrada").waitFor();
  await tab.getByTestId("tipo-entrada").click();
  await tab.getByTestId("quiosco-resultado").waitFor();
  ok(/guardada en la tableta/.test(await tab.getByTestId("quiosco-resultado").innerText()), "sin red la tableta guarda el fichaje de la tarjeta");
  await foto(tab, "q04_tarjeta_sin_red");
  await ctxT.setOffline(false);
  ok(await hasta(() => sql("select count(*) from ledger.evento where metodo_declarado = 'tarjeta_terminal'") === "2", 40000), "al volver la red el servidor verifica la tarjeta de Marta y la admite");
  await esperar(5500);

  // c) El identificador de la URL no se cree: una tarjeta con el identificador de otra persona la rechaza el servidor.
  const marta = await etiquetas[UID.marta].toque();
  const ref = refDe(UID.ana);
  const falsa = marta.url.replace(refDe(UID.marta), ref);
  await leerTarjeta(tab, falsa);
  await tab.getByTestId("tipo-salida").waitFor();
  await tab.getByTestId("tipo-salida").click();
  await tab.getByTestId("quiosco-resultado").waitFor();
  ok(await hasta(async () => /otra persona/.test(await tab.getByTestId("quiosco-resultado").innerText()), 20000), "la tarjeta de Marta presentada como la de Ana se rechaza: «Esa tarjeta es de otra persona»");
  ok(sql("select count(*) from ledger.evento where metodo_declarado = 'tarjeta_terminal'") === "2", "y no entra nada en el libro");
  await foto(tab, "q05_tarjeta_ajena");
  await esperar(5500);

  // d) Toque repetido de una tarjeta.
  const reps = await etiquetas[UID.ana].clon().mensajeCon(2);
  await leerTarjeta(tab, reps.url);
  await tab.getByTestId("tipo-salida").waitFor();
  await tab.getByTestId("tipo-salida").click();
  await tab.getByTestId("quiosco-resultado").waitFor();
  ok(await hasta(async () => /ya se había usado/.test(await tab.getByTestId("quiosco-resultado").innerText()), 20000), "un toque de tarjeta repetido queda en revisión y la tableta lo dice");
  ok(sql("select count(*) from fich.nfc_retenido where metodo = 'tarjeta_terminal' and estado = 'pendiente'") === "1", "guardado para revisión, no borrado");
  await esperar(5500);
}

// ---- El administrador revoca, sustituye y revisa lo retenido ----
async function parteAdminCiclo() {
  await abrirEtiquetas(adm);
  // Revocación inmediata de la placa del almacén (desde la consola) y la lectura del móvil justo después.
  const filaAlmacen = adm.getByTestId("fila-etiqueta").filter({ hasText: "Almacén" }).filter({ hasText: "Placa de sede" }).first();
  await filaAlmacen.getByTestId("revocar").click();
  await adm.getByTestId("motivo-revocar").selectOption({ label: "Pérdida" });
  await foto(adm, "a05_revocar");
  await adm.getByTestId("confirmar-revocar").click();
  await adm.getByText(/Etiqueta revocada\. El servidor ya rechaza cualquier lectura suya\./).waitFor();
  ok(sql(`select estado || ':' || motivo_revocacion from dispositivos.placa where uid = decode('${UID.almacen}', 'hex')`) === "revocada:perdida", "el administrador revoca la placa por pérdida");
  await leerPlaca(movil, await urlDe(UID.almacen));
  ok(await hasta(async () => /revocada/.test(await movil.getByTestId("recibo-ultimo").innerText()), 30000), "la lectura posterior se rechaza al instante: «Esta etiqueta está revocada»");
  await foto(movil, "w06_placa_revocada");

  // Sustitución de la tarjeta de Ana: la nueva se registra y la antigua se revoca en la misma operación.
  const filaAna = adm.getByTestId("fila-etiqueta").filter({ hasText: "Tarjeta de Ana" }).first();
  await filaAna.getByTestId("sustituir").click();
  const f = adm.getByTestId("formulario-etiqueta");
  await f.getByTestId("uid-etiqueta").fill(UID.ana2);
  await foto(adm, "a06_sustituir");
  await f.getByTestId("guardar-etiqueta").click();
  await adm.getByText(/Sustitución registrada/).waitFor();
  ok(sql(`select estado || ':' || motivo_revocacion from dispositivos.placa where uid = decode('${UID.ana}', 'hex')`) === "revocada:sustitucion", "sustituir registra la nueva y revoca la antigua en la misma operación");
  const r = await provisionarUid(UID.ana2);
  ok(r.estado === "activa", "la herramienta de provisión activa la tarjeta nueva");
  await leerTarjeta(tab, await urlDe(UID.ana));
  await tab.getByTestId("tipo-salida").waitFor();
  await tab.getByTestId("tipo-salida").click();
  ok(await hasta(async () => /revocada/.test(await tab.getByTestId("quiosco-resultado").innerText()), 20000), "la tarjeta antigua de Ana ya no ficha: «Esta etiqueta está revocada»");
  await esperar(5500);
  // La tableta aprende la tarjeta nueva al recargar la lista (necesita red una vez).
  await tab.reload();
  await tab.getByTestId("bloque-tarjeta").waitFor();
  await hasta(async () => /2 tarjeta\(s\)/.test(await tab.getByTestId("bloque-tarjeta").innerText()), 20000);
  await tab.getByTestId("activar-tarjetas").click();
  await leerTarjeta(tab, await urlDe(UID.ana2));
  await tab.getByTestId("tipo-salida").waitFor();
  await tab.getByTestId("tipo-salida").click();
  ok(await hasta(() => sql("select count(*) from ledger.evento where metodo_declarado = 'tarjeta_terminal'") === "3", 30000), "y la tarjeta nueva ficha (la salida)");

  // Revisión de lo retenido.
  await abrirEtiquetas(adm);
  await adm.getByTestId("fila-retenido").first().waitFor();
  ok((await adm.getByTestId("fila-retenido").count()) === 2, "la consola lista las dos lecturas retenidas (la de la placa y la de la tarjeta)");
  await foto(adm, "a07_retenidos", true);
  ok((await adm.getByTestId("filas-etiquetas").innerText()).includes("en revisión"), "y la etiqueta muestra cuántas lecturas tiene en revisión");
  await adm.getByTestId("fila-retenido").filter({ hasText: "Ana Ruiz" }).first().getByTestId("admitir-retenido").click();
  await adm.getByText(/Fichaje admitido/).waitFor();
  ok(sql("select count(*) from fich.nfc_retenido where estado = 'admitido'") === "1", "el administrador admite una de las lecturas retenidas");
  ok(sql("select g_verificado || ':' || array_to_string(avisos, ',') from fich.verificacion where avisos @> array['admitido_tras_revision']") === "1:contador_repetido,admitido_tras_revision", "entra en el libro con grado 1 y las marcas de lo ocurrido");
  const quedan = await adm.getByTestId("fila-retenido").count();
  if (quedan > 0) { await adm.getByTestId("fila-retenido").first().getByTestId("descartar-retenido").click(); await adm.getByText(/Fichaje descartado/).waitFor(); }
  ok(sql("select count(*) from fich.nfc_retenido where estado = 'pendiente'") === "0", "y descarta la otra: queda guardada y revisada");
  ok(sql("select count(*) from fich.nfc_retenido") === "2", "ninguna lectura retenida se borró");
}

// ---- Otra empresa ----
async function parteAislamiento() {
  const ctxB = await ctxEscritorio(browser);
  const b = await ctxB.newPage();
  await entrar(b, "supervisor@otra.test");
  await abrirEtiquetas(b);
  await b.getByTestId("fila-etiqueta").first().waitFor();
  ok((await b.getByTestId("fila-etiqueta").count()) === 1, "la otra empresa ve solo su única etiqueta");
  ok(!(await b.getByTestId("filas-etiquetas").innerText()).includes("Entrada principal"), "y ninguna de las de la empresa A");
  await foto(b, "b01_otra_empresa");
  const token = await b.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.includes("auth-token")); return k ? JSON.parse(localStorage.getItem(k)).access_token : null; });
  const rpc = (n, c) => fetch(`${API}/rest/v1/rpc/${n}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}`, apikey: ANON, "content-profile": "api" }, body: JSON.stringify(c) });
  const sedeA = sql("select id from core.sede where nombre = 'Sede Centro'");
  const t1 = await rpc("kiosco_tarjetas", { p_sede: sedeA });
  ok(t1.status >= 400, `pedir las tarjetas de una sede de la empresa A falla (${t1.status})`);
  const idA = sql(`select id from dispositivos.placa where uid = decode('${UID.entrada}', 'hex')`);
  const t2 = await rpc("etiqueta_revocar", { p_id: idA, p_motivo: "otro" });
  ok(t2.status >= 400, `revocar una etiqueta de la empresa A falla (${t2.status})`);
  ok(sql(`select estado from dispositivos.placa where uid = decode('${UID.entrada}', 'hex')`) === "activa", "y la etiqueta de A sigue activa");
  const t3 = await (await rpc("nfc_retenidos", { p_sede: null })).json();
  ok(Array.isArray(t3) && t3.length === 0, "no ve lo retenido de A");
  const wrA = sql("select worker_ref from core.trabajador where id = (select trabajador_id from dispositivos.placa where uid = decode('" + UID.ana2 + "', 'hex'))");
  const contenido = JSON.stringify({ event_id: "99999999-9999-4999-8999-999999999999", origen: "aparato", device_id: "88888888-8888-4888-8888-888888888888", device_seq: 1, device_prev_hash: "0".repeat(64), boot_id: "77777777-7777-4777-8777-777777777777", t_mono: 1, worker_ref: wrA, event_type: "entrada", schema_version: 1, t_wall: new Date().toISOString().replace(/\.\d+Z$/, "Z"), declared_time_quality: "no_anclada", declared_metodo: "tarjeta_terminal", declared_g_level: 3, sdm: (await etiquetas[UID.ana2].toque()).sdm });
  const f = await fetch(`${API}/functions/v1/fichaje-nfc/fichar`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}`, apikey: ANON }, body: JSON.stringify({ p_contenido: contenido, p_turno_ref: null, p_evidencia: {} }) });
  const cuerpo = await f.json();
  ok(f.status >= 400 || cuerpo.estado !== "creado", `con una tarjeta de A y una persona de A, la otra empresa no ficha (${f.status} ${cuerpo.estado ?? ""})`);
  ok(sql("select count(*) from ledger.evento where event_id = '99999999-9999-4999-8999-999999999999'") === "0", "y no queda nada en el libro");
  ok(sql("select count(distinct tenant_id) from dispositivos.placa where tipo = 'tarjeta'") === "1", "las tarjetas de la base son todas de una sola empresa");
  await ctxB.close();
}

let browser;
try {
  browser = await chromium.launch({});
  await parteAdminRegistro();
  await parteTrabajador();
  await parteQuiosco();
  await parteAdminCiclo();
  await parteAislamiento();
} catch (e) {
  fallos++;
  console.log(`FALLA excepción: ${e.stack?.split("\n").slice(0, 8).join(" | ")}`);
  for (const [i, pg] of PAGINAS.entries()) { try { await pg.screenshot({ path: join(SALIDA, `fallo_${i}.png`) }); } catch { /* cerrada */ } try { console.log(`PÁGINA ${pg.url()}: ${(await pg.locator("main").innerText({ timeout: 3000 })).replace(/\s+/g, " ").slice(0, 700)}`); } catch { /* cerrada */ } }
}
await browser?.close();
console.log(fallos === 0 ? `RESULTADO: todo en verde (${comprobaciones} comprobaciones)` : `RESULTADO: ${fallos} fallos de ${comprobaciones} comprobaciones`);
process.exit(fallos === 0 ? 0 : 1);
