// Pruebas del modo remoto de la herramienta de provisión (scripts/nfc/provision, opción --remoto): la herramienta no tiene clave maestra, inicia
// sesión como instalador autorizado y pide al servidor, por etiqueta y con su UID, la concesión y las claves de cada etapa.
//
// Qué se comprueba y contra qué:
//   * La herramienta completa (main) contra la etiqueta simulada a nivel de APDU y un DOBLE del servidor en memoria
//     (nfc/provision/servidor-remoto-simulado.mjs) que tiene la clave maestra y aplica las reglas de la base: concesión de diez minutos ligada a
//     cuenta, sesión y UID; claves una sola vez por etapa; época que decide el servidor; tres concesiones abiertas como máximo.
//   * Que la herramienta no ve nunca la clave maestra, no deja claves en ninguna salida ni en el registro, pide el UID antes de nada, reutiliza la
//     concesión si la etiqueta se aparta y no vuelve a pedir una etapa, anula la concesión si falla, y trata con claridad cada rechazo.
//   * La validación de opciones, la exigencia de TLS y que ninguna contraseña ni código viaje por línea de órdenes.
// Lo que decide de verdad el servidor lo prueba la base (supabase/tests/database/30_provision_remota_nfc.test.sql) y el recorrido contra el entorno
// local (scripts/e2e-nfc/recorrido-provision-remota.mjs). Todo dato es ficticio. No se prueba aquí el chip ni un lector físico.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deHex, hex, kMeta, kPlaca, verificarMensaje } from "../supabase/functions/_shared/sdm.ts";
import { ajustesCompatibles, DESCRIPTOR_SDM } from "./nfc/provision/ajustes.mjs";
import { main } from "./nfc/provision/cli.mjs";
import { ClienteRemoto, direccionDelServidor, mensajeDeMotivo } from "./nfc/provision/cliente-remoto.mjs";
import { pedirPorTerminal } from "./nfc/provision/entrada.mjs";
import { ErrorProtocolo, ErrorServidor, ErrorUso, SALIDA } from "./nfc/provision/errores.mjs";
import { FuenteRemota } from "./nfc/provision/fuente-remota.mjs";
import { sdmDeUrl, urlDeNdef } from "./nfc/provision/ndef.mjs";
import { Ntag424 } from "./nfc/provision/ntag424.mjs";
import { IDS_DE_PRUEBA, ServidorRemotoSimulado } from "./nfc/provision/servidor-remoto-simulado.mjs";
import { LectorSimulado, Ntag424Simulada, SistemaLectoresSimulado } from "./nfc/provision/tarjeta-simulada.mjs";

const MAESTRA = deHex("5a1b9c3e7d2f4a6b8c0d1e2f30415263"); // la del servidor de la prueba: la herramienta no la conoce
const CORREO = "instalador@empresa.test";
const CONTRASENA = "Contraseña-de-prueba-1";
const CODIGO = "123456";
const SERVIDOR = "https://proyecto.supabase.example";
const CLAVE_API = "clave-publica-de-prueba";
const UID = (n) => deHex(`04e100000000${String(n).padStart(2, "0")}`);

const nuevoServidor = (opciones = {}) =>
  new ServidorRemotoSimulado({ maestra: MAESTRA, ...opciones }).usuario(CORREO, { contrasena: CONTRASENA, codigo: CODIGO }).usuario("admin@empresa.test", { rol: "administrador", habilitado: false });

