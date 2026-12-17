#!/usr/bin/env node
// Servidor local del recorrido de acceso y dispositivos. Imita la forma de un proyecto de Supabase para recorrer la
// app en un navegador sin Docker ni proyecto alojado. NO es Supabase ni sustituye su verificación:
//
//   /rest/v1/*  PostgREST real (binario oficial) contra la base local acceso_app.
//   /auth/v1/*  Imitación mínima de GoTrue: contraseña, renovación (la sesión conserva su session_id y sus amr, como
//               en Supabase), cierre de sesión y segundo factor TOTP (códigos verificados con la librería otpauth, MIT).
//               Firma los tokens con un secreto de prueba y les añade, con el hook REAL de la base
//               (app.custom_access_token_hook), los claims de tenant y rol, o los retiene si la sesión no cumple.
//   /functions/v1/acceso/*  La MISMA lógica de la función de borde (supabase/functions/_shared/acceso.ts) con
//               @simplewebauthn/server, sin Deno. Llama a las funciones api.acceso_* con el rol de servicio.
//
// Solo para pruebas, con datos sintéticos. El secreto y las claves de este archivo no protegen nada.
// Variables: E2E_DB, E2E_PG_PORT, E2E_PUERTO (54910), E2E_PUERTO_REST (54911), E2E_PG_PORT (54900), E2E_POSTGREST, E2E_APP (http://localhost:3700)
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as OTPAuth from "otpauth";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { manejar } from "../../supabase/functions/_shared/acceso.ts";
import { TOTP_ADMIN_A } from "../e2e/totp.mjs";

const DB = process.env.E2E_DB ?? "acceso_app";
const PG_PUERTO = process.env.E2E_PG_PORT ?? "54900";
const PUERTO = Number(process.env.E2E_PUERTO ?? 54910);
const PUERTO_REST = Number(process.env.E2E_PUERTO_REST ?? 54911);
const PSQL = process.env.E2E_PSQL ?? "/usr/lib/postgresql/16/bin/psql";
const POSTGREST = process.env.E2E_POSTGREST ?? "postgrest";
const APP = process.env.E2E_APP ?? "http://localhost:3700";
export const SECRETO_JWT = "secreto-de-prueba-local-no-usar-fuera-de-esta-maquina-0123456789abcdef";
const CONTRASENA = "Prueba-2026!";

