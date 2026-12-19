#!/usr/bin/env node
// Recorrido de la provisión remota de etiquetas NFC contra el entorno local (scripts/entorno-local.sh arriba): la base REAL con todas las
// migraciones, PostgREST real, el Auth simulado con segundo factor TOTP y la función de borde «fichaje-nfc» con su lógica real (servidor simulado,
// scripts/e2e/funcion-fichaje-nfc.mjs) llamando a la base como el rol ops_borde. La herramienta es la REAL (scripts/nfc/provision/cli.mjs, en
// proceso, con su modo --remoto) y habla con el servidor por HTTP; solo se simulan las etiquetas (a nivel de APDU, con scripts/nfc/provision/tarjeta-simulada.mjs)
// y el lector. Lo que NO se comprueba: el chip real, el lector USB, Supabase alojado ni el despliegue bajo Deno.
//
// Qué recorre, con la empresa «Empresa Piloto Simulada» (A) y «Otra Empresa Simulada» (B):
//   1. Una cuenta sin habilitación no obtiene nada; el administrador la habilita con segundo factor y entonces provisiona varias placas y una tarjeta.
//   2. Lo que graba cada etiqueta lo decide el servidor (clave maestra solo en la base, dirección e identificador); el servidor verifica y activa.
//   3. Una etiqueta ya registrada no se vuelve a preparar sin pedirlo; reprovisionar abre la época siguiente e invalida las lecturas anteriores.
//   4. Una concesión da las claves una sola vez por etapa y solo para su UID; el cuarto intento abierto choca con el límite de ritmo (HTTP 429).
//   5. Sin sesión, con sesión sin segundo factor, con la habilitación revocada o desde otra empresa, el servidor no entrega nada.
//   6. Quién provisionó qué y cuándo queda en la cadena de auditoría y en la consola; ninguna clave queda en ninguna tabla, salida, registro ni log.
// Datos sintéticos. Salida: una línea PASA o FALLA por comprobación. Se lanza una vez por base: para repetirlo, scripts/entorno-local.sh arriba.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TOTP_ADMIN_A, totp } from "../e2e/totp.mjs";
import { deHex, hex, kMeta, kPlaca, verificarMensaje } from "../../supabase/functions/_shared/sdm.ts";
import { main } from "../nfc/provision/cli.mjs";
import { Ntag424 } from "../nfc/provision/ntag424.mjs";
import { sdmDeUrl, urlDeNdef } from "../nfc/provision/ndef.mjs";
import { LectorSimulado, Ntag424Simulada, SistemaLectoresSimulado } from "../nfc/provision/tarjeta-simulada.mjs";

const API = process.env.E2E_API ?? "http://127.0.0.1:54321";
const LOG_SERVIDOR = process.env.E2E_LOG ?? "/tmp/opskron-entorno/servidor.log";
const ANON = readFileSync(LOG_SERVIDOR, "utf8").match(/CLAVE_ANONIMA=(\S+)/)?.[1] ?? "";
const CLAVE = "Prueba-2026!";
const PSQL = "/usr/lib/postgresql/16/bin/psql";
const PG = process.env.E2E_PG_PORT ?? "55432";
const DB = process.env.E2E_DB ?? "app_ops";
const KEK = "00".repeat(32);
const URL_BASE = process.env.E2E_NFC_URL_BASE ?? "https://placa.opskron.example/n";

const sql = (c) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", PG, "-U", "postgres", "-d", DB, "-c", c], { encoding: "utf8" }).trim();
let fallos = 0;
let comprobaciones = 0;
function ok(cond, texto) {
  comprobaciones++;
  if (!cond) fallos++;
  console.log(`${cond ? "PASA " : "FALLA"} ${texto}`);
}
if (!ANON) {
  console.error("No encuentro CLAVE_ANONIMA en el registro del servidor simulado. ¿Está en marcha scripts/entorno-local.sh arriba?");
  process.exit(2);
}

const A = "(select id from core.tenant where nombre = 'Empresa Piloto Simulada')";
const B = "(select id from core.tenant where nombre = 'Otra Empresa Simulada')";
const TENANT_A = sql(`select ${A}`);
const TENANT_B = sql(`select ${B}`);
const SEDE_A = sql(`select id from core.sede where tenant_id = ${A} order by nombre limit 1`);
const SEDE_B = sql(`select id from core.sede where tenant_id = ${B} limit 1`);
const TRABAJADORES = sql(`select worker_ref from core.trabajador where tenant_id = ${A} and estado <> 'baja' order by worker_ref limit 3`).split("\n");
const UID = (n, t = "f1") => `04${t}0000000${String(n).padStart(3, "0")}`.slice(0, 14);

