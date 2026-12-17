#!/usr/bin/env node
// Servidor local de pruebas que imita la forma de un proyecto de Supabase, para recorrer la app en
// un navegador sin Docker ni proyecto alojado. NO es Supabase ni sustituye su verificación:
//
//   /rest/v1/*  PostgREST real (binario oficial) contra la base local app_kanten.
//   /auth/v1/*  Imitación mínima de GoTrue: contraseña, renovación, cierre de sesión y segundo factor
//               TOTP. Firma los tokens con un secreto de prueba y les añade los claims que emite el hook
//               real de la base (app.custom_access_token_hook), como haría Supabase Auth.
//
// VARIANTE DEL BLOQUE ALTAS: además imita la función de borde alta-invitacion (/functions/v1/alta-invitacion)
// con la MISMA lógica que se despliega (supabase/functions/_shared/alta.ts), la API de administración de
// cuentas (crear, borrar, cambiar contraseña) y guarda la contraseña de cada cuenta nueva. La «clave de
// servicio» es un JWT de prueba firmado con el secreto de prueba.
//
// Solo para el equipo de desarrollo, con datos sintéticos. El secreto, las contraseñas y las claves de
// este archivo no protegen nada y no deben usarse fuera de una máquina de pruebas.
//
// Uso: node scripts/e2e/servidor-simulado.mjs   (variables: E2E_DB, E2E_PG_PORT, E2E_PUERTO, E2E_POSTGREST)
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TOTP_ADMIN_A, totpValido } from "../totp.mjs";
import { CABECERAS_CORS, manejar } from "../../../supabase/functions/_shared/alta.ts";

const DB = process.env.E2E_DB ?? "app_kanten";
const PG_PUERTO = process.env.E2E_PG_PORT ?? "55432";
const PUERTO = Number(process.env.E2E_PUERTO ?? 54321);
const PUERTO_REST = Number(process.env.E2E_PUERTO_REST ?? 54331);
const PSQL = process.env.E2E_PSQL ?? "/usr/lib/postgresql/16/bin/psql";
const POSTGREST = process.env.E2E_POSTGREST ?? "postgrest";
export const SECRETO_JWT = "secreto-de-prueba-local-no-usar-fuera-de-esta-maquina-0123456789abcdef";
const CONTRASENA = "Prueba-2026!";

