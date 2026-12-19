#!/usr/bin/env node
// Servidor local de pruebas que imita la forma de un proyecto de Supabase, para recorrer la app en
// un navegador sin Docker ni proyecto alojado. NO es Supabase ni sustituye su verificación:
//
//   /rest/v1/*  PostgREST real (binario oficial) contra la base local app_ops.
//   /auth/v1/*  Imitación mínima de GoTrue: contraseña, renovación, cierre de sesión y segundo factor
//               TOTP. Firma los tokens con un secreto de prueba y les añade los claims que emite el hook
//               real de la base (app.custom_access_token_hook), como haría Supabase Auth.
//
//   /functions/v1/asistente  El MISMO núcleo del asistente (supabase/functions/_shared/asistente.ts) con un DOBLE
//               del modelo: busca en la base de conocimiento y contesta citando el primer procedimiento. No
//               llama a ningún modelo real. Lee con el JWT de la persona y registra con el rol de servicio.
//   /functions/v1/fichaje-nfc/*  La MISMA lógica de la función «fichaje-nfc» (fichar con etiqueta, registrar etiquetas y provisión remota,
//               supabase/functions/_shared/fichaje_nfc.ts y provision_remota.ts) con la base real llamada como el rol ops_borde. Ver funcion-fichaje-nfc.mjs.
//   /functions/v1/cobro/*    Los MISMOS manejadores de cobro (supabase/functions/_shared/cobro) contra la base
//               local, con un Stripe SIMULADO en memoria y una página de pago simulada (/stripe-simulado/pagar).
//               El «pago» entrega al receptor un evento firmado, como haría Stripe.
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
import { TOTP_ADMIN_A, totpValido } from "./totp.mjs";
import { responder as responderAsistente } from "../../supabase/functions/_shared/asistente.ts";
import { abrirPortal, crearCheckout, estadoCobro, recibirWebhook } from "../../supabase/functions/_shared/cobro/manejadores.ts";
import { crearDbCobro } from "../../supabase/functions/_shared/cobro/db.ts";
import { firmarCuerpo } from "../../supabase/functions/_shared/cobro/firma_webhook.ts";
import { todasLasLineas } from "../../supabase/functions/_shared/cobro/catalogo.ts";
import { crearFuncionNfc, URL_BASE_LOCAL } from "./funcion-fichaje-nfc.mjs";

const DB = process.env.E2E_DB ?? "app_ops";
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
    if (/^admin@(piloto|aurora|talleres|faro|brujula)\.test$/.test(u.email) || u.email === "plataforma@ops-demo.test" || /^(grupo|invitado)@demo-grupo\.test$/.test(u.email)) u.factores.push({ id: randomUUID(), tipo: "totp", estado: "verified", secreto: TOTP_ADMIN_A });
  }
}
// Cuentas creadas en la base después del arranque (un recorrido que da de alta a una persona nueva): se añaden sin tocar las que ya hay.
function sincronizarUsuarios() {
  for (const fila of sql("select id || '|' || email from auth.users").split("\n").filter(Boolean)) {
    const [id, email] = fila.split("|");
    if (!usuarios.has(email)) usuarios.set(email, { id, email, factores: [] });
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
      const correo = String(cuerpo.email ?? "").toLowerCase();
      if (!usuarios.has(correo)) sincronizarUsuarios();
      const u = usuarios.get(correo);
      if (!u || cuerpo.password !== CONTRASENA) return responder(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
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
    const uri = `otpauth://totp/OpskrOn%20Ops:${encodeURIComponent(s.usuario.email)}?secret=${secreto}&issuer=OpskrOn%20Ops`;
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

function proxy(req, res, url) {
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
  if (!c?.ops_tenant_id || !c?.ops_rol) return responder(res, 401, { ok: false, error: "no_autenticado", mensaje: "Inicia sesión para usar el asistente." });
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
  const salida = await responderAsistente(dep, { id: c.sub, tenant_id: c.ops_tenant_id, rol: c.ops_rol }, entrada);
  responder(res, salida.estado, salida.cuerpo);
}

// -- Cobro: Stripe simulado ------------------------------------------------------------------------
const SECRETO_WEBHOOK = "whsec_simulado_solo_para_esta_maquina";
const consultaCobro = async (texto, params) => {
  const lit = (v) => (v === null ? "null" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
  const q = `select to_jsonb(t.r) from (${texto.replace(/\$(\d+)/g, (_m, n) => lit(params[Number(n) - 1]))}) t`;
  const out = execFileSync(PSQL, ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-p", PG_PUERTO, "-U", "postgres", "-d", DB, "-c", `begin; set local role ops_cobro; ${q}; commit;`], { encoding: "utf8" }).trim();
  return [{ r: out === "" ? null : JSON.parse(out.split("\n").filter((l) => l.trim() !== "" && l !== "BEGIN" && l !== "SET" && l !== "COMMIT").at(-1) ?? "null") }];
};
const dbCobro = crearDbCobro(consultaCobro);
const stripeSesiones = new Map();
const todosLosPrecios = todasLasLineas();
const registroLlamadasStripe = [];
function formulario(texto) {
  const o = {};
  for (const [k, v] of new URLSearchParams(texto)) o[k] = v;
  return o;
}
// Un Stripe de pega: responde solo lo que el cobro de OpskrOn le pide.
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
const secretosCobro = { STRIPE_SECRET_KEY: "sk_test_simulado0000000000", STRIPE_WEBHOOK_SECRET: SECRETO_WEBHOOK, OPS_APP_URL: APP };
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

const funcionNfc = crearFuncionNfc({ db: DB, pgPuerto: PG_PUERTO, psql: PSQL, usuarioDelToken, urlBase: process.env.E2E_NFC_URL_BASE ?? URL_BASE_LOCAL, cabeceras: CORS });

cargarUsuarios();
const conf = join(tmpdir(), `postgrest-${DB}.conf`);
writeFileSync(conf, [
  `db-uri = "postgres://authenticator@localhost:${PG_PUERTO}/${DB}"`, `db-schemas = "${process.env.E2E_DB_SCHEMAS ?? "api"}"`, `db-anon-role = "anon"`,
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
    if (url.pathname === "/functions/v1/asistente") return await asistente(req, res);
    if (url.pathname.startsWith("/functions/v1/fichaje-nfc/")) return await funcionNfc(req, res, url.pathname.replace(/^\/functions\/v1\/fichaje-nfc/, ""));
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