// ---- Cuentas y sesiones -------------------------------------------------------------------------------------------------------------
const json = async (r) => r.json().catch(() => null);
async function acceso(correo, contrasena = CLAVE) {
  const r = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "content-type": "application/json" }, body: JSON.stringify({ email: correo, password: contrasena }) });
  return json(r);
}
async function segundoFactor(sesion, secreto) {
  const f = sesion.user.factors.find((x) => x.status === "verified");
  const h = { apikey: ANON, authorization: `Bearer ${sesion.access_token}`, "content-type": "application/json" };
  const reto = await json(await fetch(`${API}/auth/v1/factors/${f.id}/challenge`, { method: "POST", headers: h, body: "{}" }));
  return json(await fetch(`${API}/auth/v1/factors/${f.id}/verify`, { method: "POST", headers: h, body: JSON.stringify({ challenge_id: reto.id, code: totp(secreto) }) }));
}
/** Da de alta un factor TOTP en una cuenta que no lo tiene (como hace la pantalla de seguridad) y devuelve su secreto. */
async function altaTotp(correo) {
  const s = await acceso(correo);
  const h = { apikey: ANON, authorization: `Bearer ${s.access_token}`, "content-type": "application/json" };
  const f = await json(await fetch(`${API}/auth/v1/factors`, { method: "POST", headers: h, body: JSON.stringify({ factor_type: "totp", friendly_name: "Aplicación" }) }));
  const reto = await json(await fetch(`${API}/auth/v1/factors/${f.id}/challenge`, { method: "POST", headers: h, body: "{}" }));
  const v = await fetch(`${API}/auth/v1/factors/${f.id}/verify`, { method: "POST", headers: h, body: JSON.stringify({ challenge_id: reto.id, code: totp(f.totp.secret) }) });
  if (v.status !== 200) throw new Error(`no se pudo dar de alta el segundo factor de ${correo}`);
  return f.totp.secret;
}
const rpc = async (nombre, args, token) => {
  const r = await fetch(`${API}/rest/v1/rpc/${nombre}`, { method: "POST", headers: { apikey: ANON, authorization: `Bearer ${token}`, "content-type": "application/json", "accept-profile": "api", "content-profile": "api" }, body: JSON.stringify(args) });
  return { status: r.status, datos: await json(r) };
};
const provisionHttp = async (ruta, cuerpo, token, extra = {}) => {
  const r = await fetch(`${API}/functions/v1/fichaje-nfc/provision/${ruta}`, { method: "POST", headers: { apikey: ANON, authorization: `Bearer ${token ?? ANON}`, "content-type": "application/json", ...extra }, body: JSON.stringify(cuerpo) });
  return { status: r.status, cuerpo: await json(r), cabeceras: r.headers };
};

// ---- La herramienta, en proceso, con etiquetas simuladas -----------------------------------------------------------------------------
const salidas = []; // todo lo que la herramienta escribió, para buscar claves en ello
const registros = []; // y sus archivos de registro
async function herramienta(argv, { correo, secreto, etiquetas = [], reapoyar = false }) {
  const dir = mkdtempSync(join(tmpdir(), "ops-prov-remota-"));
  const registro = join(dir, "registro.jsonl");
  const sal = [];
  const err = [];
  const lector = new LectorSimulado("Lector sin contacto (simulado)", { etiquetas, reapoyar });
  const codigo = await main([...argv, "--servidor", API, "--clave-api", ANON, "--correo", correo, "--registro", registro, "--espera", "2"], {
    entorno: {},
    salida: (t) => sal.push(t),
    errores: (t) => err.push(t),
    abrirPcsc: async () => new SistemaLectoresSimulado([lector]),
    pedir: async (p) => (p.secreto ? CLAVE : totp(secreto)),
  });
  const archivo = existsSync(registro) ? readFileSync(registro, "utf8") : "";
  rmSync(dir, { recursive: true, force: true });
  salidas.push(sal.join(""), err.join(""));
  registros.push(archivo);
  return { codigo, salida: sal.join(""), errores: err.join(""), texto: sal.join("") + err.join(""), lineas: archivo.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) };
}
const placa = (sede, extra = []) => ["provisionar", "--remoto", "--tipo", "placa", "--sede", sede, ...extra];
const tarjeta = (trabajador, extra = []) => ["provisionar", "--remoto", "--tipo", "tarjeta", "--trabajador", trabajador, ...extra];
const nueva = (uid) => new Ntag424Simulada({ uid: deHex(uid) });