const baseArgs = (extra = []) => ["--remoto", "--servidor", SERVIDOR, "--clave-api", CLAVE_API, "--correo", CORREO, ...extra];
const placa = (extra = []) => ["provisionar", ...baseArgs(["--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede, ...extra])];

/** Ejecuta la herramienta con un servidor simulado, un lector con las etiquetas dadas y las respuestas del instalador a las preguntas. */
async function ejecutar(argv, { servidor, etiquetas = [], reapoyar = false, pedir, entorno = {}, ahora } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "ops-remota-"));
  const registro = join(dir, "registro.jsonl");
  const sal = [];
  const err = [];
  const lector = new LectorSimulado("Lector sin contacto (simulado)", { etiquetas, reapoyar });
  const preguntas = [];
  const codigo = await main([...argv, "--registro", registro, "--espera", "2"], {
    entorno,
    salida: (t) => sal.push(t),
    errores: (t) => err.push(t),
    abrirPcsc: async () => new SistemaLectoresSimulado([lector]),
    ahora: ahora ?? (() => new Date("2026-12-19T10:00:00Z")),
    fetch: servidor?.fetch,
    pedir: pedir ?? (async (p) => (preguntas.push(p), p.secreto ? CONTRASENA : CODIGO)),
  });
  const lineas = existsSync(registro) ? readFileSync(registro, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const texto = sal.join("") + err.join("");
  const archivo = existsSync(registro) ? readFileSync(registro, "utf8") : "";
  rmSync(dir, { recursive: true, force: true });
  return { codigo, salida: sal.join(""), errores: err.join(""), texto, lineas, archivo, lector, preguntas };
}

/** El mensaje que emite la etiqueta al leerla como un teléfono: PICCData cifrado y MAC. */
async function mensajeDe(etiqueta) {
  etiqueta.acercar();
  const nt = new Ntag424(etiqueta);
  await nt.seleccionarAplicacion();
  const url = urlDeNdef(await nt.leerFicheroNdef());
  return { url, sdm: sdmDeUrl(url) };
}

const clavesDe = async (uid, epoca) => Promise.all([0, 1, 2, 3, 4].map(async (n) => hex(await kPlaca(MAESTRA, uid, epoca, n))));
const aplicaEpoca = async (etiqueta, epoca) => (await clavesDe(etiqueta.uid, epoca)).every((k, n) => k === hex(etiqueta.claves[n]));

// ---------------------------------------------------------------------------------------------------------------------------------------
// 1. Cliente: TLS, sesión y rechazos
// ---------------------------------------------------------------------------------------------------------------------------------------

test("la dirección del servidor es https; solo la propia máquina admite http", () => {
  assert.equal(direccionDelServidor("https://abc.supabase.co"), "https://abc.supabase.co");
  assert.equal(direccionDelServidor("https://abc.supabase.co/"), "https://abc.supabase.co");
  assert.equal(direccionDelServidor("http://127.0.0.1:54321"), "http://127.0.0.1:54321");
  assert.equal(direccionDelServidor("http://localhost:3000"), "http://localhost:3000");
  for (const mala of ["http://abc.supabase.co", "http://10.0.0.5", "http://127.0.0.1.evil.example", "ftp://abc.supabase.co"]) {
    assert.throws(() => direccionDelServidor(mala), (e) => e instanceof ErrorUso && e.codigo === "servidor_sin_tls", mala);
  }
  for (const mala of ["no es una dirección", "https://usuario:clave@abc.supabase.co", "https://abc.supabase.co/functions", "https://abc.supabase.co/?x=1"]) {
    assert.throws(() => direccionDelServidor(mala), (e) => e instanceof ErrorUso && e.codigo === "servidor_no_valido", mala);
  }
  assert.throws(() => new ClienteRemoto({ servidor: SERVIDOR, claveApi: "  " }), (e) => e instanceof ErrorUso && e.codigo === "clave_api_ausente");
});

test("inicio de sesión: contraseña, factor TOTP y código; el cliente no deja imprimir los tokens", async () => {
  const s = nuevoServidor();
  const c = new ClienteRemoto({ servidor: SERVIDOR, claveApi: CLAVE_API, fetch: s.fetch });
  await c.iniciarSesion({ correo: CORREO, contrasena: CONTRASENA, pedirCodigo: async () => CODIGO });
  assert.equal(c.conSesion, true);
  const vistas = [JSON.stringify(c), String(c), JSON.stringify({ c })];
  for (const [t] of s.sesiones) for (const v of vistas) assert.ok(!v.includes(t), "ningún token en la representación del cliente");
  assert.ok(!(await import("node:util")).inspect(c).includes("acceso-"));
  c.cerrarSesion();
  assert.equal(c.conSesion, false);
});

test("inicio de sesión: contraseña errónea, código erróneo y código mal formado", async () => {
  const s = nuevoServidor();
  const nuevo = () => new ClienteRemoto({ servidor: SERVIDOR, claveApi: CLAVE_API, fetch: s.fetch });
  await assert.rejects(() => nuevo().iniciarSesion({ correo: CORREO, contrasena: "no", pedirCodigo: async () => CODIGO }), (e) => e instanceof ErrorServidor && e.codigo === "credenciales_no_validas" && e.salida === SALIDA.SERVIDOR);
  await assert.rejects(() => nuevo().iniciarSesion({ correo: "otro@x.test", contrasena: CONTRASENA, pedirCodigo: async () => CODIGO }), (e) => e.codigo === "credenciales_no_validas");
  await assert.rejects(() => nuevo().iniciarSesion({ correo: CORREO, contrasena: CONTRASENA, pedirCodigo: async () => "000000" }), (e) => e.codigo === "codigo_no_valido");
  await assert.rejects(() => nuevo().iniciarSesion({ correo: CORREO, contrasena: CONTRASENA, pedirCodigo: async () => "12ab" }), (e) => e.codigo === "codigo_no_valido");
  const caido = new ClienteRemoto({ servidor: SERVIDOR, claveApi: CLAVE_API, fetch: async () => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } }); } });
  await assert.rejects(() => caido.iniciarSesion({ correo: CORREO, contrasena: CONTRASENA, pedirCodigo: async () => CODIGO }), (e) => e.codigo === "servidor_no_responde" && /ENOTFOUND/.test(e.message));
});

