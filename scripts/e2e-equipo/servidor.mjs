#!/usr/bin/env node
// Servidor local del recorrido de EQUIPO. Arranca el servidor simulado compartido (scripts/e2e/servidor-simulado.mjs: Auth
// imitado y PostgREST real) en puertos internos y pone delante un proxy que añade un Realtime IMITADO:
//   /realtime/v1/websocket   protocolo Phoenix 2.0.0 mínimo (phx_join, heartbeat, broadcast, presence, phx_leave) a mano, sin
//                            dependencias. Cada unión a un tema privado se autoriza con la función REAL equipo.topico_permitido
//                            ejecutada con el JWT de la persona. Las difusiones de la base (realtime.send) se leen de
//                            realtime.messages y se reenvían a quien está unido.
// NO es Supabase Realtime. Solo para pruebas con datos sintéticos; el secreto y las claves no protegen nada.
import { createHash, createHmac } from "node:crypto";
import { execFile, execFileSync, spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";

const DB = process.env.E2E_DB ?? "eq_e2e";
const PG = process.env.E2E_PG_PORT ?? "55200";
const PUERTO = Number(process.env.E2E_PUERTO ?? 4001);
const INTERNO = PUERTO + 10;
const PSQL = process.env.E2E_PSQL ?? "/usr/lib/postgresql/16/bin/psql";
const SECRETO = "secreto-de-prueba-local-no-usar-fuera-de-esta-maquina-0123456789abcdef";
const b64u = (b) => Buffer.from(b).toString("base64url");
const ahora = () => Math.floor(Date.now() / 1000);
const firmar = (c) => { const x = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify(c))}`; return `${x}.${createHmac("sha256", SECRETO).update(x).digest("base64url")}`; };
const CLAVE_ANONIMA = firmar({ iss: "supabase-local-simulado", role: "anon", iat: ahora(), exp: ahora() + 10 * 365 * 86400 });
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-upsert, prefer, accept-profile, content-profile, range, accept, x-real-ip", "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS", "access-control-expose-headers": "content-range, content-profile, retry-after" };

function claimsDe(token) {
  const [h, c, f] = (token ?? "").split(".");
  try {
    if (createHmac("sha256", SECRETO).update(`${h}.${c}`).digest("base64url") !== f) return null;
    const x = JSON.parse(Buffer.from(c, "base64url").toString());
    return x.exp < ahora() ? null : x;
  } catch { return null; }
}
const lit = (t) => t.replace(/'/g, "''");
/** ¿Puede esta persona unirse (o escribir) en el tema? Pregunta a la función real de la base con sus claims. */
function permitido(tema, claims, escribe) {
  try {
    const r = execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", PG, "-U", "postgres", "-d", DB, "-v", "ON_ERROR_STOP=1", "-c",
      `begin; set local role authenticated; select set_config('request.jwt.claims', '${lit(JSON.stringify(claims))}', true); select 'R:' || equipo.topico_permitido('${lit(tema)}', ${escribe ? "true" : "false"}); commit`], { encoding: "utf8" });
    return r.includes("R:true");
  } catch { return false; }
}

// ---- WebSocket mínimo (RFC 6455) --------------------------------------------------------------
const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
function enviarTexto(sock, texto) {
  const b = Buffer.from(texto);
  let cab;
  if (b.length < 126) cab = Buffer.from([0x81, b.length]);
  else if (b.length < 65536) { cab = Buffer.alloc(4); cab[0] = 0x81; cab[1] = 126; cab.writeUInt16BE(b.length, 2); }
  else { cab = Buffer.alloc(10); cab[0] = 0x81; cab[1] = 127; cab.writeBigUInt64BE(BigInt(b.length), 2); }
  if (!sock.destroyed) sock.write(Buffer.concat([cab, b]));
}
function leerTramas(estado, trozo, alTexto, alCerrar, sock) {
  estado.buf = Buffer.concat([estado.buf, trozo]);
  for (;;) {
    const b = estado.buf;
    if (b.length < 2) return;
    const op = b[0] & 0x0f;
    let len = b[1] & 0x7f, pos = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); pos = 4; }
    else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); pos = 10; }
    const masc = (b[1] & 0x80) !== 0;
    if (b.length < pos + (masc ? 4 : 0) + len) return;
    const clave = masc ? b.subarray(pos, pos + 4) : null;
    if (masc) pos += 4;
    const datos = Buffer.from(b.subarray(pos, pos + len));
    if (clave) for (let i = 0; i < datos.length; i++) datos[i] ^= clave[i % 4];
    estado.buf = b.subarray(pos + len);
    if (op === 1) alTexto(datos.toString());
    else if (op === 8) { alCerrar(); sock.end(); return; }
    else if (op === 9) sock.write(Buffer.concat([Buffer.from([0x8a, datos.length]), datos]));
  }
}

const conexiones = new Set();   // { sock, claims, temas: Map<tema, {joinRef, clave}> }
const presencia = new Map();    // tema -> Map<clave, metas[]>
let refPres = 1;
const emitir = (c, joinRef, ref, tema, evento, carga) => enviarTexto(c.sock, JSON.stringify([joinRef, ref, tema, evento, carga]));
const sinPrefijo = (t) => t.replace(/^realtime:/, "");
function aTodos(temaDb, evento, carga, excepto = null) {
  for (const c of conexiones) for (const [tema, u] of c.temas) if (sinPrefijo(tema) === temaDb && c !== excepto) emitir(c, u.joinRef, null, tema, evento, carga);
}
function dejar(c, tema) {
  const u = c.temas.get(tema);
  if (!u) return;
  c.temas.delete(tema);
  const m = presencia.get(sinPrefijo(tema));
  if (u.clave && m?.has(u.clave)) {
    const metas = m.get(u.clave);
    const otras = [...conexiones].some((x) => x !== c && [...x.temas].some(([t, y]) => sinPrefijo(t) === sinPrefijo(tema) && y.clave === u.clave));
    if (!otras) { m.delete(u.clave); aTodos(sinPrefijo(tema), "presence_diff", { joins: {}, leaves: { [u.clave]: { metas } } }); }
  }
}

function alMensaje(c, texto) {
  let msg;
  try { msg = JSON.parse(texto); } catch { return; }
  const [joinRef, ref, tema, evento, carga] = msg;
  const responder = (estado, respuesta = {}) => emitir(c, joinRef, ref, tema, "phx_reply", { status: estado, response: respuesta });
  if (tema === "phoenix") return emitir(c, null, ref, "phoenix", "phx_reply", { status: "ok", response: {} });
  const db = sinPrefijo(tema);
  if (evento === "phx_join") {
    const claims = claimsDe(carga?.access_token ?? c.token) ?? c.claims;
    if (!claims?.sub) return responder("error", { reason: "Token no válido" });
    c.claims = claims;
    if (carga?.config?.private && !permitido(db, claims, false)) return responder("error", { reason: "Unauthorized: no puedes unirte a este tema" });
    const clave = carga?.config?.presence?.key || null;
    c.temas.set(tema, { joinRef, clave, escribe: carga?.config?.private ? permitido(db, claims, true) : true });
    responder("ok", { postgres_changes: [] });
    const estado = {};
    for (const [k, metas] of presencia.get(db) ?? []) estado[k] = { metas };
    emitir(c, joinRef, null, tema, "presence_state", estado);
    return;
  }
  const u = c.temas.get(tema);
  if (evento === "phx_leave") { dejar(c, tema); return responder("ok"); }
  if (evento === "access_token") { c.token = carga?.access_token; const nc = claimsDe(c.token); if (nc) c.claims = nc; return; }
  if (!u) return responder("error", { reason: "No unido" });
  if (evento === "broadcast") {
    if (!u.escribe) return responder("error", { reason: "Sin permiso de escritura" });
    aTodos(db, "broadcast", carga, c);
    return responder("ok");
  }
  if (evento === "presence" && carga?.event === "track") {
    const meta = { phx_ref: String(refPres++), ...(carga.payload ?? {}) };
    if (!presencia.has(db)) presencia.set(db, new Map());
    presencia.get(db).set(u.clave ?? String(refPres), [meta]);
    aTodos(db, "presence_diff", { joins: { [u.clave ?? String(refPres)]: { metas: [meta] } }, leaves: {} });
    emitir(c, u.joinRef, null, tema, "presence_diff", { joins: { [u.clave ?? String(refPres)]: { metas: [meta] } }, leaves: {} });
    return responder("ok");
  }
  if (evento === "presence" && carga?.event === "untrack") { dejar(c, tema); return responder("ok"); }
  responder("ok");
}

// ---- Difusiones de la base: realtime.messages -> sockets ---------------------------------------
let ultimo = Number(execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", PG, "-U", "postgres", "-d", DB, "-c", "select coalesce(max(id), 0) from realtime.messages"], { encoding: "utf8" }).trim());
let leyendo = false;
setInterval(() => {
  if (leyendo) return;
  leyendo = true;
  execFile(PSQL, ["-X", "-A", "-t", "-F", "\t", "-h", "localhost", "-p", PG, "-U", "postgres", "-d", DB, "-c", `select id, topic, event, payload::text from realtime.messages where id > ${ultimo} order by id`], { encoding: "utf8" }, (err, salida) => {
    leyendo = false;
    if (err) return;
    for (const l of salida.split("\n").filter(Boolean)) {
      const [id, topic, event, payload] = l.split("\t");
      ultimo = Math.max(ultimo, Number(id));
      aTodos(topic, "broadcast", { type: "broadcast", event, payload: JSON.parse(payload) });
    }
  });
}, 250);

// ---- Arranque ----------------------------------------------------------------------------------
const hijo = spawn("node", ["scripts/e2e/servidor-simulado.mjs"], { stdio: "inherit", env: { ...process.env, E2E_DB: DB, E2E_PG_PORT: PG, E2E_PUERTO: String(INTERNO), E2E_PUERTO_REST: String(INTERNO + 1), E2E_DB_SCHEMAS: "api", E2E_APP: process.env.E2E_ORIGEN_APP ?? "http://localhost:4000" } });
hijo.on("exit", (c) => { console.error(`Servidor simulado terminó (${c})`); process.exit(1); });
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { hijo.kill(); process.exit(0); });

const servidor = createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  if (url.pathname === "/salud") { res.writeHead(200, { ...CORS, "content-type": "application/json" }); return res.end('{"ok":true}'); }
  const cab = { ...req.headers, host: `127.0.0.1:${INTERNO}` };
  if (!cab["x-real-ip"]) cab["x-real-ip"] = req.socket.remoteAddress ?? "127.0.0.1";
  const destino = httpRequest({ host: "127.0.0.1", port: INTERNO, path: url.pathname + url.search, method: req.method, headers: cab }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
  destino.on("error", (e) => { res.writeHead(502, CORS); res.end(String(e)); });
  req.pipe(destino);
});
servidor.on("upgrade", (req, sock) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (url.pathname !== "/realtime/v1/websocket" || !req.headers["sec-websocket-key"]) return sock.destroy();
  const acepta = createHash("sha1").update(req.headers["sec-websocket-key"] + GUID).digest("base64");
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acepta}\r\n\r\n`);
  const c = { sock, claims: null, token: url.searchParams.get("apikey"), temas: new Map() };
  conexiones.add(c);
  const estado = { buf: Buffer.alloc(0) };
  const cerrar = () => { for (const t of [...c.temas.keys()]) dejar(c, t); conexiones.delete(c); };
  sock.on("data", (d) => leerTramas(estado, d, (t) => alMensaje(c, t), cerrar, sock));
  sock.on("close", cerrar);
  sock.on("error", cerrar);
});
servidor.listen(PUERTO, "127.0.0.1", () => {
  console.log(`Proxy de equipo con Realtime imitado en http://127.0.0.1:${PUERTO}`);
  console.log(`CLAVE_ANONIMA=${CLAVE_ANONIMA}`);
});