/** La clave maestra de una empresa, leída de la base como lo haría el servicio de confianza (solo para comprobar). */
const maestraDe = (tenant) => sql(`begin; select set_config('ops.kek_sdm', '${KEK}', true) is null; select 'M:' || encode(dispositivos.maestra('${tenant}'::uuid, 1), 'hex'); commit;`).split("\n").find((x) => x.startsWith("M:")).slice(2);
const verificarEnBase = (tenant, sdm) => sql(`begin; select set_config('ops.kek_sdm', '${KEK}', true) is null; select 'V:' || resultado || '|' || coalesce(o_contador::text, '') || '|' || coalesce(o_epoca::text, '') from dispositivos.verificar_sdm('${tenant}'::uuid, '${sdm}'); commit;`).split("\n").find((x) => x.startsWith("V:")).slice(2).split("|");
async function lectura(etiqueta) {
  etiqueta.acercar();
  const nt = new Ntag424(etiqueta);
  await nt.seleccionarAplicacion();
  const url = urlDeNdef(await nt.leerFicheroNdef());
  return { url, sdm: sdmDeUrl(url) };
}

// =====================================================================================================
console.log("Provisión remota de etiquetas NFC contra el entorno local\n");

// ---- Preparación: módulo contratado y segundo factor de las cuentas -------------------------------------------------------------------
sql(`insert into core.modulo_tenant (tenant_id, modulo, activo) select t, 'placas_nfc', true from (values (${A}), (${B})) x(t) on conflict (tenant_id, modulo) do update set activo = true`);
const SECRETO_INSTALADOR = await altaTotp("supervisor@piloto.test");
const SECRETO_OTRA = await altaTotp("admin@otra.test");
const adminA = await segundoFactor(await acceso("admin@piloto.test"), TOTP_ADMIN_A);
const adminB = await segundoFactor(await acceso("admin@otra.test"), SECRETO_OTRA);
const sinMfa = await acceso("supervisor@piloto.test");
ok(adminA?.access_token && adminB?.access_token && sinMfa?.access_token, "las sesiones de prueba se abren: dos administradores con segundo factor y un instalador sin él todavía");
ok(sql(`select count(*) from dispositivos.placa`) === "0", "la base parte sin ninguna etiqueta");

// ---- 1. Sin habilitación no hay nada -----------------------------------------------------------------------------------------------------
const e0 = nueva(UID(1));
let r = await herramienta(placa(SEDE_A), { correo: "supervisor@piloto.test", secreto: SECRETO_INSTALADOR, etiquetas: [e0] });
ok(r.codigo === 6 && /ERROR \(sin_permiso\)/.test(r.errores), "un supervisor sin habilitación de instalador no obtiene ninguna concesión (código 6, sin_permiso)");
ok(e0.versionesClave.every((v) => v === 0), "y la etiqueta de fábrica queda intacta");
ok(sql("select count(*) from dispositivos.placa") === "0" && sql("select count(*) from dispositivos.concesion_provision") === "0", "ni se registró etiqueta ni se emitió concesión");
ok(sql(`select count(*) from dispositivos.provision_rechazo where tenant_id = ${A} and motivo = 'sin_permiso'`) === "1", "el rechazo queda anotado con su motivo");

// ---- El administrador habilita ---------------------------------------------------------------------------------------------------------
const idSupervisor = sql("select id from auth.users where email = 'supervisor@piloto.test'");
let h = await rpc("instalador_habilitar", { p_user: idSupervisor, p_horas: 48, p_motivo: "Instalación de la sede Centro" }, sinMfa.access_token);
ok(h.status >= 400, "una cuenta sin segundo factor ni rol de administrador no puede habilitar a nadie");
h = await rpc("instalador_habilitar", { p_user: idSupervisor, p_horas: 48, p_motivo: "Instalación de la sede Centro" }, adminA.access_token);
ok(h.status === 200 && h.datos?.estado === "activa", "el administrador con segundo factor habilita al supervisor 48 horas");
const habilitacion = h.datos?.id;

