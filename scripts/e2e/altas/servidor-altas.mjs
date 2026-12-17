#!/usr/bin/env node
// Servidor local de pruebas que imita la forma de un proyecto de Supabase, para recorrer la app en
// un navegador sin Docker ni proyecto alojado. NO es Supabase ni sustituye su verificación:
//
//   /rest/v1/*  PostgREST real (binario oficial) contra la base local app_kanten.
//   /auth/v1/*  Imitación mínima de GoTrue: contraseña, renovación, cierre de sesión y segundo factor
//               TOTP. Firma los tokens con un secreto de prueba y les añade los claims que emite el hook
//               real de la base (app.custom_access_token_hook), como haría Supabase Auth.
//
//   /functions/v1/asistente  El MISMO núcleo del asistente (supabase/functions/_shared/asistente.ts) con un DOBLE
//               del modelo: busca en la base de conocimiento y contesta citando el primer procedimiento. No
//               llama a ningún modelo real. Lee con el JWT de la persona y registra con el rol de servicio.
//   /functions/v1/cobro/*    Los MISMOS manejadores de cobro (supabase/functions/_shared/cobro) contra la base
//               local, con un Stripe SIMULADO en memoria y una página de pago simulada (/stripe-simulado/pagar).
//               El «pago» entrega al receptor un evento firmado, como haría Stripe.
//
// VARIANTE DEL BLOQUE ALTAS (generada a partir de servidor-simulado.mjs): además imita
//   /functions/v1/alta-invitacion  con la MISMA lógica que se despliega (supabase/functions/_shared/alta.ts), o,
//               con E2E_DENO=<binario de deno>, con la función REAL (supabase/functions/alta-invitacion/index.ts)
//               ejecutada bajo Deno, que habla con este mismo servidor como con Supabase;
//   /auth/v1/admin/users  la API de administración de cuentas que esa función usa (crear, borrar, cambiar contraseña),
//               solo con la «clave de servicio» (un JWT de prueba firmado con el secreto de prueba).
//   Guarda la contraseña de cada cuenta nueva y, al recuperar un acceso, revoca los tokens de renovación de la cuenta.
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
import { responder as responderAsistente } from "../../../supabase/functions/_shared/asistente.ts";
import { abrirPortal, crearCheckout, estadoCobro, recibirWebhook } from "../../../supabase/functions/_shared/cobro/manejadores.ts";
import { crearDbCobro } from "../../../supabase/functions/_shared/cobro/db.ts";
import { firmarCuerpo } from "../../../supabase/functions/_shared/cobro/firma_webhook.ts";
import { MODULOS, BASE, AJUSTE_MINIMO } from "../../../supabase/functions/_shared/cobro/catalogo.ts";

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
  // Los administradores de las empresas del recorrido y de la demostración tienen el mismo factor de prueba. El de
  // «Otra Empresa Simulada» no: da de alta el suyo en el recorrido.
  for (const u of usuarios.values()) {
    if (/^admin@(piloto|aurora|talleres|faro|brujula)\.test$/.test(u.email) || u.email === "plataforma@kanten-demo.test" || u.email === "plataforma@piloto.test") u.factores.push({ id: randomUUID(), tipo: "totp", estado: "verified", secreto: TOTP_ADMIN_A });
  }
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
    rpc: async (nombre, args) => {
      const r = await rpcServicio(nombre, args);
      // El número de sesiones cerradas es el de tokens de renovación de esta simulación (la base de la prueba no tiene auth.sessions).
      if (nombre === "cerrar_sesiones_cuenta" && !r.error) return { data: revocarRefrescos(args.p_user), error: null };
      return r;
    },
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


function revocarRefrescos(idUsuario) {
  let n = 0;
  for (const [t, v] of refrescos) if (v.id === idUsuario) { refrescos.delete(t); n++; }
  return n;
}