const b64u = (b) => Buffer.from(b).toString("base64url");
function firmar(carga) {
  const cuerpo = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify(carga))}`;
  return `${cuerpo}.${createHmac("sha256", SECRETO_JWT).update(cuerpo).digest("base64url")}`;
}
const ahora = () => Math.floor(Date.now() / 1000);

export function claveAnonima() {
  return firmar({ iss: "supabase-local-simulado", role: "anon", iat: ahora(), exp: ahora() + 10 * 365 * 86400 });
}

function sql(consulta) {
  return execFileSync(PSQL, ["-X", "-A", "-t", "-h", "localhost", "-p", PG_PUERTO, "-U", "postgres", "-d", DB, "-c", consulta], { encoding: "utf8" }).trim();
}

// ---- Cuentas (las filas de auth.users salen de la base; la contraseña y el factor, de aquí) ----
const usuarios = new Map(); // email -> {id, email, factores: [{id, tipo, estado, secreto}]}
function cargarUsuarios() {
  for (const fila of sql("select id || '|' || email from auth.users").split("\n").filter(Boolean)) {
    const [id, email] = fila.split("|");
    usuarios.set(email, { id, email, factores: [] });
  }
  const admin = usuarios.get("admin@piloto.test");
  if (admin) admin.factores.push({ id: randomUUID(), tipo: "totp", estado: "verified", secreto: TOTP_ADMIN_A });
}
const porId = (id) => [...usuarios.values()].find((u) => u.id === id);

const refrescos = new Map(); // refresh_token -> {id, aal}
const retos = new Map(); // challenge_id -> factor_id

function objetoUsuario(u) {
  return {
    id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, created_at: "2026-01-01T00:00:00Z",
    factors: u.factores.map((f) => ({ id: f.id, factor_type: f.tipo, status: f.estado, friendly_name: "Aplicación", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" })),
  };
}

function emitirSesion(u, aal) {
  const t = ahora();
  const sesion = randomUUID();
  const base = {
    iss: "supabase-local-simulado/auth/v1", aud: "authenticated", sub: u.id, email: u.email, role: "authenticated",
    aal, amr: aal === "aal2" ? [{ method: "password", timestamp: t }, { method: "totp", timestamp: t }] : [{ method: "password", timestamp: t }],
    session_id: sesion, iat: t, exp: t + Number(process.env.E2E_CADUCIDAD_S ?? 3600),
    app_metadata: { provider: "email" }, user_metadata: {},
  };
  // Como Supabase Auth: el hook de la base añade tenant, rol y sedes del usuario.
  const evento = JSON.stringify({ user_id: u.id, claims: base }).replace(/'/g, "''");
  const claims = JSON.parse(sql(`select (app.custom_access_token_hook('${evento}'::jsonb)) -> 'claims'`));
  const refresco = randomBytes(12).toString("hex");
  refrescos.set(refresco, { id: u.id, aal });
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
function usuarioDelToken(req) {
  const t = (req.headers.authorization ?? "").replace(/^Bearer /i, "");
  try {
    const [cab, carga, firma] = t.split(".");
    if (createHmac("sha256", SECRETO_JWT).update(`${cab}.${carga}`).digest("base64url") !== firma) return null;
    const c = JSON.parse(Buffer.from(carga, "base64url").toString());
    if (c.exp < ahora()) return null;
    return { usuario: porId(c.sub), claims: c };
  } catch { return null; }
}

async function auth(req, res, url) {
  const ruta = url.pathname.replace(/^\/auth\/v1/, "");
  if (ruta === "/token" && req.method === "POST") {
    const tipo = url.searchParams.get("grant_type");
    const cuerpo = await leerJson(req);
    if (tipo === "password") {
      const u = usuarios.get(String(cuerpo.email ?? "").toLowerCase());
      if (!u || cuerpo.password !== (u.clave ?? CONTRASENA)) return responder(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      return responder(res, 200, emitirSesion(u, "aal1"));
    }
    if (tipo === "refresh_token") {
      const r = refrescos.get(cuerpo.refresh_token);
      if (!r) return responder(res, 400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
      refrescos.delete(cuerpo.refresh_token);
      return responder(res, 200, emitirSesion(porId(r.id), r.aal));
    }
  }
  if (ruta === "/user" && req.method === "GET") {
    const s = usuarioDelToken(req);
    return s?.usuario ? responder(res, 200, objetoUsuario(s.usuario)) : responder(res, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
  }
  if (ruta === "/logout" && req.method === "POST") {
    res.writeHead(204, CORS);
    return res.end();
  }
  const s = usuarioDelToken(req);
  if (ruta === "/factors" && req.method === "POST") {
    if (!s?.usuario) return responder(res, 401, { code: 401, msg: "invalid JWT" });
    const secreto = randomBytes(20).toString("hex").slice(0, 32).toUpperCase().replace(/[01889]/g, "A");
    const f = { id: randomUUID(), tipo: "totp", estado: "unverified", secreto };
    s.usuario.factores = s.usuario.factores.filter((x) => x.estado === "verified");
    s.usuario.factores.push(f);
    const uri = `otpauth://totp/Kanten%20Ops:${encodeURIComponent(s.usuario.email)}?secret=${secreto}&issuer=Kanten%20Ops`;
    return responder(res, 200, { id: f.id, type: "totp", friendly_name: "Aplicación", totp: { qr_code: `data:image/svg+xml;utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><rect width='160' height='160' fill='%23fff'/><text x='8' y='84' font-size='11'>QR simulado</text></svg>`, secret: secreto, uri } });
  }
  const m = ruta.match(/^\/factors\/([^/]+)\/(challenge|verify)$/);
  if (m && req.method === "POST") {
    if (!s?.usuario) return responder(res, 401, { code: 401, msg: "invalid JWT" });
    const f = s.usuario.factores.find((x) => x.id === m[1]);
    if (!f) return responder(res, 404, { code: 404, msg: "Factor not found" });
    const cuerpo = await leerJson(req);
    if (m[2] === "challenge") {
      const id = randomUUID();
      retos.set(id, f.id);
      return responder(res, 200, { id, type: "totp", expires_at: ahora() + 300 });
    }
    if (retos.get(cuerpo.challenge_id) !== f.id || !totpValido(f.secreto, String(cuerpo.code ?? ""))) {
      return responder(res, 400, { code: 400, error_code: "mfa_verification_failed", msg: "Invalid TOTP code entered" });
    }
    f.estado = "verified";
    return responder(res, 200, emitirSesion(s.usuario, "aal2"));
  }
  return responder(res, 404, { code: 404, msg: `Ruta no simulada: ${req.method} ${ruta}` });
}