// ---- 2. Cuatro placas seguidas y una tarjeta ---------------------------------------------------------------------------------------------
const placas = [10, 11, 12, 13].map((n) => nueva(UID(n)));
r = await herramienta(placa(SEDE_A, ["--cuantas", "4", "--nombre", "Entrada", "--lote", "L-REMOTO", "--operario", "Instalador de prueba"]), { correo: "supervisor@piloto.test", secreto: SECRETO_INSTALADOR, etiquetas: placas });
ok(r.codigo === 0, `el instalador habilitado provisiona cuatro placas seguidas sin clave maestra en su ordenador (salida ${r.codigo})`);
if (r.codigo !== 0) console.log(r.texto);
ok(r.salida.match(/El servidor la ha activado/g)?.length === 4, "el servidor activa cada una al verificar su mensaje");
ok(sql(`select count(*) from dispositivos.placa where tenant_id = ${A} and estado = 'activa' and tipo = 'placa' and epoca = 1`) === "4", "las cuatro quedan activas, época 1, en la empresa A");
ok(sql(`select string_agg(nombre, ',' order by nombre) from dispositivos.placa where tenant_id = ${A}`) === "Entrada 1,Entrada 2,Entrada 3,Entrada 4", "con los nombres numerados que pidió");
ok(sql(`select count(*) from dispositivos.placa where tenant_id = ${A} and sede_id = '${SEDE_A}'`) === "4", "todas en la sede indicada");
ok(sql(`select count(*) from dispositivos.lectura_placa where tenant_id = ${A} and resultado = 'provision' and contador = 1`) === "4", "la lectura de provisión queda como contador visto");
ok(sql(`select count(*) from dispositivos.concesion_provision where tenant_id = ${A} and estado = 'confirmada' and via = 'instalador' and habilitacion_id = '${habilitacion}'`) === "4", "cuatro concesiones confirmadas, atadas a la habilitación del instalador");
ok(sql(`select count(*) from dispositivos.concesion_provision where nuevas_entregadas_en is not null and anteriores_entregadas_en is null`) === "4", "con las claves nuevas entregadas una vez y ninguna anterior (primera época)");
const MAESTRA_A = deHex(maestraDe(TENANT_A));
let todasBien = true;
let todasConDireccion = true;
for (const e of placas) {
  const claves = await Promise.all([0, 1, 2, 3, 4].map(async (n) => hex(await kPlaca(MAESTRA_A, e.uid, 1, n))));
  todasBien &&= claves.every((k, n) => k === hex(e.claves[n])) && e.versionesClave.every((v) => v === 1);
  const l = await lectura(e);
  const id = sql(`select id from dispositivos.placa where uid = decode('${hex(e.uid)}', 'hex')`);
  todasConDireccion &&= l.url.startsWith(`${URL_BASE}/${id}?e=`);
}
ok(todasBien, "cada etiqueta lleva las claves que la base deriva de la clave maestra de A para su UID y su época (versión de clave 1)");
ok(todasConDireccion, "y la dirección y el identificador grabados son los que fijó el servidor");
const lec = await lectura(placas[0]);
const v1 = verificarEnBase(TENANT_A, lec.sdm);
ok(v1[0] === "valido" && Number(v1[1]) > 1, `la siguiente lectura de una placa ya es válida para fichar en la base (contador ${v1[1]})`);
ok(verificarEnBase(TENANT_B, lec.sdm)[0] === "mac_invalido", "y no vale en la empresa B");
const guardada = await lectura(placas[1]); // se guarda para la prueba de la época

// Tarjeta de una persona
const t1 = nueva(UID(20));
r = await herramienta(tarjeta(TRABAJADORES[0]), { correo: "supervisor@piloto.test", secreto: SECRETO_INSTALADOR, etiquetas: [t1] });
ok(r.codigo === 0, `la misma cuenta provisiona la tarjeta de una persona (salida ${r.codigo})`);
ok(sql(`select count(*) from dispositivos.placa p join core.trabajador w on w.id = p.trabajador_id where p.uid = decode('${UID(20)}', 'hex') and p.tipo = 'tarjeta' and p.estado = 'activa' and w.worker_ref = '${TRABAJADORES[0]}'`) === "1", "queda a nombre de esa persona y activa");
const t2 = nueva(UID(21));
r = await herramienta(tarjeta(TRABAJADORES[0]), { correo: "supervisor@piloto.test", secreto: SECRETO_INSTALADOR, etiquetas: [t2] });
ok(r.codigo === 6 && /ya_tiene_tarjeta/.test(r.errores) && t2.versionesClave.every((v) => v === 0), "una persona no recibe una segunda tarjeta viva: el servidor la rechaza y la etiqueta queda de fábrica");
const rep = nueva(UID(22));
r = await herramienta(placa(SEDE_A, ["--reserva"]), { correo: "supervisor@piloto.test", secreto: SECRETO_INSTALADOR, etiquetas: [rep] });
ok(r.codigo === 0 && sql(`select estado from dispositivos.placa where uid = decode('${UID(22)}', 'hex')`) === "reserva", "una etiqueta de repuesto queda «en reserva»");
ok(verificarEnBase(TENANT_A, (await lectura(rep)).sdm)[0] === "placa_en_reserva", "y la base la rechaza para fichar hasta que se active");