const b64u = (b) => Buffer.from(b).toString("base64url");
function firmar(carga) {
  const cuerpo = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify(carga))}`;
  return `${cuerpo}.${createHmac("sha256", SECRETO_JWT).update(cuerpo).digest("base64url")}`;
}
const ahora = () => Math.floor(Date.now() / 1000);
export const claveAnonima = () => firmar({ iss: "supabase-local-simulado", role: "anon", iat: ahora(), exp: ahora() + 10 * 365 * 86400 });
const tokenServicio = () => firmar({ role: "service_role", iat: ahora(), exp: ahora() + 3600 });

function sql(consulta) {
  return execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", PG_PUERTO, "-U", "postgres", "-d", DB, "-c", consulta], { encoding: "utf8" }).trim();
}

// ---- Cuentas ----
const usuarios = new Map(); // email -> {id, email, factores}
for (const fila of sql("select id || '|' || email from auth.users").split("\n").filter(Boolean)) {
  const [id, email] = fila.split("|");
  const u = { id, email, factores: [] };
  // Solo el administrador de A trae ya un segundo factor TOTP (el resto lo da de alta cuando haga falta).
  if (email === "admin@piloto.test") u.factores.push({ id: randomUUID(), tipo: "totp", estado: "verified", secreto: TOTP_ADMIN_A });
  usuarios.set(email, u);
}
const totpValido = (secreto, codigo) => new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secreto), digits: 6, period: 30, algorithm: "SHA1" }).validate({ token: codigo, window: 1 }) !== null;

const sesiones = new Map(); // session_id -> {usuario, aal, amr}
const refrescos = new Map(); // refresh_token -> session_id
const retos = new Map();

function objetoUsuario(u) {
  return {
    id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, created_at: "2026-01-01T00:00:00Z",
    factors: u.factores.map((f) => ({ id: f.id, factor_type: f.tipo, status: f.estado, friendly_name: "Aplicación", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" })),
  };
}

// Emite un token para una sesión que ya existe: el session_id y los amr no cambian al renovar (como en Supabase).
function emitir(sid) {
  const s = sesiones.get(sid);
  const u = s.usuario;
  const t = ahora();
  const base = {
    iss: "supabase-local-simulado/auth/v1", aud: "authenticated", sub: u.id, email: u.email, role: "authenticated",
    aal: s.aal, amr: s.amr, session_id: sid, iat: t, exp: t + Number(process.env.E2E_CADUCIDAD_S ?? 3600),
    app_metadata: { provider: "email" }, user_metadata: {},
  };
  const evento = JSON.stringify({ user_id: u.id, claims: base }).replace(/'/g, "''");
  const claims = JSON.parse(sql(`select (app.custom_access_token_hook('${evento}'::jsonb)) -> 'claims'`));
  const refresco = randomBytes(12).toString("hex");
  refrescos.set(refresco, sid);
  return { access_token: firmar(claims), token_type: "bearer", expires_in: base.exp - t, expires_at: base.exp, refresh_token: refresco, user: objetoUsuario(u) };
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, prefer, accept-profile, content-profile, range, accept",
  "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "access-control-expose-headers": "content-range, content-profile, retry-after",
};
function responder(res, estado, cuerpo) {
  res.writeHead(estado, { ...CORS, "content-type": "application/json" });
  res.end(cuerpo === undefined ? "" : JSON.stringify(cuerpo));
}
async function leerJson(req) {
  const trozos = [];
  for await (const t of req) trozos.push(t);
  try { return JSON.parse(Buffer.concat(trozos).toString() || "{}"); } catch { return {}; }
}
function claimsDe(req) {
  const t = (req.headers.authorization ?? "").replace(/^Bearer /i, "");
  try {
    const [cab, carga, firma] = t.split(".");
    if (createHmac("sha256", SECRETO_JWT).update(`${cab}.${carga}`).digest("base64url") !== firma) return null;
    const c = JSON.parse(Buffer.from(carga, "base64url").toString());
    return c.exp < ahora() ? null : c;
  } catch { return null; }
}

async function auth(req, res, url) {
  const ruta = url.pathname.replace(/^\/auth\/v1/, "");
  if (ruta === "/token" && req.method === "POST") {
    const tipo = url.searchParams.get("grant_type");
    const cuerpo = await leerJson(req);
    if (tipo === "password") {
      const u = usuarios.get(String(cuerpo.email ?? "").toLowerCase());
      if (!u || cuerpo.password !== CONTRASENA) return responder(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      const sid = randomUUID();
      sesiones.set(sid, { usuario: u, aal: "aal1", amr: [{ method: "password", timestamp: ahora() }] });
      return responder(res, 200, emitir(sid));
    }
    if (tipo === "refresh_token") {
      const sid = refrescos.get(cuerpo.refresh_token);
      if (!sid) return responder(res, 400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
      refrescos.delete(cuerpo.refresh_token);
      return responder(res, 200, emitir(sid));
    }
  }
  const c = claimsDe(req);
  const s = c ? sesiones.get(c.session_id) : null;
  if (ruta === "/user" && req.method === "GET") return s ? responder(res, 200, objetoUsuario(s.usuario)) : responder(res, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
  if (ruta === "/logout" && req.method === "POST") { if (c) sesiones.delete(c.session_id); res.writeHead(204, CORS); return res.end(); }
  if (ruta === "/factors" && req.method === "POST") {
    if (!s) return responder(res, 401, { code: 401, msg: "invalid JWT" });
    const secreto = new OTPAuth.Secret({ size: 20 }).base32;
    const f = { id: randomUUID(), tipo: "totp", estado: "unverified", secreto };
    s.usuario.factores = s.usuario.factores.filter((x) => x.estado === "verified");
    s.usuario.factores.push(f);
    const uri = `otpauth://totp/Kanten%20Ops:${encodeURIComponent(s.usuario.email)}?secret=${secreto}&issuer=Kanten%20Ops`;
    return responder(res, 200, { id: f.id, type: "totp", friendly_name: "Aplicación", totp: { qr_code: `data:image/svg+xml;utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><rect width='160' height='160' fill='%23fff'/><text x='8' y='84' font-size='11'>QR simulado</text></svg>`, secret: secreto, uri } });
  }
  const m = ruta.match(/^\/factors\/([^/]+)\/(challenge|verify)$/);
  if (m && req.method === "POST") {
    if (!s) return responder(res, 401, { code: 401, msg: "invalid JWT" });
    const f = s.usuario.factores.find((x) => x.id === m[1]);
    if (!f) return responder(res, 404, { code: 404, msg: "Factor not found" });
    const cuerpo = await leerJson(req);
    if (m[2] === "challenge") { const id = randomUUID(); retos.set(id, f.id); return responder(res, 200, { id, type: "totp", expires_at: ahora() + 300 }); }
    if (retos.get(cuerpo.challenge_id) !== f.id || !totpValido(f.secreto, String(cuerpo.code ?? ""))) return responder(res, 400, { code: 400, error_code: "mfa_verification_failed", msg: "Invalid TOTP code entered" });
    f.estado = "verified";
    // La misma sesión sube a aal2 y el amr «totp» lleva la hora de esta verificación.
    s.aal = "aal2";
    s.amr = [...s.amr.filter((a) => a.method !== "totp"), { method: "totp", timestamp: ahora() }];
    return responder(res, 200, emitir(c.session_id));
  }
  return responder(res, 404, { code: 404, msg: `Ruta no simulada: ${req.method} ${ruta}` });
}

