#!/usr/bin/env node
// Servidor local del recorrido de activos y visitas. Arranca el servidor simulado compartido
// (scripts/e2e/servidor-simulado.mjs: Auth imitado y PostgREST real, con los esquemas api y pub_visitas) en puertos
// internos y pone delante un proxy que añade lo que ese servidor no tiene y este bloque necesita:
//   /storage/v1/*                        Storage imitado: el cubo act-archivos, con la política REAL de la base
//                                        (act.ruta_ok) aplicada con el token de la persona. Solo inserción.
//   /functions/v1/publico-visita-archivo  la lógica real de la función de borde (supabase/functions/_shared/
//                                        archivo_publico.ts): comprueba el enlace con la clave anónima y sirve los bytes.
//   /functions/v1/fichaje-passkey        la lógica real de la llave del teléfono (supabase/functions/_shared/passkey.ts)
//                                        con @simplewebauthn/server, sin Deno.
// Añade x-real-ip (la dirección del socket) si la petición no la trae, como haría el borde de Supabase, para que la
// limitación de frecuencia de la base tenga a quién contar.
// NO es Supabase. Solo para pruebas con datos sintéticos; el secreto y las claves no protegen nada.
import { createHmac } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { manejar } from "../../supabase/functions/_shared/passkey.ts";
import { ipDe, servirArchivo } from "../../supabase/functions/_shared/archivo_publico.ts";

const DB = process.env.E2E_DB ?? "act_kanten";
const PG = process.env.E2E_PG_PORT ?? "55432";
const PUERTO = Number(process.env.E2E_PUERTO ?? 54700);
const INTERNO = PUERTO + 10;
const PSQL = process.env.E2E_PSQL ?? "/usr/lib/postgresql/16/bin/psql";
const SECRETO = "secreto-de-prueba-local-no-usar-fuera-de-esta-maquina-0123456789abcdef";
const ORIGEN = process.env.E2E_ORIGEN_APP ?? "http://localhost:3500";
const b64u = (b) => Buffer.from(b).toString("base64url");
const ahora = () => Math.floor(Date.now() / 1000);
const firmar = (c) => { const x = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify(c))}`; return `${x}.${createHmac("sha256", SECRETO).update(x).digest("base64url")}`; };
const CLAVE_ANONIMA = firmar({ iss: "supabase-local-simulado", role: "anon", iat: ahora(), exp: ahora() + 10 * 365 * 86400 });
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-upsert, prefer, accept-profile, content-profile, range, accept, x-real-ip", "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS", "access-control-expose-headers": "content-range, content-profile, retry-after" };
const json = (res, st, c, extra = {}) => { res.writeHead(st, { ...CORS, "content-type": "application/json", ...extra }); res.end(JSON.stringify(c)); };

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
const lit = (t) => t.replace(/'/g, "''");

// ---- Storage imitado ---------------------------------------------------------------------------
const objetos = new Map();
async function cuerpo(req) { const t = []; for await (const x of req) t.push(x); return Buffer.concat(t); }
async function storage(req, res, url) {
  const m = url.pathname.match(/^\/storage\/v1\/object\/(?:authenticated\/)?act-archivos\/(.+)$/);
  const cl = claims(req);
  if (!m || !cl) return json(res, 401, { message: "No autorizado" });
  const nombre = decodeURIComponent(m[1]);
  const lee = req.method === "GET";
  const permitido = sql(`select 'RESULTADO:' || act.ruta_ok('${lit(nombre)}', ${lee ? "false" : "true"})`, cl).includes("RESULTADO:true");
  if (!permitido) return json(res, 403, { message: "new row violates row-level security policy", statusCode: "403" });
  if (req.method === "POST" || req.method === "PUT") {
    if (objetos.has(nombre)) return json(res, 409, { message: "The resource already exists", error: "Duplicate" });
    const b = await cuerpo(req);
    objetos.set(nombre, b);
    sql(`insert into storage.objects (bucket_id, name, owner, metadata) values ('act-archivos', '${lit(nombre)}', '${cl.sub}', '{"size": ${b.length}}')`);
    return json(res, 200, { Key: `act-archivos/${nombre}` });
  }
  if (lee) {
    const b = objetos.get(nombre);
    if (!b) return json(res, 404, { message: "Object not found" });
    res.writeHead(200, { ...CORS, "content-type": "application/octet-stream", "content-length": b.length });
    return res.end(b);
  }
  // No hay política de borrado ni de cambio: el cubo es de solo inserción.
  return json(res, 403, { message: "new row violates row-level security policy", statusCode: "403" });
}

// ---- Funciones de borde ------------------------------------------------------------------------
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
async function funcionArchivoPublico(req, res, url) {
  const r = await servirArchivo({
    // Con la clave de servicio y la dirección del visitante, como la función real.
    rpc: async (nombre, args, ip) => {
      const x = await fetch(`http://127.0.0.1:${INTERNO}/rest/v1/rpc/${nombre}`, {
        method: "POST", headers: { "content-type": "application/json", "content-profile": "pub_visitas", authorization: `Bearer ${firmar({ role: "service_role", iat: ahora(), exp: ahora() + 600 })}`, ...(ip ? { "cf-connecting-ip": ip } : {}) }, body: JSON.stringify(args) });
      const j = await x.json().catch(() => null);
      return x.ok ? { datos: j, error: null } : { datos: null, error: { code: j?.code, message: j?.message ?? `HTTP ${x.status}` } };
    },
    // Con la «clave de servicio»: lee el cubo sin política.
    descargar: async (ruta) => { const b = objetos.get(ruta); return b ? new Uint8Array(b) : null; },
  }, url.searchParams, ipDe({ get: (n) => req.headers[n] ?? null }) ?? req.socket.remoteAddress ?? null);
  res.writeHead(r.estado, { ...CORS, ...r.cabeceras });
  res.end(typeof r.cuerpo === "string" ? r.cuerpo : Buffer.from(r.cuerpo));
}