// ---- API de administración de cuentas (solo con la clave de servicio) ----
async function admin(req, res, url) {
  const t = (req.headers.authorization ?? "").replace(/^Bearer /i, "");
  let claims = null;
  try { const [c, p, f] = t.split("."); if (createHmac("sha256", SECRETO_JWT).update(`${c}.${p}`).digest("base64url") === f) claims = JSON.parse(Buffer.from(p, "base64url").toString()); } catch { /* sin token */ }
  if (claims?.role !== "service_role") return responder(res, 403, { code: 403, error_code: "not_admin", msg: "User not allowed" });
  const ruta = url.pathname.replace(/^\/auth\/v1\/admin/, "");
  if (ruta === "/users" && req.method === "POST") {
    const c = await leerJson(req);
    const correo = String(c.email ?? "").toLowerCase();
    if (usuarios.has(correo)) return responder(res, 422, { code: 422, error_code: "email_exists", msg: "A user with this email address has already been registered" });
    const id = randomUUID();
    sql(`insert into auth.users (id, email) values ('${id}', '${correo.replace(/'/g, "''")}')`);
    const u = { id, email: correo, factores: [], clave: String(c.password ?? "") };
    usuarios.set(correo, u);
    return responder(res, 200, objetoUsuario(u));
  }
  const m = ruta.match(/^\/users\/([0-9a-f-]{36})$/);
  if (m && req.method === "PUT") {
    const u = porId(m[1]);
    if (!u) return responder(res, 404, { code: 404, error_code: "user_not_found", msg: "User not found" });
    const c = await leerJson(req);
    if (c.password) u.clave = String(c.password);
    return responder(res, 200, objetoUsuario(u));
  }
  if (m && req.method === "DELETE") {
    const u = porId(m[1]);
    if (u) { usuarios.delete(u.email); revocarRefrescos(u.id); sql(`delete from auth.users where id = '${u.id}'`); }
    return responder(res, 200, {});
  }
  return responder(res, 404, { code: 404, msg: `Ruta de administración no simulada: ${req.method} ${ruta}` });
}