// ---- 3. Etiqueta ya registrada y reprovisión ------------------------------------------------------------------------------------------
r = await herramienta(placa(SEDE_A), { correo: "supervisor@piloto.test", secreto: SECRETO_INSTALADOR, etiquetas: [placas[1]] });
ok(r.codigo === 6 && /--reprovisionar/.test(r.errores), "volver a provisionar una placa activa se rechaza y explica cómo hacerlo a propósito");
ok(placas[1].versionesClave.every((v) => v === 1), "y la etiqueta no se tocó");
// Revisión de seguridad del 19-12-2026 (A-1): un instalador habilitado, aunque pida --reprovisionar, no puede reprovisionar una placa activa.
r = await herramienta(placa(SEDE_A, ["--reprovisionar"]), { correo: "supervisor@piloto.test", secreto: SECRETO_INSTALADOR, etiquetas: [placas[1]] });
ok(r.codigo === 6 && /reprovision_solo_administrador/.test(r.errores), "un instalador no reprovisiona una placa activa ni con --reprovisionar (reprovision_solo_administrador)");
ok(placas[1].versionesClave.every((v) => v === 1) && sql(`select epoca || '/' || estado from dispositivos.placa where uid = decode('${UID(11)}', 'hex')`) === "1/activa", "y la etiqueta y su época quedan intactas");
r = await herramienta(placa(SEDE_A, ["--reprovisionar"]), { correo: "admin@piloto.test", secreto: TOTP_ADMIN_A, etiquetas: [placas[1]] });
ok(r.codigo === 0, `el administrador con segundo factor sí: con --reprovisionar pasa a la época siguiente (salida ${r.codigo})`);
if (r.codigo !== 0) console.log(r.texto);
ok(sql(`select epoca || '/' || estado from dispositivos.placa where uid = decode('${UID(11)}', 'hex')`) === "2/activa", "la base la tiene en la época 2 y activa");
ok(placas[1].versionesClave.every((v) => v === 2), "y la etiqueta lleva la versión de clave 2");
ok(sql(`select count(*) from dispositivos.concesion_provision where placa_id = (select id from dispositivos.placa where uid = decode('${UID(11)}', 'hex')) and anteriores_entregadas_en is not null and nuevas_entregadas_en is not null and reprovision`) === "1",
  "la reprovisión pidió las dos etapas, una vez cada una");
ok(["epoca_antigua", "mac_invalido"].includes(verificarEnBase(TENANT_A, guardada.sdm)[0]), "una lectura hecha antes de reprovisionar ya no vale");
const lec2 = await lectura(placas[1]);
const v2 = verificarEnBase(TENANT_A, lec2.sdm);
ok(v2[0] === "valido" && v2[2] === "2", "y una lectura nueva vale con la época 2");

