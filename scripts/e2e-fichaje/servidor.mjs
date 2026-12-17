#!/usr/bin/env node
// Servidor local del recorrido de métodos de fichaje. Arranca el servidor simulado compartido
// (scripts/e2e/servidor-simulado.mjs: Auth imitado y PostgREST real) en puertos internos y pone delante
// un proxy que añade lo que ese servidor no tiene y el bloque necesita:
//   /storage/v1/*                     Storage imitado: el cubo fichaje-fotos, con la política REAL de la base
//                                     (fich.ruta_foto_ok) aplicada con el token del usuario.
//   /functions/v1/fichaje-passkey     la lógica real de la función de borde (supabase/functions/_shared/passkey.ts)
//                                     con @simplewebauthn/server, sin Deno.
//   /tiles/{z}/{x}/{y}.png            teselas de relleno para el mapa sin salir a Internet.
// NO es Supabase. Solo para pruebas con datos sintéticos; el secreto y las claves no protegen nada.
import { createHmac, randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { deflateSync } from "node:zlib";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { manejar } from "../../supabase/functions/_shared/passkey.ts";
import { purgar, subirEvidencia } from "../../supabase/functions/_shared/foto.ts";

const DB = process.env.E2E_DB ?? "fich_app";
const PG = process.env.E2E_PG_PORT ?? "55432";
const PUERTO = Number(process.env.E2E_PUERTO ?? 54400);
const INTERNO = PUERTO + 10;
const PSQL = "/usr/lib/postgresql/16/bin/psql";
const SECRETO = "secreto-de-prueba-local-no-usar-fuera-de-esta-maquina-0123456789abcdef";
const ORIGEN = process.env.E2E_ORIGEN_APP ?? "http://localhost:3200";
const b64u = (b) => Buffer.from(b).toString("base64url");
const ahora = () => Math.floor(Date.now() / 1000);
const firmar = (c) => { const x = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify(c))}`; return `${x}.${createHmac("sha256", SECRETO).update(x).digest("base64url")}`; };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-upsert, x-purga-secreto, prefer, accept-profile, content-profile, range, accept", "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS", "access-control-expose-headers": "content-range, content-profile, retry-after" };
const json = (res, st, c) => { res.writeHead(st, { ...CORS, "content-type": "application/json" }); res.end(JSON.stringify(c)); };

function claims(req) {
  const t = (req.headers.authorization ?? "").replace(/^Bearer /i, "");
  const [h, c, f] = t.split(".");
  try {
    if (createHmac("sha256", SECRETO).update(`${h}.${c}`).digest("base64url") !== f) return null;
    const x = JSON.parse(Buffer.from(c, "base64url").toString());
    return x.exp < ahora() ? null : x;
  } catch { return null; }
}
const sql = (q, cl) => execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", PG, "-U", "postgres", "-d", DB, "-v", "ON_ERROR_STOP=1", "-c",
  cl ? `begin; set local role authenticated; select set_config('request.jwt.claims', '${JSON.stringify(cl).replace(/'/g, "''")}', true); ${q}; commit` : q], { encoding: "utf8" }).trim();