// ---- Función REAL bajo Deno (E2E_DENO) ----
const DENO = process.env.E2E_DENO;
const PUERTO_DENO = PUERTO + 2;
let llamadasDeno = 0;
const hijosDeno = [];
if (DENO) {
  const anon = claveAnonima();
  const entorno = { ...process.env };
  for (const k of ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"]) delete entorno[k];
  const h = spawn(DENO, ["run", "--config", "scripts/e2e-fichaje/deno.json", "--allow-net", "--allow-env", "--allow-read", "scripts/e2e-fichaje/deno-lanzador.ts", "alta-invitacion"], {
    stdio: "inherit", cwd: join(import.meta.dirname, "../../.."),
    env: { ...entorno, NO_PROXY: "127.0.0.1,localhost", PUERTO_FUNCION: String(PUERTO_DENO), SUPABASE_URL: `http://127.0.0.1:${PUERTO}`, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: CLAVE_SERVICIO },
  });
  h.on("exit", (c) => { console.error(`Deno alta-invitacion terminó (${c})`); process.exit(1); });
  hijosDeno.push(h);
}
function reenviarADeno(req, res) {
  if (req.method !== "OPTIONS") llamadasDeno++;
  const d = httpRequest({ host: "127.0.0.1", port: PUERTO_DENO, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${PUERTO_DENO}` } },
    (r) => { res.writeHead(r.statusCode ?? 502, { ...r.headers, ...CORS }); r.pipe(res); });
  d.on("error", (e) => responder(res, 502, { message: `Función Deno alta-invitacion no disponible: ${e}` }));
  req.pipe(d);
}

function proxy(req, res, url) {
  if (req.method === "POST" && url.pathname.endsWith("/rpc/cerrar_sesiones_cuenta")) {
    // Cerrar las sesiones de una cuenta: la base lo autoriza (solo la clave de servicio) y aquí se invalidan los
    // tokens de renovación de la simulación; la respuesta dice cuántos fueron (la base de prueba no tiene auth.sessions).
    leerJson(req).then(async (c) => {
      const r = await fetch(`http://127.0.0.1:${PUERTO_REST}/rpc/cerrar_sesiones_cuenta`, { method: "POST", headers: { ...Object.fromEntries(Object.entries(req.headers).filter(([k]) => ["authorization", "content-type", "content-profile", "accept-profile", "apikey"].includes(k))) }, body: JSON.stringify(c) });
      if (!r.ok) return responder(res, r.status, await r.json().catch(() => ({})));
      responder(res, 200, revocarRefrescos(c.p_user));
    });
    return;
  }
  const destino = httpRequest({ host: "127.0.0.1", port: PUERTO_REST, path: url.pathname.replace(/^\/rest\/v1/, "") + url.search, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${PUERTO_REST}` } }, (r) => {
    res.writeHead(r.statusCode ?? 502, { ...r.headers, ...CORS });
    r.pipe(res);
  });
  destino.on("error", (e) => responder(res, 502, { message: `PostgREST no responde: ${e.message}` }));
  req.pipe(destino);
}

// ------------------------------------------------------------------------------------------------
// Funciones de borde simuladas
// ------------------------------------------------------------------------------------------------
const APP = process.env.E2E_APP ?? "http://localhost:3100";
const URL_REST = `http://127.0.0.1:${PUERTO_REST}`;
const rpc = async (nombre, cuerpo, token) => {
  const r = await fetch(`${URL_REST}/rpc/${nombre}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(cuerpo ?? {}) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message ?? `HTTP ${r.status}`);
  return j;
};
const tokenServicio = () => firmar({ role: "service_role", iat: ahora(), exp: ahora() + 3600 });

// -- Asistente: doble del modelo ------------------------------------------------------------------
const modeloDoble = {
  async crear(p) {
    const ultimo = p.mensajes.at(-1);
    const usage = { input_tokens: 120, output_tokens: 60 };
    if (typeof ultimo.content === "string") {
      const pregunta = ultimo.content;
      if (/turno|horario|trabajo (hoy|mañana)/i.test(pregunta)) return { stop_reason: "tool_use", content: [{ type: "tool_use", id: "u1", name: "mis_turnos", input: {} }], usage };
      if (/vacaciones|saldo|días libres/i.test(pregunta)) return { stop_reason: "tool_use", content: [{ type: "tool_use", id: "u1", name: "mi_saldo", input: { categoria: "vacaciones" } }], usage };
      return { stop_reason: "tool_use", content: [{ type: "tool_use", id: "u1", name: "buscar_procedimientos", input: { consulta: pregunta.replace(/[¿?]/g, "").slice(0, 120) } }], usage };
    }
    const r = ultimo.content.find((b) => b.type === "tool_result");
    const nombre = p.mensajes.at(-2)?.content?.find?.((b) => b.type === "tool_use")?.name;
    if (nombre === "buscar_procedimientos") {
      try {
        const lista = JSON.parse(r.content);
        const x = lista[0];
        return { stop_reason: "end_turn", content: [{ type: "text", text: `Respuesta del doble del modelo (sin modelo real). El procedimiento más cercano es «${x.titulo}»: ${x.resumen} [P:${x.slug}]` }], usage };
      } catch {
        return { stop_reason: "end_turn", content: [{ type: "text", text: "Respuesta del doble del modelo: no he encontrado un procedimiento sobre eso en la base de conocimiento." }], usage };
      }
    }
    if (nombre === "mi_saldo") {
      let dias = r.content;
      try { dias = JSON.parse(r.content).saldo ?? dias; } catch { /* el texto crudo basta */ }
      return { stop_reason: "end_turn", content: [{ type: "text", text: `Respuesta del doble del modelo. Tu saldo de vacaciones es ${dias} días [S:vacaciones]` }], usage };
    }
    return { stop_reason: "end_turn", content: [{ type: "text", text: `Respuesta del doble del modelo. Estos son tus próximos turnos: ${String(r.content).slice(0, 200)}` }], usage };
  },
};
function datosDe(token) {
  return {
    buscarProcedimientos: (q, sector) => rpc("kb_buscar", { p_q: q, p_sector: sector ?? null, p_limite: 8 }, token),
    leerProcedimiento: async (slug) => {
      const r = await fetch(`${URL_REST}/kb_procedimientos?slug=eq.${encodeURIComponent(slug)}&limit=1`, { headers: { authorization: `Bearer ${token}` } });
      return (await r.json())[0] ?? null;
    },
    misTurnos: async (d, h) => (await rpc("mis_turnos", { p_desde: `${d}T00:00:00Z`, p_hasta: `${h}T00:00:00Z` }, token)).map((t) => ({ turno_ref: t.turno_ref, inicio: t.inicio, fin: t.fin })),
    misFichajes: async (d, h) => (await rpc("mis_turnos", { p_desde: `${d}T00:00:00Z`, p_hasta: `${h}T00:00:00Z` }, token)).map((t) => ({ inicio_turno: t.inicio, entrada: t.entrada, salida: t.salida, cruce: t.cruce })),
    miSaldo: async (c) => {
      const perfil = await rpc("mi_perfil", {}, token);
      const wr = perfil.trabajadores?.[0]?.worker_ref;
      return wr ? Number(await rpc("saldo_ausencia", { p_worker_ref: wr, p_categoria: c }, token)) : null;
    },
  };
}
async function asistente(req, res) {
  const token = (req.headers.authorization ?? "").replace(/^Bearer /i, "");
  const s = usuarioDelToken(req);
  const c = s?.claims;
  if (!c?.kanten_tenant_id || !c?.kanten_rol) return responder(res, 401, { ok: false, error: "no_autenticado", mensaje: "Inicia sesión para usar el asistente." });
  const entrada = await leerJson(req);
  const servicio = tokenServicio();
  const dep = {
    modelo: modeloDoble, nombreModelo: "doble-del-modelo (simulado)", datos: datosDe(token),
    registro: {
      registrar: (r) => rpc("asistente_registrar", { p: r }, servicio),
      proponer: (p) => rpc("asistente_proponer", { p }, servicio),
    },
    moduloActivo: async () => ((await rpc("mi_perfil", {}, token)).modulos ?? []).includes("asistente_ia"),
  };
  const salida = await responderAsistente(dep, { id: c.sub, tenant_id: c.kanten_tenant_id, rol: c.kanten_rol }, entrada);
  responder(res, salida.estado, salida.cuerpo);
}

// -- Cobro: Stripe simulado ------------------------------------------------------------------------
const SECRETO_WEBHOOK = "whsec_simulado_solo_para_esta_maquina";
const consultaCobro = async (texto, params) => {
  const lit = (v) => (v === null ? "null" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
  const q = `select to_jsonb(t.r) from (${texto.replace(/\$(\d+)/g, (_m, n) => lit(params[Number(n) - 1]))}) t`;
  const out = execFileSync(PSQL, ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-p", PG_PUERTO, "-U", "postgres", "-d", DB, "-c", `begin; set local role kanten_cobro; ${q}; commit;`], { encoding: "utf8" }).trim();
  return [{ r: out === "" ? null : JSON.parse(out.split("\n").filter((l) => l.trim() !== "" && l !== "BEGIN" && l !== "SET" && l !== "COMMIT").at(-1) ?? "null") }];
};
const dbCobro = crearDbCobro(consultaCobro);
const stripeSesiones = new Map();
const todosLosPrecios = [BASE, ...Object.values(MODULOS), AJUSTE_MINIMO];
const registroLlamadasStripe = [];
function formulario(texto) {
  const o = {};
  for (const [k, v] of new URLSearchParams(texto)) o[k] = v;
  return o;
}
// Un Stripe de pega: responde solo lo que el cobro de Kanten le pide.
const fetchStripeSimulado = async (url, init = {}) => {
  const u = new URL(url);
  const cuerpo = init.body ? formulario(String(init.body)) : {};
  registroLlamadasStripe.push(`${init.method ?? "GET"} ${u.pathname}`);
  const json = (estado, o) => new Response(JSON.stringify({ livemode: false, ...o }), { status: estado, headers: { "content-type": "application/json" } });
  if (u.pathname === "/v1/prices") {
    const claves = [...u.searchParams].filter(([k]) => k.startsWith("lookup_keys")).map(([, v]) => v);
    return json(200, { object: "list", data: todosLosPrecios.filter((l) => claves.includes(l.lookup_key)).map((l) => ({ id: `price_sim_${l.lookup_key}`, lookup_key: l.lookup_key, unit_amount: l.centimos, currency: "eur", livemode: false })) });
  }
  if (u.pathname === "/v1/customers") return json(200, { id: `cus_sim${randomBytes(5).toString("hex")}`, name: cuerpo.name });
  if (u.pathname === "/v1/checkout/sessions") {
    const id = `cs_test_sim_${randomBytes(6).toString("hex")}`;
    const lineas = [];
    for (let i = 0; cuerpo[`line_items[${i}][price]`]; i++) lineas.push({ price: cuerpo[`line_items[${i}][price]`], quantity: Number(cuerpo[`line_items[${i}][quantity]`]) });
    stripeSesiones.set(id, { id, customer: cuerpo.customer, lineas, success_url: cuerpo.success_url.replace("{CHECKOUT_SESSION_ID}", id), cancel_url: cuerpo.cancel_url });
    return json(200, { id, url: `http://127.0.0.1:${PUERTO}/stripe-simulado/pagar?s=${id}` });
  }
  if (u.pathname === "/v1/billing_portal/sessions") return json(200, { id: "bps_sim", url: `${cuerpo.return_url}?desde_portal=1` });
  return json(404, { error: { type: "invalid_request_error", message: `Ruta no simulada ${u.pathname}` } });
};
const secretosCobro = { STRIPE_SECRET_KEY: "sk_test_simulado0000000000", STRIPE_WEBHOOK_SECRET: SECRETO_WEBHOOK, KANTEN_APP_URL: APP };
const depCobro = () => ({
  usuario: async (t) => {
    try {
      const [cab, carga, firma] = String(t).split(".");
      if (createHmac("sha256", SECRETO_JWT).update(`${cab}.${carga}`).digest("base64url") !== firma) return null;
      const c = JSON.parse(Buffer.from(carga, "base64url").toString());
      return c.exp < ahora() ? null : { id: c.sub, mfa: c.aal === "aal2" };
    } catch { return null; }
  },
  db: dbCobro, secretos: secretosCobro, fetchFn: fetchStripeSimulado, stripeBaseUrl: "https://stripe.simulado.invalid",
});
async function cobro(req, res, url) {
  const ruta = url.pathname.replace(/\/+$/, "").split("/").pop();
  const token = (req.headers.authorization ?? "").replace(/^Bearer /i, "") || null;
  const cuerpo = req.method === "POST" ? await leerJson(req) : null;
  let r;
  if (ruta === "estado") r = await estadoCobro(token, depCobro());
  else if (ruta === "checkout") r = await crearCheckout(token, cuerpo, depCobro());
  else if (ruta === "portal") r = await abrirPortal(token, depCobro());
  else if (ruta === "llamadas") r = { status: 200, cuerpo: { llamadas: registroLlamadasStripe } };
  else r = { status: 404, cuerpo: { error: "ruta_desconocida" } };
  responder(res, r.status, r.cuerpo);
}
// La «página de Stripe»: un botón de pagar que entrega al receptor los eventos firmados.
async function paginaPago(req, res, url) {
  const id = url.searchParams.get("s");
  const ses = stripeSesiones.get(id);
  if (!ses) { res.writeHead(404, CORS); return res.end("Sesión de pago simulada desconocida"); }
  if (req.method === "GET") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(`<!doctype html><meta charset="utf-8"><title>Pago simulado</title><body style="font-family:sans-serif;max-width:480px;margin:60px auto"><h1>Pago simulado de Stripe</h1><p>Página de prueba que imita el pago: no se cobra nada ni se contacta con Stripe.</p><form method="post" action="/stripe-simulado/pagar?s=${id}"><button id="pagar" style="padding:12px 20px;font-size:16px">Pagar con la tarjeta de prueba</button></form> <a href="${ses.cancel_url}">Cancelar</a>`);
  }
  const t = ahora();
  const items = ses.lineas.map((l) => {
    const linea = todosLosPrecios.find((x) => `price_sim_${x.lookup_key}` === l.price);
    return { price: { lookup_key: linea.lookup_key, unit_amount: linea.centimos, currency: "eur" }, quantity: l.quantity, current_period_start: t, current_period_end: t + 30 * 86400 };
  });
  const sub = { id: `sub_sim${randomBytes(5).toString("hex")}`, object: "subscription", customer: ses.customer, status: "active", currency: "eur", cancel_at_period_end: false, items: { data: items } };
  const enviar = async (tipo, objeto, desfase) => {
    const ev = JSON.stringify({ id: `evt_sim_${randomBytes(6).toString("hex")}`, object: "event", type: tipo, created: t + desfase, livemode: false, data: { object: objeto } });
    return recibirWebhook(ev, await firmarCuerpo(ev, SECRETO_WEBHOOK, ahora()), depCobro());
  };
  await enviar("customer.subscription.created", sub, 0);
  await enviar("checkout.session.completed", { id, object: "checkout.session", customer: ses.customer }, 1);
  res.writeHead(303, { location: ses.success_url });
  res.end();
}

cargarUsuarios();
const conf = join(tmpdir(), `postgrest-${DB}.conf`);
writeFileSync(conf, [
  `db-uri = "postgres://authenticator@localhost:${PG_PUERTO}/${DB}"`, `db-schemas = "api"`, `db-anon-role = "anon"`,
  `jwt-secret = "${SECRETO_JWT}"`, `server-port = ${PUERTO_REST}`, `server-host = "127.0.0.1"`, `db-pool = 8`, `log-level = "warn"`,
].join("\n"));
const rest = spawn(POSTGREST, [conf], { stdio: "inherit" });
rest.on("exit", (c) => { console.error(`PostgREST terminó (${c})`); process.exit(1); });
process.on("SIGTERM", () => { rest.kill(); hijosDeno.forEach((h) => h.kill()); process.exit(0); });
process.on("SIGINT", () => { rest.kill(); hijosDeno.forEach((h) => h.kill()); process.exit(0); });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  try {
    if (url.pathname.startsWith("/auth/v1/admin/")) return await admin(req, res, url);
    if (url.pathname.startsWith("/auth/v1/")) return await auth(req, res, url);
    if (url.pathname.startsWith("/rest/v1/")) return proxy(req, res, url);
    if (url.pathname === "/functions/v1/alta-invitacion") return DENO ? reenviarADeno(req, res) : await funcionAlta(req, res);
    if (url.pathname === "/e2e/runtime-funciones") return responder(res, 200, { runtime: DENO ? "deno" : "node", llamadas: llamadasDeno });
    if (url.pathname === "/functions/v1/asistente") return await asistente(req, res);
    if (url.pathname.startsWith("/functions/v1/cobro")) return await cobro(req, res, url);
    if (url.pathname === "/stripe-simulado/pagar") return await paginaPago(req, res, url);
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