test("una llamada sin sesión no sale; un 401 renueva la sesión una vez y repite; un 429 trae el tiempo de espera", async () => {
  const s = nuevoServidor();
  const c = new ClienteRemoto({ servidor: SERVIDOR, claveApi: CLAVE_API, fetch: s.fetch });
  await assert.rejects(() => c.solicitar({ uid: "04e10000000001" }), (e) => e.codigo === "sin_sesion");
  await c.iniciarSesion({ correo: CORREO, contrasena: CONTRASENA, pedirCodigo: async () => CODIGO });
  const antes = [...s.sesiones.keys()].length;
  // Se invalida el token vigente: el servidor contesta 401, el cliente renueva con el token de refresco y repite.
  const vigente = [...s.sesiones.keys()].at(-1);
  s.sesiones.delete(vigente);
  const r = await c.solicitar({ uid: "04e10000000001", tipo: "placa", sede_id: IDS_DE_PRUEBA.sede });
  assert.equal(r.estado, "concedida");
  assert.ok([...s.sesiones.keys()].length >= antes, "se emitió una sesión nueva");
  const limitado = nuevoServidor({ abiertasMax: 0 });
  const c2 = new ClienteRemoto({ servidor: SERVIDOR, claveApi: CLAVE_API, fetch: limitado.fetch });
  await c2.iniciarSesion({ correo: CORREO, contrasena: CONTRASENA, pedirCodigo: async () => CODIGO });
  await assert.rejects(() => c2.solicitar({ uid: "04e10000000002", tipo: "placa", sede_id: IDS_DE_PRUEBA.sede }), (e) => e.codigo === "demasiadas_concesiones_abiertas" && e.detalle.espera_s === 300 && /5 minutos/.test(e.message));
});

