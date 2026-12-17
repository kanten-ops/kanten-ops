#!/usr/bin/env node
// Servidor local del recorrido del asistente externo. Arranca el servidor simulado compartido (scripts/e2e/servidor-simulado.mjs:
// Auth imitado y PostgREST real) en puertos internos y pone delante un proxy que añade:
//   /functions/v1/asistente-externo   la función de borde REAL (supabase/functions/asistente-externo/index.ts) ejecutada con
//                                     Deno, que habla con este mismo proxy (Auth, REST) y con el proveedor simulado.
// El resto de funciones (el asistente con doble del modelo, el cobro) las sirve el servidor compartido.
// NO es Supabase. Solo para pruebas con datos sintéticos; el secreto y las claves no protegen nada.
import { createHmac } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";

const DB = process.env.E2E_DB ?? "ia_app";
const PG = process.env.E2E_PG_PORT ?? "55000";
const PUERTO = Number(process.env.E2E_PUERTO ?? 55001);
const INTERNO = PUERTO + 10;
const PUERTO_DENO = PUERTO + 20;
const SECRETO = "secreto-de-prueba-local-no-usar-fuera-de-esta-maquina-0123456789abcdef";
const DENO = process.env.E2E_DENO;
export const KEK = "a1".repeat(32);
const b64u = (b) => Buffer.from(b).toString("base64url");
const ahora = () => Math.floor(Date.now() / 1000);
const firmar = (c) => { const x = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify(c))}`; return `${x}.${createHmac("sha256", SECRETO).update(x).digest("base64url")}`; };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, prefer, accept-profile, content-profile, range, accept", "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS", "access-control-expose-headers": "content-range, content-profile, retry-after" };
const json = (res, st, c) => { res.writeHead(st, { ...CORS, "content-type": "application/json" }); res.end(JSON.stringify(c)); };

const hijo = spawn("node", ["scripts/e2e/servidor-simulado.mjs"], { stdio: "inherit", env: { ...process.env, E2E_DB: DB, E2E_PG_PORT: PG, E2E_PUERTO: String(INTERNO), E2E_PUERTO_REST: String(INTERNO + 1), E2E_APP: "http://localhost:3800" } });
hijo.on("exit", (c) => { console.error(`Servidor simulado terminó (${c})`); process.exit(1); });

let funcion = null;
if (DENO) {
  const entorno = { ...process.env };
  for (const k of ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"]) delete entorno[k];
  funcion = spawn(DENO, ["run", "--config", "scripts/e2e-ia/deno.json", "--no-lock", "--allow-net", "--allow-env", "--allow-read", "--allow-sys", "scripts/e2e-ia/deno-lanzador.ts"], {
    stdio: "inherit",
    env: { ...entorno, DENO_CERT: "/root/.ccr/ca-bundle.crt", NO_PROXY: "127.0.0.1,localhost", PUERTO_FUNCION: String(PUERTO_DENO),
      SUPABASE_URL: `http://127.0.0.1:${PUERTO}`, SUPABASE_ANON_KEY: firmar({ iss: "supabase-local-simulado", role: "anon", iat: ahora(), exp: ahora() + 315360000 }),
      SUPABASE_SERVICE_ROLE_KEY: firmar({ iss: "supabase-local-simulado", role: "service_role", iat: ahora(), exp: ahora() + 315360000 }),
      IA_EXTERNA_KEK: KEK, IA_EXTERNA_PERMITIR_LOCAL: "1", IA_URL_GEMINI: "http://127.0.0.1:55030/v1beta", IA_URL_ANTHROPIC: "http://127.0.0.1:55030/v1" },
  });
  funcion.on("exit", (c) => { console.error(`Deno asistente-externo terminó (${c})`); process.exit(1); });
}
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { hijo.kill(); funcion?.kill(); process.exit(0); });

const llamadas = { externo: 0 };
createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  if (url.pathname === "/e2e/runtime-funciones") return json(res, 200, { runtime: DENO ? "deno" : "ninguno", llamadas });
  const esFuncion = url.pathname === "/functions/v1/asistente-externo";
  if (esFuncion && !DENO) return json(res, 503, { ok: false, error: "sin_deno", mensaje: "El recorrido necesita E2E_DENO." });
  if (esFuncion) llamadas.externo++;
  const [host, puerto] = esFuncion ? ["127.0.0.1", PUERTO_DENO] : ["127.0.0.1", INTERNO];
  const d = httpRequest({ host, port: puerto, path: url.pathname + url.search, method: req.method, headers: { ...req.headers, host: `${host}:${puerto}` } },
    (r) => { res.writeHead(r.statusCode ?? 502, esFuncion ? { ...r.headers, ...CORS } : r.headers); r.pipe(res); });
  d.on("error", (e) => json(res, 502, { message: String(e) }));
  req.pipe(d);
}).listen(PUERTO, "127.0.0.1", () => console.log(`Proxy del asistente externo en http://127.0.0.1:${PUERTO}`));