// ---- 4. Una vez por etapa, solo para su UID, y el límite de ritmo ----------------------------------------------------------------------
const tok = (await segundoFactor(await acceso("supervisor@piloto.test"), SECRETO_INSTALADOR)).access_token;
const s1 = await provisionHttp("solicitar", { uid: UID(30), tipo: "placa", sede_id: SEDE_A }, tok);
ok(s1.status === 200 && s1.cuerpo?.estado === "concedida" && !("claves" in s1.cuerpo), "una concesión no lleva claves");
ok(/no-store/.test(s1.cabeceras.get("cache-control") ?? ""), "y la respuesta prohíbe guardarla en caché");
const k1 = await provisionHttp("claves", { concesion: s1.cuerpo.concesion_id, uid: UID(31), etapa: "nuevas" }, tok);
ok(k1.cuerpo?.motivo === "uid_no_coincide", "las claves no se entregan para otro UID que el de la concesión");
const k2 = await provisionHttp("claves", { concesion: s1.cuerpo.concesion_id, uid: UID(30), etapa: "nuevas" }, tok);
ok(k2.status === 200 && k2.cuerpo?.claves?.length === 5 && /no-store/.test(k2.cabeceras.get("cache-control") ?? ""), "con su UID se entregan las cinco claves, sin caché");
const clavesEntregadas = k2.cuerpo?.claves ?? [];
const k3 = await provisionHttp("claves", { concesion: s1.cuerpo.concesion_id, uid: UID(30), etapa: "nuevas" }, tok);
ok(k3.cuerpo?.motivo === "etapa_ya_entregada", "la misma etapa no se entrega dos veces");
const k4 = await provisionHttp("claves", { concesion: s1.cuerpo.concesion_id, uid: UID(30), etapa: "anteriores" }, tok);
ok(k4.cuerpo?.motivo === "etapa_no_necesaria", "ni existe una etapa anterior en la primera época");
const tokAdmin = adminA.access_token;
const k5 = await provisionHttp("claves", { concesion: s1.cuerpo.concesion_id, uid: UID(30), etapa: "nuevas" }, tokAdmin);
ok(k5.cuerpo?.motivo === "concesion_desconocida", "otra cuenta, aunque sea la administradora de la misma empresa, no usa una concesión ajena");
const k6 = await provisionHttp("claves", { concesion: s1.cuerpo.concesion_id, uid: UID(30), etapa: "nuevas" }, adminB.access_token);
ok(k6.cuerpo?.motivo === "concesion_desconocida", "ni la administradora de otra empresa");
const s2 = await provisionHttp("solicitar", { uid: UID(32), tipo: "placa", sede_id: SEDE_A }, tok);
const s3 = await provisionHttp("solicitar", { uid: UID(33), tipo: "placa", sede_id: SEDE_A }, tok);
const s4 = await provisionHttp("solicitar", { uid: UID(34), tipo: "placa", sede_id: SEDE_A }, tok);
ok(s2.status === 200 && s3.status === 200, "con dos más, el instalador tiene tres concesiones abiertas");
ok(s4.status === 429 && s4.cuerpo?.motivo === "demasiadas_concesiones_abiertas" && Number(s4.cabeceras.get("retry-after")) > 0, "la cuarta se rechaza con HTTP 429 y el tiempo de espera");
ok(sql(`select count(*) from dispositivos.placa where uid = decode('${UID(34)}', 'hex')`) === "0", "y no deja una etiqueta a medias");
for (const s of [s1, s2, s3]) await provisionHttp("anular", { concesion: s.cuerpo.concesion_id, motivo: "otro" }, tok);
ok(sql(`select count(*) from dispositivos.concesion_provision where estado = 'emitida'`) === "0", "anular cierra las concesiones abiertas");
const k7 = await provisionHttp("claves", { concesion: s1.cuerpo.concesion_id, uid: UID(30), etapa: "nuevas" }, tok);
ok(k7.cuerpo?.motivo === "concesion_cerrada", "una concesión anulada ya no da claves");