// ---- Storage imitado -------------------------------------------------------------------------
const objetos = new Map();
async function cuerpo(req) { const t = []; for await (const x of req) t.push(x); return Buffer.concat(t); }
const guardar = (ruta, bytes) => {
  if (objetos.has(ruta)) return false;
  objetos.set(ruta, Buffer.from(bytes));
  sql(`insert into storage.objects (bucket_id, name, metadata) values ('fichaje-fotos', '${ruta.replace(/'/g, "''")}', '{}') on conflict do nothing`);
  return true;
};
const quitar = (ruta) => { objetos.delete(ruta); sql(`delete from storage.objects where bucket_id = 'fichaje-fotos' and name = '${ruta.replace(/'/g, "''")}'`); };
async function storage(req, res, url) {
  const cl = claims(req);
  if (!cl) return json(res, 401, { message: "No autorizado" });
  const servicio = cl.role === "service_role";
  // Borrado por lotes de supabase-js: DELETE /storage/v1/object/fichaje-fotos con {prefixes:[...]}. Solo el rol de servicio.
  if (req.method === "DELETE" && /^\/storage\/v1\/object\/fichaje-fotos\/?$/.test(url.pathname)) {
    if (!servicio) return json(res, 403, { message: "new row violates row-level security policy" });
    const { prefixes = [] } = JSON.parse((await cuerpo(req)).toString() || "{}");
    for (const p of prefixes) quitar(p);
    return json(res, 200, prefixes.map((name) => ({ name, bucket_id: "fichaje-fotos" })));
  }
  const m = url.pathname.match(/^\/storage\/v1\/object\/(?:authenticated\/)?fichaje-fotos\/(.+)$/);
  if (!m) return json(res, 404, { message: "Not found" });
  const nombre = decodeURIComponent(m[1]);
  // Como en Supabase tras D-FICH-14: los clientes solo leen; suben por la función fichaje-foto (rol de servicio).
  if (req.method === "POST" || req.method === "PUT") {
    if (!servicio) return json(res, 403, { message: "new row violates row-level security policy" });
    const b = await cuerpo(req);
    if (!guardar(nombre, b)) return json(res, 409, { message: "The resource already exists", error: "Duplicate", statusCode: "409" });
    return json(res, 200, { Key: `fichaje-fotos/${nombre}`, Id: randomUUID() });
  }
  if (req.method !== "GET") return json(res, 405, { message: "Método no admitido" });
  const permitido = servicio || sql(`select 'RESULTADO:' || fich.ruta_foto_ok('${nombre.replace(/'/g, "''")}', false)`, cl).includes("RESULTADO:true");
  if (!permitido) return json(res, 403, { message: "new row violates row-level security policy" });
  const b = objetos.get(nombre);
  if (!b) return json(res, 404, { message: "Object not found" });
  res.writeHead(200, { ...CORS, "content-type": nombre.endsWith(".png") ? "image/png" : "image/jpeg", "content-length": b.length });
  res.end(b);
}

