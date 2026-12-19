#!/usr/bin/env node
// Servidor local del recorrido del fichaje con NFC. Arranca el servidor simulado compartido (scripts/e2e/servidor-simulado.mjs: Auth imitado
// y PostgREST real, con el esquema api) en puertos internos y pone delante un proxy que añade la función de borde «fichaje-nfc»: la MISMA
// lógica de supabase/functions/_shared/fichaje_nfc.ts, con la base real llamada como el rol ops_borde y la clave de envoltura en la
// transacción (lo que hace supabase/functions/fichaje-nfc/index.ts bajo Deno). NO es Supabase. Solo para pruebas con datos sintéticos; el
// secreto y las claves no protegen nada.
import { createHmac } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { MAX_BYTES_CUERPO, fichar, registrar, reclamosUtiles, respuestaDeError } from "../../supabase/functions/_shared/fichaje_nfc.ts";

const DB = process.env.E2E_DB ?? "nfc_ops";
const PG = process.env.E2E_PG_PORT ?? "55110";
const PUERTO = Number(process.env.E2E_PUERTO ?? 54920);
const INTERNO = PUERTO + 10;
const PSQL = process.env.E2E_PSQL ?? "/usr/lib/postgresql/16/bin/psql";
const SECRETO = "secreto-de-prueba-local-no-usar-fuera-de-esta-maquina-0123456789abcdef";
const KEK = "00".repeat(32); // ficticia
const ORIGEN = process.env.E2E_ORIGEN_APP ?? "http://localhost:3920";
const b64u = (b) => Buffer.from(b).toString("base64url");
const ahora = () => Math.floor(Date.now() / 1000);
const firmar = (c) => { const x = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify(c))}`; return `${x}.${createHmac("sha256", SECRETO).update(x).digest("base64url")}`; };
const CLAVE_ANONIMA = firmar({ iss: "supabase-local-simulado", role: "anon", iat: ahora(), exp: ahora() + 10 * 365 * 86400 });
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-upsert, prefer, accept-profile, content-profile, range, accept, x-real-ip", "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS", "access-control-expose-headers": "content-range, content-profile, retry-after" };
const json = (res, st, c, extra = {}) => { res.writeHead(st, { ...CORS, "content-type": "application/json", ...extra }); res.end(JSON.stringify(c)); };

function claims(token) {
  const [h, c, f] = (token ?? "").split(".");
  try {
    if (createHmac("sha256", SECRETO).update(`${h}.${c}`).digest("base64url") !== f) return null;
    const x = JSON.parse(Buffer.from(c, "base64url").toString());
    return x.exp < ahora() ? null : x;
  } catch { return null; }
}
async function cuerpo(req) { const t = []; for await (const x of req) t.push(x); return Buffer.concat(t); }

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
// La llamada se hace como ops_borde y con la clave de envoltura solo dentro de la transacción, como la función de borde real.
async function comoBorde(consulta) {
  const salida = await psql(`begin;\nset local role ops_borde;\nselect set_config('ops.kek_sdm', ${lit(KEK)}, true) is null;\nselect 'R:' || (${consulta})::text;\ncommit;`);
  const fila = salida.split("\n").find((x) => x.startsWith("R:"));
  return JSON.parse(fila.slice(2));
}
const dep = {
  usuario: async (token) => { const c = token ? claims(token) : null; return c?.sub ? { id: c.sub, claims: reclamosUtiles(c) } : null; },
  ficharNfc: (u, p) => comoBorde(`select fich.borde_fichar_nfc(${lit(u.id)}::uuid, ${lit(JSON.stringify(u.claims))}::jsonb, ${lit(p.contenido)}, ${lit(p.turno_ref)}::uuid, ${lit(JSON.stringify(p.evidencia))}::jsonb)`),
  registrarEtiqueta: (u, p) => comoBorde(`select fich.borde_registrar_etiqueta(${lit(u.id)}::uuid, ${lit(JSON.stringify(u.claims))}::jsonb, decode(${lit(p.uid)}, 'hex'), ${lit(p.tipo)}, ${lit(p.nombre)},
    ${lit(p.sede_id)}::uuid, ${lit(p.zona_id)}::uuid, ${lit(p.worker_ref)}::uuid, ${lit(p.sustituye)}::uuid)`),
};

async function funcionNfc(req, res, ruta) {
  const token = (req.headers.authorization ?? "").replace(/^Bearer /i, "") || null;
  const bytes = await cuerpo(req);
  if (bytes.length > MAX_BYTES_CUERPO) return json(res, 413, { estado: "rechazado", motivo: "peticion_demasiado_grande" });
  let c;
  try { c = JSON.parse(bytes.toString() || "{}"); } catch { return json(res, 400, { estado: "rechazado", motivo: "peticion_mal_formada" }); }
  try {
    const r = ruta === "/fichar" ? await fichar(dep, token, c) : ruta === "/registrar" ? await registrar(dep, token, c) : { status: 404, cuerpo: { estado: "rechazado", motivo: "ruta_desconocida" } };
    json(res, r.status, r.cuerpo);
  } catch (e) { const r = respuestaDeError(e); console.error("fichaje-nfc:", String(e).slice(0, 300)); json(res, r.status, r.cuerpo); }
}

const hijo = spawn("node", ["scripts/e2e/servidor-simulado.mjs"], { stdio: "inherit", env: { ...process.env, E2E_DB: DB, E2E_PG_PORT: PG, E2E_PUERTO: String(INTERNO), E2E_PUERTO_REST: String(INTERNO + 1), E2E_DB_SCHEMAS: "api", E2E_APP: ORIGEN } });
hijo.on("exit", (c) => { console.error(`Servidor simulado terminó (${c})`); process.exit(1); });
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { hijo.kill(); process.exit(0); });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  try {
    if (url.pathname === "/salud") return json(res, 200, { ok: true });
    const m = /^\/functions\/v1\/fichaje-nfc(\/.*)$/.exec(url.pathname);
    if (m && req.method === "POST") return await funcionNfc(req, res, m[1]);
    const cab = { ...req.headers, host: `127.0.0.1:${INTERNO}` };
    const destino = httpRequest({ host: "127.0.0.1", port: INTERNO, path: url.pathname + url.search, method: req.method, headers: cab }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    destino.on("error", (e) => json(res, 502, { message: String(e) }));
    req.pipe(destino);
  } catch (e) { json(res, 500, { message: String(e) }); }
}).listen(PUERTO, "127.0.0.1", () => {
  console.log(`Proxy del fichaje con NFC en http://127.0.0.1:${PUERTO}`);
  console.log(`CLAVE_ANONIMA=${CLAVE_ANONIMA}`);
});