// ---- 5. Sin sesión, sin segundo factor, otra empresa, habilitación revocada -------------------------------------------------------
const sinSesion = await provisionHttp("solicitar", { uid: UID(40), tipo: "placa", sede_id: SEDE_A }, null);
ok(sinSesion.status === 401, "con la clave pública y sin sesión de persona, 401");
const sinFactor = await provisionHttp("solicitar", { uid: UID(40), tipo: "placa", sede_id: SEDE_A }, sinMfa.access_token);
ok(sinFactor.cuerpo?.motivo === "pide_segundo_factor", "con una sesión sin segundo factor, el servidor lo pide");
const sinTls = await provisionHttp("solicitar", { uid: UID(40), tipo: "placa", sede_id: SEDE_A }, tok, { "x-forwarded-proto": "http" });
ok(sinTls.status === 400 && sinTls.cuerpo?.motivo === "tls_requerido", "una petición que llega por http (según la pasarela) se rechaza");
const grande = await fetch(`${API}/functions/v1/fichaje-nfc/provision/solicitar`, { method: "POST", headers: { apikey: ANON, authorization: `Bearer ${tok}`, "content-type": "application/json" }, body: JSON.stringify({ uid: UID(40), nombre: "x".repeat(5000) }) });
ok(grande.status === 413, "un cuerpo de más de 4 KB se rechaza");
// Otra empresa: ni un UID de A ni la sede de A
r = await herramienta(placa(SEDE_B), { correo: "admin@otra.test", secreto: SECRETO_OTRA, etiquetas: [nueva(UID(10))] });
ok(r.codigo === 6 && /uid_no_registrable/.test(r.errores), "el administrador de B no provisiona una etiqueta que ya es de A (mismo mensaje que si no se pudiera registrar)");
r = await herramienta(placa(SEDE_A), { correo: "admin@otra.test", secreto: SECRETO_OTRA, etiquetas: [nueva(UID(50))] });
ok(r.codigo === 6 && /sede_no_valida/.test(r.errores) && sql("select count(*) from dispositivos.placa where uid = decode('" + UID(50) + "', 'hex')") === "0", "ni con una sede de A");
const eB2 = nueva(UID(51));
r = await herramienta(placa(SEDE_B), { correo: "admin@otra.test", secreto: SECRETO_OTRA, etiquetas: [eB2] });
ok(r.codigo === 0 && sql(`select tenant_id from dispositivos.placa where uid = decode('${UID(51)}', 'hex')`) === TENANT_B, "B provisiona la suya, con su propia clave maestra");
const MAESTRA_B = deHex(maestraDe(TENANT_B));
ok(hex(MAESTRA_A) !== hex(MAESTRA_B), "que es otra: las claves de una etiqueta de A no sirven en B");
ok((await verificarMensaje((await lectura(eB2)).sdm, await kMeta(MAESTRA_A), (uid) => kPlaca(MAESTRA_A, uid, 1, 2))).valido === false, "y su mensaje no verifica con la maestra de A");
// El administrador, con su propia sesión, provisiona sin habilitación
const eAdm = nueva(UID(52));
r = await herramienta(placa(SEDE_A), { correo: "admin@piloto.test", secreto: TOTP_ADMIN_A, etiquetas: [eAdm] });
ok(r.codigo === 0 && sql(`select via from dispositivos.concesion_provision where uid = decode('${UID(52)}', 'hex')`) === "administrador", "el administrador con segundo factor provisiona sin habilitación, y queda como tal");
// Revocar la habilitación corta al instante
const abierta = await provisionHttp("solicitar", { uid: UID(53), tipo: "placa", sede_id: SEDE_A }, tok);
const rev = await rpc("instalador_revocar", { p_id: habilitacion, p_motivo: "Termina la instalación" }, adminA.access_token);
ok(rev.status === 200 && rev.datos?.estado === "revocada" && rev.datos?.concesiones_anuladas === 1, "el administrador revoca la habilitación y se anula la concesión que tenía abierta");
const trasRevocar = await provisionHttp("claves", { concesion: abierta.cuerpo.concesion_id, uid: UID(53), etapa: "nuevas" }, tok);
ok(trasRevocar.cuerpo?.motivo === "sin_permiso", "con la habilitación revocada, el servidor ya no entrega claves");
const eRev = nueva(UID(54));
r = await herramienta(placa(SEDE_A), { correo: "supervisor@piloto.test", secreto: SECRETO_INSTALADOR, etiquetas: [eRev] });
ok(r.codigo === 6 && /sin_permiso/.test(r.errores) && eRev.versionesClave.every((v) => v === 0), "ni una sesión nueva: la herramienta sale con el código 6 y la etiqueta intacta");