// ---- Función de borde de la llave del teléfono -------------------------------------------------
const rpcServicio = async (nombre, args) => {
  const r = await fetch(`http://127.0.0.1:${INTERNO}/rest/v1/rpc/${nombre}`, {
    method: "POST", headers: { "content-type": "application/json", "content-profile": "api", authorization: `Bearer ${firmar({ role: "service_role", iat: ahora(), exp: ahora() + 600 })}` }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message ?? `rpc ${nombre}: ${r.status}`);
  return j;
};
async function funcionPasskey(req, res) {
  const cl = claims(req);
  if (!cl?.sub) return json(res, 401, { error: "Sesión no válida" });
  const r = await manejar({
    rpc: rpcServicio, generarRegistro: generateRegistrationOptions, verificarRegistro: verifyRegistrationResponse,
    generarAutenticacion: generateAuthenticationOptions, verificarAutenticacion: verifyAuthenticationResponse,
    rpID: "localhost", rpName: "Kanten Ops", origenes: [ORIGEN],
  }, cl.sub, JSON.parse((await cuerpo(req)).toString() || "{}"));
  json(res, r.estado, r.cuerpo);
}

// ---- Función de borde de fotos y firmas -------------------------------------------------------
export const SECRETO_PURGA = "secreto-purga-de-prueba";
const depsFoto = {
  rpc: rpcServicio,
  subir: async (ruta, bytes) => { guardar(ruta, bytes); },
  borrar: async (ruta) => { quitar(ruta); },
};
async function funcionFoto(req, res, url) {
  if (url.searchParams.get("accion") === "purgar") {
    if (req.headers["x-purga-secreto"] !== SECRETO_PURGA) return json(res, 401, { error: "No autorizado" });
    const r = await purgar(depsFoto);
    return json(res, r.estado, r.cuerpo);
  }
  const cl = claims(req);
  if (!cl?.sub) return json(res, 401, { error: "Sesión no válida" });
  const r = await subirEvidencia(depsFoto, cl.sub, url.searchParams.get("ruta") ?? "", new Uint8Array(await cuerpo(req)), url.searchParams.get("sha256") ?? undefined);
  json(res, r.estado, r.cuerpo);
}

// ---- Funciones de borde REALES bajo Deno (opcional: E2E_DENO=<ruta al binario de deno>) -------------------------
// Con E2E_DENO las dos funciones de supabase/functions/ se ejecutan tal cual, con Deno, sin la lógica de Node de arriba:
// el proxy les reenvía /functions/v1/<nombre> y ellas hablan con este mismo proxy (Auth, REST y Storage imitados).
const DENO = process.env.E2E_DENO;
const PUERTO_DENO = { "fichaje-passkey": PUERTO + 20, "fichaje-foto": PUERTO + 21 };
const hijosDeno = [];
if (DENO) {
  const anon = firmar({ iss: "supabase-local-simulado", role: "anon", iat: ahora(), exp: ahora() + 315360000 });
  const servicio = firmar({ iss: "supabase-local-simulado", role: "service_role", iat: ahora(), exp: ahora() + 315360000 });
  const entorno = { ...process.env };
  for (const k of ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"]) delete entorno[k];
  for (const [nombre, puerto] of Object.entries(PUERTO_DENO)) {
    const h = spawn(DENO, ["run", "--config", "scripts/e2e-fichaje/deno.json", "--allow-net", "--allow-env", "--allow-read", "scripts/e2e-fichaje/deno-lanzador.ts", nombre], {
      stdio: "inherit",
      env: { ...entorno, NO_PROXY: "127.0.0.1,localhost", PUERTO_FUNCION: String(puerto), SUPABASE_URL: `http://127.0.0.1:${PUERTO}`, SUPABASE_ANON_KEY: anon,
        SUPABASE_SERVICE_ROLE_KEY: servicio, KANTEN_PURGA_SECRETO: SECRETO_PURGA, KANTEN_RP_ID: "localhost", KANTEN_ORIGINS: ORIGEN },
    });
    h.on("exit", (c) => { console.error(`Deno ${nombre} terminó (${c})`); process.exit(1); });
    hijosDeno.push(h);
  }
}
const llamadasDeno = { "fichaje-passkey": 0, "fichaje-foto": 0 };
function reenviarADeno(req, res, nombre) {
  if (req.method !== "OPTIONS") llamadasDeno[nombre]++;
  const d = httpRequest({ host: "127.0.0.1", port: PUERTO_DENO[nombre], path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${PUERTO_DENO[nombre]}` } },
    (r) => { res.writeHead(r.statusCode ?? 502, { ...r.headers, ...CORS }); r.pipe(res); });
  d.on("error", (e) => json(res, 502, { message: `Función Deno ${nombre} no disponible: ${e}` }));
  req.pipe(d);
}

// ---- Teselas de relleno ----------------------------------------------------------------------
const crcTabla = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTabla[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const trozo = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function tesela(z, x, y) {
  const w = 256; const raw = Buffer.alloc((w * 3 + 1) * w);
  for (let j = 0; j < w; j++) { raw[j * (w * 3 + 1)] = 0; for (let i = 0; i < w; i++) {
    const o = j * (w * 3 + 1) + 1 + i * 3;
    const calle = (i % 128 < 7 && ((x * 3 + y) % 2 === 0)) || (j % 96 < 6 && ((x + y * 5) % 3 !== 1));
    const manzana = ((Math.floor(i / 64) + Math.floor(j / 64) + x + y) % 2 === 0);
    const c = calle ? [255, 255, 255] : manzana ? [226, 232, 220] : [214, 224, 207];
    raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(w, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", ihdr), trozo("IDAT", deflateSync(raw)), trozo("IEND", Buffer.alloc(0))]);
}

// ---- Arranque --------------------------------------------------------------------------------
const hijo = spawn("node", ["scripts/e2e/servidor-simulado.mjs"], { stdio: "inherit", env: { ...process.env, E2E_DB: DB, E2E_PG_PORT: PG, E2E_PUERTO: String(INTERNO), E2E_PUERTO_REST: String(INTERNO + 1) } });
hijo.on("exit", (c) => { console.error(`Servidor simulado terminó (${c})`); process.exit(1); });
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { hijo.kill(); hijosDeno.forEach((h) => h.kill()); process.exit(0); });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  try {
    if (url.pathname.startsWith("/storage/v1/")) return await storage(req, res, url);
    if (url.pathname === "/e2e/runtime-funciones") return json(res, 200, { runtime: DENO ? "deno" : "node", llamadas: llamadasDeno });
    const f = url.pathname.match(/^\/functions\/v1\/(fichaje-passkey|fichaje-foto)$/);
    if (f && DENO) return reenviarADeno(req, res, f[1]);
    if (f && f[1] === "fichaje-passkey") return await funcionPasskey(req, res);
    if (f) return await funcionFoto(req, res, url);
    const t = url.pathname.match(/^\/tiles\/(\d+)\/(\d+)\/(\d+)\.png$/);
    if (t) { res.writeHead(200, { ...CORS, "content-type": "image/png" }); return res.end(tesela(...t.slice(1).map(Number))); }
    const destino = httpRequest({ host: "127.0.0.1", port: INTERNO, path: url.pathname + url.search, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${INTERNO}` } }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    destino.on("error", (e) => json(res, 502, { message: String(e) }));
    req.pipe(destino);
  } catch (e) { json(res, 500, { message: String(e) }); }
}).listen(PUERTO, "127.0.0.1", () => console.log(`Proxy de fichaje en http://127.0.0.1:${PUERTO}`));
export { firmar, randomUUID };
