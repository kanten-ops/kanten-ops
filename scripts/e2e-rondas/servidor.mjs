#!/usr/bin/env node
// Servidor local del recorrido de rondas. Arranca el servidor simulado compartido (scripts/e2e/servidor-simulado.mjs: Auth imitado y
// PostgREST real, con los esquemas api y pub_rondas) en puertos internos y pone delante un proxy que añade la función de borde
// «ronda-lectura»: la MISMA lógica de supabase/functions/_shared/ronda_lectura.ts, con la base real llamada como el rol kanten_borde y
// la clave de envoltura en la transacción (lo que hace supabase/functions/ronda-lectura/index.ts bajo Deno). Añade x-real-ip como el
// borde de Supabase para que la limitación de frecuencia tenga a quién contar.
// NO es Supabase. Solo para pruebas con datos sintéticos; el secreto y las claves no protegen nada.
import { createHmac } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { leerPunto, respuestaDeError } from "../../supabase/functions/_shared/ronda_lectura.ts";

const DB = process.env.E2E_DB ?? "ron_kanten";
const PG = process.env.E2E_PG_PORT ?? "55100";
const PUERTO = Number(process.env.E2E_PUERTO ?? 54900);
const INTERNO = PUERTO + 10;
const PSQL = process.env.E2E_PSQL ?? "/usr/lib/postgresql/16/bin/psql";
const SECRETO = "secreto-de-prueba-local-no-usar-fuera-de-esta-maquina-0123456789abcdef";
const KEK = "00".repeat(32); // ficticia
const ORIGEN = process.env.E2E_ORIGEN_APP ?? "http://localhost:3900";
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
async function cuerpo(req) { const t = []; for await (const x of req) t.push(x); return Buffer.concat(t); }

// psql por la entrada estándar (la foto puede pesar cientos de kilobytes: no cabe en un argumento).
function psql(texto) {
  return new Promise((resolve, reject) => {
    const p = spawn(PSQL, ["-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", "-h", "127.0.0.1", "-p", PG, "-U", "postgres", "-d", DB, "-f", "-"]);
    let out = ""; let err = "";
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve(out) : reject(Object.assign(new Error(err), { code: /ERROR:\s+([0-9A-Z]{5}):/.exec(err)?.[1] }))));
    p.stdin.end(texto);
  });
}
const lit = (v) => (v === null || v === undefined ? "null" : `$q$${String(v)}$q$`);
const dep = {
  usuario: async (token) => { const c = token ? claims({ headers: { authorization: `Bearer ${token}` } }) : null; return c?.sub ? { id: c.sub, mfa: c.aal === "aal2" } : null; },
  leer: async (u, l) => {
    const salida = await psql(`begin;
set local role kanten_borde;
select set_config('kanten.kek_sdm', ${lit(KEK)}, true) is null;
select 'R:' || ron.borde_leer_punto(${lit(u.id)}::uuid, ${u.mfa}, ${lit(l.id)}::uuid, ${lit(l.ronda)}::uuid, ${lit(l.punto)}::uuid, ${lit(l.sdm)}, ${lit(l.declarada)}::timestamptz,
  ${l.lat === null ? "null" : l.lat}::float8, ${l.lon === null ? "null" : l.lon}::float8, ${l.precision === null ? "null" : Math.round(l.precision)}::int, ${lit(l.nota)},
  ${lit(JSON.stringify(l.respuestas))}::jsonb, ${l.foto ? lit(JSON.stringify(l.foto)) : "null"}::jsonb, ${l.firma ? lit(JSON.stringify(l.firma)) : "null"}::jsonb, ${lit(l.dispositivo)}::uuid)::text;
commit;`);
    const fila = salida.split("\n").find((x) => x.startsWith("R:"));
    return JSON.parse(fila.slice(2));
  },
};
async function funcionRonda(req, res) {
  const token = (req.headers.authorization ?? "").replace(/^Bearer /i, "") || null;
  let c;
  try { c = JSON.parse((await cuerpo(req)).toString() || "{}"); } catch { return json(res, 400, { estado: "rechazada", motivo: "peticion_mal_formada" }); }
  try { const r = await leerPunto(dep, token, c); json(res, r.status, r.cuerpo); } catch (e) { const r = respuestaDeError(e); console.error("ronda-lectura:", String(e).slice(0, 300)); json(res, r.status, r.cuerpo); }
}

const hijo = spawn("node", ["scripts/e2e/servidor-simulado.mjs"], { stdio: "inherit", env: { ...process.env, E2E_DB: DB, E2E_PG_PORT: PG, E2E_PUERTO: String(INTERNO), E2E_PUERTO_REST: String(INTERNO + 1), E2E_DB_SCHEMAS: "api,pub_rondas", E2E_APP: ORIGEN } });
hijo.on("exit", (c) => { console.error(`Servidor simulado terminó (${c})`); process.exit(1); });
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { hijo.kill(); process.exit(0); });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  try {
    if (url.pathname === "/salud") return json(res, 200, { ok: true });
    if (url.pathname === "/functions/v1/ronda-lectura" && req.method === "POST") return await funcionRonda(req, res);
    const cab = { ...req.headers, host: `127.0.0.1:${INTERNO}` };
    if (!cab["x-real-ip"]) cab["x-real-ip"] = req.socket.remoteAddress ?? "127.0.0.1";
    const destino = httpRequest({ host: "127.0.0.1", port: INTERNO, path: url.pathname + url.search, method: req.method, headers: cab }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    destino.on("error", (e) => json(res, 502, { message: String(e) }));
    req.pipe(destino);
  } catch (e) { json(res, 500, { message: String(e) }); }
}).listen(PUERTO, "127.0.0.1", () => {
  console.log(`Proxy de rondas en http://127.0.0.1:${PUERTO}`);
  console.log(`CLAVE_ANONIMA=${CLAVE_ANONIMA}`);
});