const URL_REST = `http://127.0.0.1:${PUERTO_REST}`;
function proxy(req, res, url) {
  const destino = httpRequest({ host: "127.0.0.1", port: PUERTO_REST, path: url.pathname.replace(/^\/rest\/v1/, "") + url.search, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${PUERTO_REST}` } }, (r) => {
    res.writeHead(r.statusCode ?? 502, { ...r.headers, ...CORS });
    r.pipe(res);
  });
  destino.on("error", (e) => responder(res, 502, { message: `PostgREST no responde: ${e.message}` }));
  req.pipe(destino);
}

// ---- Función de borde «acceso» ----
const depAcceso = {
  usuario: async (token) => {
    try {
      const [cab, carga, firma] = String(token).split(".");
      if (createHmac("sha256", SECRETO_JWT).update(`${cab}.${carga}`).digest("base64url") !== firma) return null;
      const c = JSON.parse(Buffer.from(carga, "base64url").toString());
      if (c.exp < ahora() || !sesiones.has(c.session_id)) return null;
      return { id: c.sub, sessionId: c.session_id, aal2: c.aal === "aal2" };
    } catch { return null; }
  },
  rpc: async (nombre, args) => {
    const r = await fetch(`${URL_REST}/rpc/${nombre}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${tokenServicio()}`, "content-profile": "api" }, body: JSON.stringify(args) });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw Object.assign(new Error(j?.message ?? `HTTP ${r.status}`), { code: j?.code });
    return j;
  },
  generarRegistro: generateRegistrationOptions, verificarRegistro: verifyRegistrationResponse,
  generarAutenticacion: generateAuthenticationOptions, verificarAutenticacion: verifyAuthenticationResponse,
  ahora: () => new Date(), rpID: "localhost", rpName: "Kanten Ops", origenes: [APP],
};

cargarRest();
function cargarRest() {
  const conf = join(tmpdir(), `postgrest-${DB}.conf`);
  writeFileSync(conf, [
    `db-uri = "postgres://authenticator@localhost:${PG_PUERTO}/${DB}"`, `db-schemas = "api"`, `db-anon-role = "anon"`,
    `jwt-secret = "${SECRETO_JWT}"`, `server-port = ${PUERTO_REST}`, `server-host = "127.0.0.1"`, `db-pool = 8`, `log-level = "warn"`,
  ].join("\n"));
  const rest = spawn(POSTGREST, [conf], { stdio: "inherit" });
  rest.on("exit", (c) => { console.error(`PostgREST terminó (${c})`); process.exit(1); });
  process.on("SIGTERM", () => { rest.kill(); process.exit(0); });
  process.on("SIGINT", () => { rest.kill(); process.exit(0); });
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  try {
    if (url.pathname.startsWith("/auth/v1/")) return await auth(req, res, url);
    if (url.pathname.startsWith("/rest/v1/")) return proxy(req, res, url);
    if (url.pathname.startsWith("/functions/v1/acceso")) {
      const ruta = url.pathname.replace(/^\/functions\/v1\/acceso/, "") || "/";
      const r = await manejar(depAcceso, (req.headers.authorization ?? "").replace(/^Bearer /i, "") || null, ruta, await leerJson(req));
      return responder(res, r.estado, r.cuerpo);
    }
    if (url.pathname === "/salud") return responder(res, 200, { ok: true });
    responder(res, 404, { message: "No simulado" });
  } catch (e) {
    responder(res, 500, { message: String(e) });
  }
}).listen(PUERTO, "127.0.0.1", () => {
  console.log(`Servidor simulado en http://127.0.0.1:${PUERTO}`);
  console.log(`CLAVE_ANONIMA=${claveAnonima()}`);
  console.log(`TOTP_ADMIN=${TOTP_ADMIN_A}`);
});
