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
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-upsert, prefer, accept-profile, content-profile, range, accept", "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS", "access-control-expose-headers": "content-range, content-profile, retry-after" };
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
async function storage(req, res, url) {
  const m = url.pathname.match(/^\/storage\/v1\/object\/(?:authenticated\/)?fichaje-fotos\/(.+)$/);
  const cl = claims(req);
  if (!m || !cl) return json(res, 401, { message: "No autorizado" });
  const nombre = decodeURIComponent(m[1]);
  const escribe = req.method === "POST" || req.method === "PUT" || req.method === "DELETE";
  const permitido = sql(`select 'RESULTADO:' || fich.ruta_foto_ok('${nombre.replace(/'/g, "''")}', ${req.method === "GET" ? "false" : "true"})`, cl).includes("RESULTADO:true");
  if (!permitido) return json(res, 403, { message: "new row violates row-level security policy" });
  if (req.method === "POST" || req.method === "PUT") {
    if (objetos.has(nombre)) return json(res, 409, { message: "The resource already exists", error: "Duplicate" });
    objetos.set(nombre, await cuerpo(req));
    sql(`insert into storage.objects (bucket_id, name, owner, metadata) values ('fichaje-fotos', '${nombre.replace(/'/g, "''")}', '${cl.sub}', '{}')`);
    return json(res, 200, { Key: `fichaje-fotos/${nombre}` });
  }
  if (req.method === "DELETE") {
    objetos.delete(nombre);
    sql(`delete from storage.objects where bucket_id = 'fichaje-fotos' and name = '${nombre.replace(/'/g, "''")}'`);
    return json(res, 200, { message: "Successfully deleted" });
  }
  if (req.method === "GET" && !escribe) {
    const b = objetos.get(nombre);
    if (!b) return json(res, 404, { message: "Object not found" });
    res.writeHead(200, { ...CORS, "content-type": "image/jpeg", "content-length": b.length });
    return res.end(b);
  }
  return json(res, 405, { message: "Método no admitido" });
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
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { hijo.kill(); process.exit(0); });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  try {
    if (url.pathname.startsWith("/storage/v1/")) return await storage(req, res, url);
    if (url.pathname === "/functions/v1/fichaje-passkey") return await funcionPasskey(req, res);
    const t = url.pathname.match(/^\/tiles\/(\d+)\/(\d+)\/(\d+)\.png$/);
    if (t) { res.writeHead(200, { ...CORS, "content-type": "image/png" }); return res.end(tesela(...t.slice(1).map(Number))); }
    const destino = httpRequest({ host: "127.0.0.1", port: INTERNO, path: url.pathname + url.search, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${INTERNO}` } }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    destino.on("error", (e) => json(res, 502, { message: String(e) }));
    req.pipe(destino);
  } catch (e) { json(res, 500, { message: String(e) }); }
}).listen(PUERTO, "127.0.0.1", () => console.log(`Proxy de fichaje en http://127.0.0.1:${PUERTO}`));
export { firmar, randomUUID };