test("cada motivo del servidor tiene una explicación en español y los desconocidos no se inventan", () => {
  for (const m of ["sin_permiso", "etiqueta_ya_registrada", "concesion_caducada", "etapa_ya_entregada", "exceso_de_ritmo", "uid_no_coincide", "pide_segundo_factor", "segundo_factor_antiguo", "uid_no_registrable"]) {
    assert.ok(mensajeDeMotivo(m).length > 20 && !mensajeDeMotivo(m).includes(m), m);
  }
  assert.match(mensajeDeMotivo("etiqueta_ya_registrada"), /--reprovisionar/);
  assert.equal(mensajeDeMotivo("algo_nuevo"), "El servidor rechazó la operación (algo_nuevo).");
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// 2. Fuente remota
// ---------------------------------------------------------------------------------------------------------------------------------------

async function fuenteConSesion(s = nuevoServidor()) {
  const c = new ClienteRemoto({ servidor: SERVIDOR, claveApi: CLAVE_API, fetch: s.fetch });
  await c.iniciarSesion({ correo: CORREO, contrasena: CONTRASENA, pedirCodigo: async () => CODIGO });
  return { s, c, f: new FuenteRemota(c) };
}
const destinoPlaca = { tipo: "placa", sede_id: IDS_DE_PRUEBA.sede };

test("la fuente remota entrega las claves de la etapa que corresponde a la época y las pide una sola vez", async () => {
  const { s, f } = await fuenteConSesion();
  const dato = await f.iniciar("04e10000000001", destinoPlaca);
  assert.equal(dato.epoca, 1);
  assert.equal(dato.epocaAnterior, null);
  assert.equal(dato.base, "https://placa.opskron.example/n");
  const k1 = await f.claves(UID(1), 1);
  assert.deepEqual(k1.map(hex), await clavesDe(UID(1), 1), "las del servidor para esa etiqueta y época");
  k1[0].fill(7); // quien las recibe puede manipularlas: no altera lo guardado
  const k2 = await f.claves(UID(1), 1);
  assert.deepEqual(k2.map(hex), await clavesDe(UID(1), 1));
  assert.equal([...s.entregas().values()].reduce((a, b) => a + b, 0), 1, "el servidor entregó la etapa una vez, aunque la herramienta la usó dos");
  await assert.rejects(() => f.claves(UID(1), 2), (e) => e instanceof ErrorProtocolo && e.codigo === "epoca_no_concedida");
  await assert.rejects(() => f.claves(UID(2), 1), (e) => e instanceof ErrorProtocolo && e.codigo === "uid_distinto");
  f.limpiar();
  await assert.rejects(() => f.claves(UID(1), 1), (e) => e.codigo === "sin_concesion");
  assert.equal(JSON.stringify(f), '{"fuente":"servidor","concesion":"ninguna"}');
});

test("volver a apoyar la misma etiqueta reutiliza la concesión; otra etiqueta pide una nueva", async () => {
  const { s, f } = await fuenteConSesion();
  const a = await f.iniciar("04e10000000001", destinoPlaca);
  const b = await f.iniciar("04e10000000001", destinoPlaca);
  assert.equal(a.concesion, b.concesion);
  const c = await f.iniciar("04e10000000002", destinoPlaca);
  assert.notEqual(c.concesion, a.concesion);
  assert.equal(s.llamadas.filter((l) => l.ruta === "/provision/solicitar").length, 2);
});

test("una concesión a punto de caducar no se reutiliza", async () => {
  let reloj = 1_000_000;
  const s = nuevoServidor({ ahora: () => reloj });
  const c = new ClienteRemoto({ servidor: SERVIDOR, claveApi: CLAVE_API, fetch: s.fetch, ahora: () => reloj });
  await c.iniciarSesion({ correo: CORREO, contrasena: CONTRASENA, pedirCodigo: async () => CODIGO });
  const f = new FuenteRemota(c, { ahora: () => reloj });
  const a = await f.iniciar("04e10000000001", destinoPlaca);
  reloj += 9 * 60_000 + 30_000; // quedan 30 segundos
  const b = await f.iniciar("04e10000000001", destinoPlaca);
  assert.notEqual(a.concesion, b.concesion, "se pide otra con tiempo por delante");
});

test("si el servidor describe unos ajustes SDM que la herramienta no sabe aplicar, se detiene sin tocar nada y anula la concesión", async () => {
  const { s, f } = await fuenteConSesion(nuevoServidor({ ajustes: { ...DESCRIPTOR_SDM, esquema: "ops-sdm-v2" } }));
  await assert.rejects(() => f.iniciar("04e10000000001", destinoPlaca), (e) => e instanceof ErrorProtocolo && e.codigo === "ajustes_no_soportados" && /Actualiza la herramienta/.test(e.message));
  assert.equal([...s.concesiones.values()][0].estado, "anulada");
  assert.equal(s.llamadas.filter((l) => l.ruta === "/provision/claves").length, 0, "ni siquiera se pidieron las claves");
  assert.ok(ajustesCompatibles(DESCRIPTOR_SDM));
  assert.ok(!ajustesCompatibles({ ...DESCRIPTOR_SDM, picc: { ...DESCRIPTOR_SDM.picc, clave: 3 } }));
  assert.ok(!ajustesCompatibles(null));
});

test("el descriptor de ajustes de la herramienta es el que describe la migración del servidor", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20270127000100_provision_remota_nfc.sql", import.meta.url), "utf8");
  const bloque = sql.slice(sql.indexOf("create function dispositivos.provision_ajustes"), sql.indexOf("-- Quién llama y con qué derecho"));
  const esperado = (v) => (typeof v === "string" ? `'${v}'` : String(v));
  assert.ok(bloque.includes(`'esquema', ${esperado(DESCRIPTOR_SDM.esquema)}`));
  for (const k of ["fichero_ndef", "comunicacion", "lectura", "escritura", "cambio", "contador_de_lectura", "claves", "version_de_clave"]) assert.ok(bloque.includes(`'${k}', ${esperado(DESCRIPTOR_SDM[k])}`), k);
  for (const k of ["clave", "cifrado", "uid", "contador", "ascii"]) assert.ok(bloque.includes(`'${k}', ${esperado(DESCRIPTOR_SDM.picc[k])}`), `picc.${k}`);
  for (const k of ["clave", "entrada"]) assert.ok(bloque.includes(`'${k}', ${esperado(DESCRIPTOR_SDM.mac[k])}`), `mac.${k}`);
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// 3. La herramienta completa en modo remoto
// ---------------------------------------------------------------------------------------------------------------------------------------

test("remoto: tres placas seguidas sin clave maestra en el ordenador, con lo que graba cada una decidido por el servidor", async () => {
  const s = nuevoServidor();
  const etiquetas = [1, 2, 3].map((n) => new Ntag424Simulada({ uid: UID(n) }));
  const r = await ejecutar(placa(["--cuantas", "3", "--nombre", "Entrada", "--lote", "L-1", "--operario", "Ana"]), { servidor: s, etiquetas });
  assert.equal(r.codigo, SALIDA.OK, r.texto);
  assert.equal([...s.etiquetas.values()].filter((e) => e.estado === "activa").length, 3, "las tres quedan activas en el servidor");
  assert.match(r.salida, /Sesión iniciada en https:\/\/proyecto\.supabase\.example como instalador@empresa\.test, con segundo factor/);
  assert.equal(r.salida.match(/PROVISIONADA y verificada/g).length, 3);
  assert.equal(r.salida.match(/El servidor la ha activado/g).length, 3);
  assert.deepEqual(r.preguntas.map((p) => p.secreto), [true, false], "se pide la contraseña (sin eco) y el código, una sola vez");
  for (const e of etiquetas) {
    assert.ok(await aplicaEpoca(e, 1), "la etiqueta lleva las claves que el servidor derivó de SU clave maestra");
    const { url, sdm } = await mensajeDe(e);
    const srv = s.etiquetas.get(hex(e.uid));
    assert.ok(url.startsWith(`https://placa.opskron.example/n/${srv.id}?e=`), "la dirección y el identificador son los del servidor");
    const v = await verificarMensaje(sdm, await kMeta(MAESTRA), (uid) => kPlaca(MAESTRA, uid, 1, 2));
    assert.ok(v.valido && hex(v.uid) === hex(e.uid), "el mensaje de la etiqueta verifica con la maestra del servidor");
  }
  const lineas = r.lineas.filter((l) => l.resultado === "provisionada");
  assert.equal(lineas.length, 3);
  for (const l of lineas) {
    assert.equal(l.modo, "remoto");
    assert.equal(l.lote, "L-1");
    assert.equal(l.epoca, 1);
    assert.match(l.concesion, /^[0-9a-f-]{36}$/);
  }
  assert.deepEqual([...s.etiquetas.values()].map((e) => e.estado), ["activa", "activa", "activa"]);
});

test("remoto: el servidor entrega cada etapa una sola vez y ninguna clave sale por pantalla, por el registro ni por la salida de máquina", async () => {
  const s = nuevoServidor();
  const e = new Ntag424Simulada({ uid: UID(1) });
  const r = await ejecutar([...placa(), "--json"], { servidor: s, etiquetas: [e] });
  assert.equal(r.codigo, SALIDA.OK, r.texto);
  assert.deepEqual([...s.entregas().values()], [1]);
  const claves = [...(await clavesDe(UID(1), 1)), hex(MAESTRA), CONTRASENA, ...[...s.sesiones.keys()], ...[...s.refrescos.keys()]];
  for (const k of claves) {
    assert.ok(!r.texto.includes(k), `ni la salida ni los errores contienen ${k.slice(0, 6)}…`);
    assert.ok(!r.archivo.includes(k), `ni el registro contiene ${k.slice(0, 6)}…`);
  }
  assert.ok(!r.texto.includes(CODIGO) || r.texto.includes("Código de 6 cifras") === false, "el código no se repite");
  const json = JSON.parse(r.salida.trim().split("\n").at(-1));
  assert.equal(json.resultado, "provisionada");
  assert.equal(json.servidor, "activa");
  assert.deepEqual(Object.keys(json).sort(), ["concesion", "contador_verificacion", "epoca", "resultado", "servidor", "uid", "url_plantilla", "version_clave"]);
});

test("remoto: un corte a mitad se reanuda con la misma concesión y sin pedir otra vez las claves", async () => {
  const s = nuevoServidor();
  const e = new Ntag424Simulada({ uid: UID(1) });
  e.programarCorte({ despuesDe: 9, aplicar: false });
  const r = await ejecutar(placa(), { servidor: s, etiquetas: [e], reapoyar: true });
  assert.equal(r.codigo, SALIDA.OK, r.texto);
  assert.match(r.salida, /intento 1 de 3/);
  assert.equal(s.llamadas.filter((l) => l.ruta === "/provision/solicitar").length, 1, "una sola concesión");
  assert.deepEqual([...s.entregas().values()], [1], "una sola entrega de claves");
  assert.ok(await aplicaEpoca(e, 1));
  assert.equal(s.etiquetas.get(hex(e.uid)).estado, "activa");
});

test("remoto: si falla el cierre la etiqueta queda grabada pero sin activar, y repetir la orden la termina", async () => {
  const s = nuevoServidor();
  const e = new Ntag424Simulada({ uid: UID(1) });
  s.caidas.add("/provision/cerrar");
  const a = await ejecutar(placa(), { servidor: s, etiquetas: [e] });
  assert.equal(a.codigo, SALIDA.SERVIDOR);
  assert.match(a.errores, /quedó grabada pero el servidor no la activó/);
  assert.ok(await aplicaEpoca(e, 1), "las claves ya están en la etiqueta");
  assert.equal(s.etiquetas.get(hex(e.uid)).estado, "en_provision", "y el servidor no la da por buena");
  assert.equal(a.lineas.at(-1).resultado, "error");
  assert.equal(a.lineas.filter((l) => l.resultado === "error").length, 1, "un solo registro del error");
  s.caidas.clear();
  const b = await ejecutar(placa(), { servidor: s, etiquetas: [e] });
  assert.equal(b.codigo, SALIDA.OK, b.texto);
  assert.match(b.salida, /ya está provisionada con las claves de la época 1/);
  assert.equal(s.etiquetas.get(hex(e.uid)).estado, "activa");
  assert.ok(![...s.entregas().values()].some((n) => n > 1), "ninguna etapa de ninguna concesión se entregó dos veces");
});

test("remoto: una etiqueta ya registrada no se vuelve a preparar por descuido, y con --reprovisionar pasa a la época siguiente", async () => {
  const s = nuevoServidor();
  const e = new Ntag424Simulada({ uid: UID(1) });
  assert.equal((await ejecutar(placa(), { servidor: s, etiquetas: [e] })).codigo, SALIDA.OK);
  const antes = await mensajeDe(e);
  const b = await ejecutar(placa(), { servidor: s, etiquetas: [e] });
  assert.equal(b.codigo, SALIDA.SERVIDOR);
  assert.match(b.errores, /etiqueta_ya_registrada|ya está registrada y activa/);
  assert.match(b.errores, /--reprovisionar/);
  assert.ok(await aplicaEpoca(e, 1), "la etiqueta no se tocó");
  const c = await ejecutar(placa(["--reprovisionar"]), { servidor: s, etiquetas: [e] });
  assert.equal(c.codigo, SALIDA.OK, c.texto);
  assert.equal(s.etiquetas.get(hex(e.uid)).epoca, 2);
  assert.ok(await aplicaEpoca(e, 2), "la etiqueta lleva ahora las claves de la época 2");
  assert.equal(c.lineas.at(-1).epoca, 2);
  const entregas = [...s.entregas().entries()].filter(([k]) => k.startsWith([...s.concesiones.keys()].at(-1)));
  assert.deepEqual(entregas.map(([k, n]) => [k.split(":")[1], n]).sort(), [["anteriores", 1], ["nuevas", 1]], "dos etapas, una vez cada una");
  const viejo = await verificarMensaje(antes.sdm, await kMeta(MAESTRA), (uid) => kPlaca(MAESTRA, uid, 2, 2));
  assert.equal(viejo.valido, false, "una lectura de la época 1 ya no vale en la 2");
  const nuevo = await mensajeDe(e);
  assert.ok((await verificarMensaje(nuevo.sdm, await kMeta(MAESTRA), (uid) => kPlaca(MAESTRA, uid, 2, 2))).valido);
});

test("remoto: tarjeta de una persona y etiqueta de repuesto en reserva", async () => {
  const s = nuevoServidor();
  const t = new Ntag424Simulada({ uid: UID(1) });
  const a = await ejecutar(["provisionar", ...baseArgs(["--tipo", "tarjeta", "--trabajador", IDS_DE_PRUEBA.persona])], { servidor: s, etiquetas: [t] });
  assert.equal(a.codigo, SALIDA.OK, a.texto);
  assert.equal(s.etiquetas.get(hex(t.uid)).tipo, "tarjeta");
  const r = new Ntag424Simulada({ uid: UID(2) });
  const b = await ejecutar(placa(["--reserva"]), { servidor: s, etiquetas: [r] });
  assert.equal(b.codigo, SALIDA.OK, b.texto);
  assert.equal(s.etiquetas.get(hex(r.uid)).estado, "reserva");
  assert.match(b.salida, /en reserva/);
});

test("remoto: lo que rechaza el servidor no toca la etiqueta y sale con el código 6 y una explicación", async () => {
  const sinPermiso = nuevoServidor().usuario("no@empresa.test", { habilitado: false });
  let e = new Ntag424Simulada({ uid: UID(1) });
  let r = await ejecutar(placa(["--correo", "no@empresa.test"]), { servidor: sinPermiso, etiquetas: [e], pedir: async (p) => (p.secreto ? "Contraseña-de-prueba-1" : CODIGO) });
  assert.equal(r.codigo, SALIDA.SERVIDOR);
  assert.match(r.errores, /ERROR \(sin_permiso\).*habilitada como instaladora/s);
  assert.ok(e.versionesClave.every((v) => v === 0), "la etiqueta de fábrica no se tocó");
  assert.equal(sinPermiso.etiquetas.size, 0);
  e = new Ntag424Simulada({ uid: UID(2) });
  const limitado = nuevoServidor({ abiertasMax: 0 });
  r = await ejecutar(placa(), { servidor: limitado, etiquetas: [e] });
  assert.equal(r.codigo, SALIDA.SERVIDOR);
  assert.match(r.errores, /tres concesiones abiertas/);
  assert.match(r.errores, /5 minutos/);
  assert.ok(e.versionesClave.every((v) => v === 0));
  const s = nuevoServidor();
  s.sesionValida = false; // el servidor deja de reconocer la sesión
  e = new Ntag424Simulada({ uid: UID(3) });
  r = await ejecutar(placa(), { servidor: s, etiquetas: [e] });
  assert.equal(r.codigo, SALIDA.SERVIDOR);
  assert.match(r.errores, /ERROR \(sin_sesion\)/);
  assert.ok(e.versionesClave.every((v) => v === 0));
});

test("remoto: si la herramienta falla a mitad anula la concesión en el servidor", async () => {
  const s = nuevoServidor();
  const e = new Ntag424Simulada({ uid: UID(1) });
  e.programarCorte({ despuesDe: 9, aplicar: false });
  const sinReapoyar = await ejecutar(placa(["--espera", "1"]), { servidor: s, etiquetas: [e] }); // no se vuelve a apoyar: se agota la espera
  assert.equal(sinReapoyar.codigo, SALIDA.RETIRADA);
  assert.deepEqual([...s.concesiones.values()].map((k) => k.estado), ["anulada"], "la concesión no queda abierta");
  assert.equal(s.etiquetas.get(hex(e.uid)).estado, "en_provision", "y la etiqueta sigue en provisión, para reanudar");
  assert.ok(sinReapoyar.lineas.some((l) => l.resultado === "error" && l.modo === "remoto"));
  const otra = await ejecutar(placa(), { servidor: s, etiquetas: [e] });
  assert.equal(otra.codigo, SALIDA.OK, otra.texto);
  assert.equal(s.etiquetas.get(hex(e.uid)).estado, "activa");
});

test("remoto: «verificar» consulta al servidor y no necesita ninguna clave", async () => {
  const s = nuevoServidor();
  const e = new Ntag424Simulada({ uid: UID(1) });
  assert.equal((await ejecutar(placa(), { servidor: s, etiquetas: [e] })).codigo, SALIDA.OK);
  const v = await ejecutar(["verificar", ...baseArgs()], { servidor: s, etiquetas: [e] });
  assert.equal(v.codigo, SALIDA.OK, v.texto);
  assert.match(v.salida, /el servidor reconoce la etiqueta: activa/);
  const ajena = new Ntag424Simulada({ uid: UID(2) });
  const otro = nuevoServidor();
  assert.equal((await ejecutar(placa(), { servidor: otro, etiquetas: [ajena] })).codigo, SALIDA.OK);
  const x = await ejecutar(["verificar", ...baseArgs()], { servidor: s, etiquetas: [ajena] }); // etiqueta de otro servidor
  assert.equal(x.codigo, SALIDA.PROTOCOLO);
  assert.match(x.salida, /NO acepta/);
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// 4. Opciones
// ---------------------------------------------------------------------------------------------------------------------------------------

test("las opciones del modo remoto se validan antes de pedir ninguna contraseña", async () => {
  const s = nuevoServidor();
  const casos = [
    [["provisionar", ...baseArgs(["--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede, "--base", "https://x.example/n"])], "opcion_no_admitida_en_remoto"],
    [["provisionar", ...baseArgs(["--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede, "--epoca", "2"])], "opcion_no_admitida_en_remoto"],
    [["provisionar", ...baseArgs(["--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede, "--epoca-anterior", "1"])], "opcion_no_admitida_en_remoto"],
    [["provisionar", ...baseArgs(["--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede, "--ref", IDS_DE_PRUEBA.sede])], "opcion_no_admitida_en_remoto"],
    [["provisionar", ...baseArgs(["--sede", IDS_DE_PRUEBA.sede])], "tipo_ausente"],
    [["provisionar", ...baseArgs(["--tipo", "otra"])], "tipo_ausente"],
    [["provisionar", ...baseArgs(["--tipo", "placa"])], "sede_ausente"],
    [["provisionar", ...baseArgs(["--tipo", "placa", "--sede", "no-es-un-id"])], "id_no_valido"],
    [["provisionar", ...baseArgs(["--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede, "--trabajador", IDS_DE_PRUEBA.persona])], "opciones_incompatibles"],
    [["provisionar", ...baseArgs(["--tipo", "tarjeta"])], "trabajador_ausente"],
    [["provisionar", ...baseArgs(["--tipo", "tarjeta", "--trabajador", IDS_DE_PRUEBA.persona, "--sede", IDS_DE_PRUEBA.sede])], "opciones_incompatibles"],
    [["provisionar", ...baseArgs(["--tipo", "tarjeta", "--trabajador", IDS_DE_PRUEBA.persona, "--cuantas", "2"])], "varias_no_admitidas"],
    [["provisionar", ...baseArgs(["--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede, "--sustituye", IDS_DE_PRUEBA.persona, "--cuantas", "2"])], "varias_no_admitidas"],
    [["provisionar", ...baseArgs(["--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede, "--simulado", "--simular", "ya-provisionada"])], "escenario_no_disponible_en_remoto"],
    [["verificar", ...baseArgs(["--tipo", "placa"])], "opcion_no_admitida_en_verificar"],
    [["detectar", "--remoto"], "remoto_no_aplica"],
    [["provisionar", "--remoto", "--clave-api", CLAVE_API, "--correo", CORREO, "--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede], "servidor_ausente"],
    [["provisionar", "--remoto", "--servidor", SERVIDOR, "--clave-api", CLAVE_API, "--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede], "correo_ausente"],
    [["provisionar", "--remoto", "--servidor", "http://proyecto.example", "--clave-api", CLAVE_API, "--correo", CORREO, "--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede], "servidor_sin_tls"],
    [["provisionar", "--remoto", "--servidor", SERVIDOR, "--correo", CORREO, "--tipo", "placa", "--sede", IDS_DE_PRUEBA.sede], "clave_api_ausente"],
    [["provisionar", "--tipo", "placa", "--base", "https://x.example/n"], "solo_con_remoto"],
    [["provisionar", "--servidor", SERVIDOR, "--base", "https://x.example/n"], "solo_con_remoto"],
    [["provisionar", "--reprovisionar", "--base", "https://x.example/n"], "solo_con_remoto"],
  ];
  for (const [argv, codigo] of casos) {
    const r = await ejecutar(argv, { servidor: s, etiquetas: [new Ntag424Simulada()] });
    assert.equal(r.codigo, SALIDA.USO, `${argv.slice(0, 6).join(" ")} → ${r.errores}`);
    assert.match(r.errores, new RegExp(`ERROR \\(${codigo}\\)`), argv.join(" "));
    assert.equal(r.preguntas.length, 0, "no se pidió ninguna contraseña por un error de uso");
    assert.equal(s.llamadas.length, 0);
  }
});

test("la contraseña, el código y los tokens no se aceptan por línea de órdenes", async () => {
  for (const flag of ["--contrasena", "--contraseña", "--password", "--codigo", "--totp", "--token"]) {
    for (const forma of [[flag, "x"], [`${flag}=x`]]) {
      const r = await ejecutar(placa(forma), { servidor: nuevoServidor() });
      assert.equal(r.codigo, SALIDA.USO, flag);
      assert.match(r.errores, /ERROR \(secreto_por_linea\)/);
      assert.ok(!r.texto.includes("=x"), "no repite lo que se escribió");
    }
  }
});

test("sin terminal interactiva no se pide la contraseña", async () => {
  await assert.rejects(() => pedirPorTerminal({ texto: "Contraseña: ", secreto: true }, { entrada: { isTTY: false }, salida: { write() {} } }), (e) => e instanceof ErrorUso && e.codigo === "sin_terminal");
  const r = await ejecutar(placa(), { servidor: nuevoServidor(), etiquetas: [new Ntag424Simulada({ uid: UID(1) })], pedir: (p) => pedirPorTerminal(p, { entrada: { isTTY: false }, salida: { write() {} } }) });
  assert.equal(r.codigo, SALIDA.USO);
  assert.match(r.errores, /ERROR \(sin_terminal\)/);
});

test("la ayuda describe el modo remoto y el código de salida 6", async () => {
  const r = await ejecutar(["ayuda"]);
  assert.equal(r.codigo, SALIDA.OK);
  assert.match(r.salida, /Modo remoto \(--remoto\)/);
  assert.match(r.salida, /--reprovisionar/);
  assert.match(r.salida, /6 el servidor no atendió la orden/);
  assert.ok(!r.salida.includes("OPS_SDM_MAESTRA") || /sin clave maestra/i.test(r.salida));
});

test("el modo local sigue exigiendo la clave maestra y rechaza las opciones del remoto", async () => {
  const r = await ejecutar(["provisionar", "--base", "https://placa.opskron.invalid/n"], { etiquetas: [new Ntag424Simulada()], entorno: {} });
  assert.equal(r.codigo, SALIDA.USO);
  assert.match(r.errores, /ERROR \(maestra_ausente\)/);
});