// ---- Función de borde alta-invitacion (misma lógica que supabase/functions/alta-invitacion) ----
const CLAVE_SERVICIO = firmar({ iss: "supabase-local-simulado", role: "service_role", iat: ahora(), exp: ahora() + 10 * 365 * 86400 });

async function rpcServicio(nombre, args) {
  const r = await fetch(`http://127.0.0.1:${PUERTO_REST}/rpc/${nombre}`, {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${CLAVE_SERVICIO}`, "content-profile": "api", "accept-profile": "api" },
    body: JSON.stringify(args),
  });
  const texto = await r.text();
  let data = null;
  try { data = texto ? JSON.parse(texto) : null; } catch { data = texto; }
  return r.ok ? { data, error: null } : { data: null, error: { message: data?.message ?? texto } };
}

async function funcionAlta(req, res) {
  const cuerpo = await leerJson(req);
  const origen = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "desconocido").split(",")[0].trim();
  const dep = {
    origen,
    rpc: rpcServicio,
    async crearUsuario(correo, clave) {
      if (usuarios.has(correo)) return { error: "correo_en_uso" };
      const id = randomUUID();
      sql(`insert into auth.users (id, email) values ('${id}', '${correo.replace(/'/g, "''")}')`);
      usuarios.set(correo, { id, email: correo, factores: [], clave });
      return { id };
    },
    async borrarUsuario(id) {
      const u = porId(id);
      if (u) usuarios.delete(u.email);
      sql(`delete from auth.users where id = '${id}'`);
    },
    async cambiarClave(id, clave) {
      const u = porId(id);
      if (!u) return { error: "no existe" };
      u.clave = clave;
      return {};
    },
  };
  const r = await manejar(cuerpo, dep);
  res.writeHead(r.status, { ...CABECERAS_CORS, "content-type": "application/json" });
  res.end(JSON.stringify(r.cuerpo));
}

function proxy(req, res, url) {
  const destino = httpRequest({ host: "127.0.0.1", port: PUERTO_REST, path: url.pathname.replace(/^\/rest\/v1/, "") + url.search, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${PUERTO_REST}` } }, (r) => {
    res.writeHead(r.statusCode ?? 502, { ...r.headers, ...CORS });
    r.pipe(res);
  });
  destino.on("error", (e) => responder(res, 502, { message: `PostgREST no responde: ${e.message}` }));
  req.pipe(destino);
}

cargarUsuarios();
const conf = join(tmpdir(), `postgrest-${DB}.conf`);
writeFileSync(conf, [
  `db-uri = "postgres://authenticator@localhost:${PG_PUERTO}/${DB}"`, `db-schemas = "api"`, `db-anon-role = "anon"`,
  `jwt-secret = "${SECRETO_JWT}"`, `server-port = ${PUERTO_REST}`, `server-host = "127.0.0.1"`, `db-pool = 8`, `log-level = "warn"`,
].join("\n"));
const rest = spawn(POSTGREST, [conf], { stdio: "inherit" });
rest.on("exit", (c) => { console.error(`PostgREST terminó (${c})`); process.exit(1); });
process.on("SIGTERM", () => { rest.kill(); process.exit(0); });
process.on("SIGINT", () => { rest.kill(); process.exit(0); });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  try {
    if (url.pathname.startsWith("/auth/v1/")) return await auth(req, res, url);
    if (url.pathname.startsWith("/rest/v1/")) return proxy(req, res, url);
    if (url.pathname === "/functions/v1/alta-invitacion") return await funcionAlta(req, res);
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