// ---- Arranque ----------------------------------------------------------------------------------
const hijo = spawn("node", ["scripts/e2e/servidor-simulado.mjs"], { stdio: "inherit", env: { ...process.env, E2E_DB: DB, E2E_PG_PORT: PG, E2E_PUERTO: String(INTERNO), E2E_PUERTO_REST: String(INTERNO + 1), E2E_DB_SCHEMAS: "api,pub_visitas", E2E_APP: ORIGEN } });
hijo.on("exit", (c) => { console.error(`Servidor simulado terminó (${c})`); process.exit(1); });
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { hijo.kill(); process.exit(0); });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  try {
    if (url.pathname === "/salud") return json(res, 200, { ok: true });
    if (url.pathname.startsWith("/storage/v1/")) return await storage(req, res, url);
    if (url.pathname === "/functions/v1/fichaje-passkey") return await funcionPasskey(req, res);
    if (url.pathname === "/functions/v1/publico-visita-archivo") return await funcionArchivoPublico(req, res, url);
    const cab = { ...req.headers, host: `127.0.0.1:${INTERNO}` };
    if (!cab["x-real-ip"]) cab["x-real-ip"] = req.socket.remoteAddress ?? "127.0.0.1";
    const destino = httpRequest({ host: "127.0.0.1", port: INTERNO, path: url.pathname + url.search, method: req.method, headers: cab }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    destino.on("error", (e) => json(res, 502, { message: String(e) }));
    req.pipe(destino);
  } catch (e) { json(res, 500, { message: String(e) }); }
}).listen(PUERTO, "127.0.0.1", () => {
  console.log(`Proxy de activos y visitas en http://127.0.0.1:${PUERTO}`);
  console.log(`CLAVE_ANONIMA=${CLAVE_ANONIMA}`);
});