// ---- 6. Auditoría, consola y ninguna clave en ningún sitio --------------------------------------------------------------------------
const acc = (a) => Number(sql(`select count(*) from ledger.auditoria_admin where tenant_id = ${A} and accion = '${a}'`));
ok(acc("provision_remota_concedida") >= 8 && acc("provision_remota_claves") >= 8 && acc("provision_remota_confirmada") >= 8, "cada concesión, entrega de claves y confirmación queda en la cadena de auditoría de A");
ok(acc("provision_remota_reprovision") === 1 && acc("habilitar_instalador") === 1 && acc("revocar_instalador") === 1, "también la reprovisión, la habilitación y su revocación");
ok(sql(`select count(*) from ledger.auditoria_admin where tenant_id = ${A} and accion like 'provision_remota%' and actor = '${idSupervisor}'`) === "0", "el autor está seudonimizado: la cuenta no aparece en claro en la cadena");
ok(sql(`select count(distinct actor) from ledger.auditoria_admin where tenant_id = ${A} and accion = 'provision_remota_confirmada'`) === "2", "y se distinguen dos autores: el instalador y el administrador");
const cadena = sql(`select ledger.verificar_auditoria(${A})`);
ok(/"valida"\s*:\s*true|"ok"\s*:\s*true/.test(cadena), "la cadena de auditoría de A sigue siendo íntegra tras todo esto");
const prov = await rpc("provisiones", { p_limite: 200 }, adminA.access_token);
ok(prov.status === 200 && prov.datos.some((x) => x.quien === "supervisor@piloto.test" && x.estado === "confirmada") && prov.datos.some((x) => x.quien === "Administrador"), "la consola del administrador muestra quién provisionó qué y cuándo");
ok(prov.datos.every((x) => !("uid" in x)) && prov.datos.every((x) => /^[0-9a-f]{4}$/.test(x.uid_fin)), "solo con el final del UID");
const inst = await rpc("instaladores", {}, adminA.access_token);
ok(inst.status === 200 && inst.datos.length === 1 && inst.datos[0].estado === "revocada" && inst.datos[0].correo === "supervisor@piloto.test" && inst.datos[0].etiquetas_confirmadas >= 6, "y la lista de instaladores, con su estado y lo que provisionaron");
const provB = await rpc("provisiones", { p_limite: 200 }, adminB.access_token);
ok(provB.status === 200 && provB.datos.length >= 1 && provB.datos.every((x) => x.quien === "Administrador"), "el administrador de B solo ve lo de B");
const sup = await rpc("provisiones", {}, sinMfa.access_token);
ok(sup.status >= 400, "y un supervisor no ve el historial");
// Aislamiento: la API REST solo expone el esquema api; las tablas de concesiones, habilitaciones y etiquetas no se leen por ahí.
const lee = async (tabla, token) => fetch(`${API}/rest/v1/${tabla}?select=id`, { headers: { apikey: ANON, authorization: `Bearer ${token}`, "accept-profile": "dispositivos" } });
const lecturas = await Promise.all(["concesion_provision", "habilitacion_instalador", "provision_rechazo", "placa"].map(async (t) => (await lee(t, adminA.access_token)).status));
ok(lecturas.every((c) => c === 406), "la API REST no expone el esquema dispositivos: concesiones, habilitaciones, rechazos y etiquetas no se leen por ahí (HTTP 406)");
const anonimo = await fetch(`${API}/rest/v1/rpc/provisiones`, { method: "POST", headers: { apikey: ANON, authorization: `Bearer ${ANON}`, "content-type": "application/json", "accept-profile": "api", "content-profile": "api" }, body: "{}" });
ok(anonimo.status >= 400, "y las funciones de consola no se ejecutan con la clave pública sin sesión");

// Búsqueda de claves en todas partes
const claves = new Set(clavesEntregadas);
for (const e of [...placas, t1, rep, eB2, eAdm]) for (const k of e.claves) claves.add(hex(k));
for (const e of [placas[1]]) for (const k of await Promise.all([0, 1, 2, 3, 4].map(async (n) => hex(await kPlaca(MAESTRA_A, e.uid, 1, n))))) claves.add(k);
claves.add(hex(MAESTRA_A));
claves.add(hex(MAESTRA_B));
claves.delete(hex(new Uint8Array(16))); // las de fábrica son públicas y todo ceros
const buscar = (texto) => [...claves].filter((k) => texto.includes(k)).length;
ok(claves.size >= 20, `se buscan ${claves.size} claves distintas (las cinco de cada etiqueta, las de la época 1 de la reprovisionada y las dos maestras)`);
ok(buscar(salidas.join("\n")) === 0, "ninguna clave aparece en lo que la herramienta escribió por pantalla ni en los errores");
ok(buscar(registros.join("\n")) === 0, "ni en sus archivos de registro");
const logServidor = readFileSync(LOG_SERVIDOR, "utf8");
ok(buscar(logServidor) === 0 && !logServidor.includes(CLAVE), "ni en el registro del servidor (ni la contraseña)");
const volcado = sql(`select coalesce(string_agg(to_jsonb(x)::text, E'\\n'), '') from (
    select to_jsonb(c) from dispositivos.concesion_provision c union all select to_jsonb(r) from dispositivos.provision_rechazo r
    union all select to_jsonb(h) from dispositivos.habilitacion_instalador h union all select to_jsonb(p) from dispositivos.placa p
    union all select to_jsonb(l) from dispositivos.lectura_placa l union all select to_jsonb(a) from ledger.auditoria_admin a) x`);
ok(volcado.length > 1000 && buscar(volcado) === 0, "ni en ninguna tabla de la base (concesiones, rechazos, habilitaciones, etiquetas, lecturas y auditoría)");

console.log(`\n${comprobaciones - fallos} de ${comprobaciones} comprobaciones pasan.`);
process.exit(fallos === 0 ? 0 : 1);
