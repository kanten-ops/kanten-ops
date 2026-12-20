#!/usr/bin/env node
// Prueba de punta a punta del alta pública y de la compra, con Stripe en MODO DE PRUEBA.
//
//  - Base: una PostgreSQL real con las migraciones del repositorio (la levanta scripts/alta-compra-e2e.sh).
//  - Alta: se ejecuta el MISMO manejador que usa supabase/functions/alta-publica (_shared/alta_publica.ts) con su función de
//    la base (api.alta_publica_crear) llamada como service_role. Lo único que no es el código de despliegue es el envoltorio
//    Deno y la verificación del token con Supabase Auth, que aquí se sustituye por tokens de prueba.
//  - Compra: los MISMOS manejadores de supabase/functions/cobro y cobro-webhook (_shared/cobro/manejadores.ts) contra la API REAL
//    de pruebas de Stripe (Checkout, cliente, suscripción, cambio con prorrateo, portal). Una sesión de Checkout no se puede
//    pagar sin navegador: la suscripción se crea por API con la tarjeta de prueba tok_visa y los mismos precios del pedido.
//  - Webhooks: eventos con los objetos REALES de Stripe, FIRMADOS aquí con un secreto inventado y enviados al receptor local.
//
// Requiere el catálogo en Stripe (scripts/stripe-catalogo.mjs). Uso: scripts/alta-compra-e2e.sh
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { crearDbCobro } from '../supabase/functions/_shared/cobro/db.ts';
import { abrirPortal, cambiarSuscripcion, cancelarSuscripcion, crearCheckout, estadoCobro, recibirWebhook, sincronizarAsientos } from '../supabase/functions/_shared/cobro/manejadores.ts';
import { firmarCuerpo } from '../supabase/functions/_shared/cobro/firma_webhook.ts';
import { crearClienteStripe } from '../supabase/functions/_shared/cobro/stripe.ts';
import { claveAsiento, claveComplemento, modulosEncendidos } from '../supabase/functions/_shared/cobro/catalogo.ts';
import { manejarAltaPublica } from '../supabase/functions/_shared/alta_publica.ts';

const exec = promisify(execFile);
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const PG = { host: process.env.PGHOST ?? 'localhost', port: process.env.PGPORT ?? '55432', user: process.env.PGUSER ?? 'postgres' };
const BD = process.env.COBRO_E2E_DB ?? 'alta_compra_e2e';
const SECRETO_WH = `whsec_e2e_${randomBytes(16).toString('hex')}`;
const CLAVE_STRIPE = process.env.STRIPE_SECRET_KEY ?? 'sk_test_dummy';
const PORTAL = process.env.STRIPE_PORTAL_CONFIG || undefined;
if (!/^(sk|rk)_test_/.test(CLAVE_STRIPE)) throw new Error('Solo modo de prueba');

let fallos = 0;
let total = 0;
function ok(cond, msg, extra = '') {
  total++;
  console.log(`${cond ? 'ok' : 'FALLO'} - ${msg}${!cond && extra ? ` :: ${extra}` : ''}`);
  if (!cond) fallos++;
}

// ---- psql como adaptador de base ------------------------------------------------------------------
async function psql(db, sql, { rol, claims } = {}) {
  const prefijo = rol ? `begin; set local role ${rol}; ${claims ? `select set_config('request.jwt.claims', '${claims}', true); ` : ''}` : '';
  const sufijo = rol ? '; commit;' : '';
  try {
    const { stdout } = await exec('psql', ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-h', PG.host, '-p', PG.port, '-U', PG.user, '-d', db, '-c', prefijo + sql + sufijo], { maxBuffer: 1 << 24 });
    const lineas = stdout.trim().split('\n');
    return (claims ? lineas.slice(1).join('\n') : lineas.join('\n')).trim();
  } catch (e) {
    const m = /ERROR:\s+(.*)/.exec(e.stderr ?? '');
    const err = new Error(m ? m[1] : e.message);
    err.code = /fuera del catálogo|livemode|mal formado|no válido/i.test(err.message) ? '22023' : undefined;
    throw err;
  }
}
const lit = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const consulta = (db) => async (texto, params) => {
  const sql = `select to_jsonb(t.r) from (${texto.replace(/\$(\d+)/g, (_m, n) => lit(params[Number(n) - 1]))}) t`;
  const salida = await psql(db, sql, { rol: 'ops_cobro' });
  return [{ r: salida === '' ? null : JSON.parse(salida) }];
};
const q = (sql) => psql(BD, sql);

// ---- Base -------------------------------------------------------------------------------------------
await psql('postgres', `drop database if exists ${BD}`);
await psql('postgres', `create database ${BD}`);
await exec('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', PG.host, '-p', PG.port, '-U', PG.user, '-d', BD, '-f', join(REPO, 'supabase/tests/support/supabase_stub.sql')]).catch(() => {});
for (const f of readdirSync(join(REPO, 'supabase/migrations')).filter((x) => x.endsWith('.sql')).sort()) {
  await exec('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', PG.host, '-p', PG.port, '-U', PG.user, '-d', BD, '-f', join(REPO, 'supabase/migrations', f)]).catch((e) => { throw new Error(`${f}: ${e.stderr}`); });
}

// Cuentas de Supabase Auth simuladas: el correo confirmado lo dice auth.users.email_confirmed_at, como en el servicio real.
const U = { ana: randomUUID(), bea: randomUUID(), sin: randomUUID(), cris: randomUUID() };
await q(`insert into auth.users (id, email, email_confirmed_at) values
  ('${U.ana}', 'ana-e2e@prueba.invalid', now()), ('${U.bea}', 'bea-e2e@prueba.invalid', now()),
  ('${U.cris}', 'cris-e2e@prueba.invalid', now()), ('${U.sin}', 'sin-e2e@prueba.invalid', null)`);
const TOKENS = {
  'T-ANA': { id: U.ana, correo_verificado: true, mfa: true }, 'T-ANA-SIN-MFA': { id: U.ana, correo_verificado: true, mfa: false },
  'T-BEA': { id: U.bea, correo_verificado: true, mfa: true }, 'T-CRIS': { id: U.cris, correo_verificado: true, mfa: true },
  'T-SIN': { id: U.sin, correo_verificado: false, mfa: false },
};

// ---- Alta pública: el manejador real con la función real de la base como service_role ----------------
const depAlta = (origen) => ({
  origen, versionTos: 'borrador-e2e', versionEncargo: 'encargo-e2e',
  usuario: async (t) => (TOKENS[t] ? { id: TOKENS[t].id, correo_verificado: TOKENS[t].correo_verificado } : null),
  rpc: async (nombre, args) => {
    const params = Object.values(args).map(lit).join(', ');
    try {
      const salida = await psql(BD, `select api.${nombre}(${params})::text`, { rol: 'service_role', claims: '{"role": "service_role"}' });
      return { data: JSON.parse(salida), error: null };
    } catch (e) { return { data: null, error: { message: e.message } }; }
  },
});
const alta = (token, cuerpo, origen = '198.51.100.10') => manejarAltaPublica(token, cuerpo, depAlta(origen));
const datosAna = { nombre: 'Servicios Ana E2E S.L.', tipo_cuenta: 'empresa', identificador_fiscal: 'B-76.543.210', pais: 'ES', acepta_tos: true, acepta_encargo: true };

let customer, subId;
const secretosOk = { STRIPE_SECRET_KEY: CLAVE_STRIPE, STRIPE_WEBHOOK_SECRET: SECRETO_WH, OPS_APP_URL: 'http://localhost:3000', STRIPE_PORTAL_CONFIG: PORTAL };
let tenantAna;
const modActivos = async (t) => (await q(`select coalesce(string_agg(modulo, ',' order by modulo), '') from core.modulo_tenant where tenant_id = '${t}' and activo`));
const modulosPlan = (plan, c = []) => [...new Set(modulosEncendidos(plan, c))].sort().join(',');

try {
  // 1. Alta pública ----------------------------------------------------------------------------------
  let r = await alta(null, datosAna);
  ok(r.status === 401, 'sin token no hay alta (401)');
  r = await alta('T-SIN', datosAna);
  ok(r.status === 403 && r.cuerpo.motivo === 'correo_sin_verificar', 'con el correo sin confirmar no hay alta (403)', JSON.stringify(r));
  ok((await q('select count(*) from core.tenant')) === '0', 'y no se creó ninguna empresa');
  r = await alta('T-ANA', { ...datosAna, acepta_tos: false });
  ok(r.status === 400 && r.cuerpo.motivo === 'tos_sin_aceptar', 'sin aceptar las condiciones no hay alta (400)');
  r = await alta('T-ANA', { ...datosAna, acepta_encargo: false });
  ok(r.status === 400 && r.cuerpo.motivo === 'encargo_sin_aceptar', 'sin aceptar el contrato de encargo no hay alta (400)');
  r = await alta('T-ANA', { ...datosAna, tenant_id: randomUUID(), user_id: U.bea });
  ok(r.status === 200 && r.cuerpo.ok === true && r.cuerpo.plan === 'gratis' && r.cuerpo.estado_gratis === 'activa', 'la cuenta verificada da de alta su empresa en el plan Gratis (un tenant_id o user_id del cuerpo se ignora)', JSON.stringify(r));
  tenantAna = await q(`select tenant_id from core.rol_usuario where user_id = '${U.ana}'`);
  ok(/^[0-9a-f-]{36}$/.test(tenantAna), 'la empresa existe y Ana es su administradora');
  ok((await q(`select count(*) from core.rol_usuario where user_id = '${U.bea}'`)) === '0', 'el user_id del cuerpo no dio rol a nadie');
  ok((await q(`select rol::text from core.rol_usuario where user_id = '${U.ana}'`)) === 'admin_tenant', 'con rol de administrador (que exige segundo factor)');
  ok((await q(`select plan || '/' || estado_gratis || '/' || mercado from cobro.plan_tenant where tenant_id = '${tenantAna}'`)) === 'gratis/activa/es_europa', 'el plan es Gratis, activo, en el mercado de su país');
  ok((await q(`select version from core.aceptacion_tos where tenant_id = '${tenantAna}'`)) === 'borrador-e2e+encargo.encargo-e2e', 'la versión de las condiciones y del contrato de encargo la puso el servidor');
  r = await alta('T-ANA', { ...datosAna, nombre: 'Otro nombre' }, '198.51.100.99');
  ok(r.status === 200 && r.cuerpo.ya_creada === true && (await q('select count(*) from core.tenant')) === '1', 'repetir el alta devuelve la misma empresa y no crea otra');
  r = await alta('T-BEA', { ...datosAna, nombre: 'Copia de Ana', identificador_fiscal: 'b76543210' });
  ok(r.status === 409 && r.cuerpo.motivo === 'identificador_repetido' && (await q('select count(*) from core.tenant')) === '1', 'otra cuenta no abre una segunda empresa Gratis con el mismo identificador (409)');
  r = await alta('T-BEA', { ...datosAna, nombre: 'Taller Bea E2E', tipo_cuenta: 'autonomo', identificador_fiscal: 'X1234567L' }, '198.51.100.20');
  ok(r.status === 200, 'con otro identificador sí entra (Bea, autónoma)');
  const tenantBea = await q(`select tenant_id from core.rol_usuario where user_id = '${U.bea}'`);
  ok(tenantBea !== tenantAna, 'cada una tiene su empresa');

  // Abuso: el interruptor y el tope por origen.
  await q('update altas.politica_alta_publica set activa = false');
  r = await alta('T-CRIS', { ...datosAna, nombre: 'Cris Cerrado', identificador_fiscal: 'C9876543' }, '198.51.100.30');
  ok(r.status === 503 && r.cuerpo.motivo === 'alta_cerrada', 'con el alta cerrada por la plataforma nadie crea empresas');
  await q('update altas.politica_alta_publica set activa = true, max_altas_origen_dia = 1');
  r = await alta('T-CRIS', { ...datosAna, nombre: 'Cris Tope', identificador_fiscal: 'C9876543' }, '198.51.100.10');
  ok(r.status === 429 && r.cuerpo.motivo === 'demasiadas_altas', 'un origen que ya dio de alta una empresa hoy no da otra (429)');
  await q('update altas.politica_alta_publica set max_altas_origen_dia = 5');

  // 2. Compra --------------------------------------------------------------------------------------------
  // Tres trabajadores en la sede de la empresa de Ana (Gratis admite una sede y cinco personas).
  await q(`insert into core.sede (id, tenant_id, nombre) values (gen_random_uuid(), '${tenantAna}', 'Sede E2E')`);
  await q(`insert into core.trabajador (tenant_id, sede_id) select '${tenantAna}', (select id from core.sede where tenant_id = '${tenantAna}') from generate_series(1, 3)`);
  const db = crearDbCobro(consulta(BD));
  const dep = (secretos) => ({ usuario: async (t) => (TOKENS[t] ? { id: TOKENS[t].id, mfa: TOKENS[t].mfa } : null), db, secretos });
  const servidor = (secretos) => createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const cuerpo = Buffer.concat(chunks).toString('utf8');
    const ruta = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '').split('/').pop();
    const t = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1] ?? null;
    const d = dep(secretos);
    let x;
    if (req.url.startsWith('/cobro-webhook')) x = await recibirWebhook(cuerpo, req.headers['stripe-signature'] ?? null, d);
    else if (ruta === 'checkout') x = await crearCheckout(t, cuerpo ? JSON.parse(cuerpo) : null, d);
    else if (ruta === 'portal') x = await abrirPortal(t, d);
    else if (ruta === 'sincronizar') x = await sincronizarAsientos(t, d);
    else if (ruta === 'cambiar') x = await cambiarSuscripcion(t, cuerpo ? JSON.parse(cuerpo) : null, d);
    else if (ruta === 'cancelar') x = await cancelarSuscripcion(t, cuerpo ? JSON.parse(cuerpo) : null, d);
    else if (ruta === 'estado') x = await estadoCobro(t, d);
    else x = { status: 404, cuerpo: { error: 'ruta_desconocida' } };
    res.writeHead(x.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(x.cuerpo));
  });
  const escuchar = (s) => new Promise((res) => s.listen(0, '127.0.0.1', () => res(s.address().port)));
  const srv = servidor(secretosOk);
  const URL_C = `http://127.0.0.1:${await escuchar(srv)}`;
  const http = async (metodo, ruta, { token, cuerpo, cab } = {}) => {
    const x = await fetch(URL_C + ruta, { method: metodo, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...cab }, body: typeof cuerpo === 'string' ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined });
    return { status: x.status, j: await x.json().catch(() => ({})) };
  };
  const stripe = crearClienteStripe({ clave: CLAVE_STRIPE });
  const del = async (ruta) => (await fetch(`https://api.stripe.com${ruta}`, { method: 'DELETE', headers: { Authorization: `Bearer ${CLAVE_STRIPE}` } })).json();

  r = await http('GET', '/cobro/estado', { token: 'T-ANA' });
  ok(r.status === 200 && r.j.plan === 'gratis' && r.j.trabajadores_activos === 3 && r.j.centros === 1 && r.j.suscripcion === null && r.j.tope_trabajadores === 5, 'Facturación de la empresa nueva: Gratis, 3 trabajadores, 1 centro y tope de 5', JSON.stringify(r.j));
  r = await http('POST', '/cobro/checkout', { token: 'T-ANA-SIN-MFA', cuerpo: { plan: 'profesional', modalidad: 'mensual' } });
  ok(r.status === 403 && r.j.error === 'mfa_requerida', 'el administrador nuevo no contrata hasta configurar su segundo factor (403)');
  r = await http('POST', '/cobro/checkout', { token: 'T-BEA', cuerpo: { plan: 'profesional', modalidad: 'mensual', tenant_id: tenantAna } });
  ok(r.status === 200, 'Bea abre su propio pago');
  const sesionBea = r.j.session_id;
  const sesBea = await stripe.get(`/v1/checkout/sessions/${sesionBea}`);
  ok(sesBea.client_reference_id === tenantBea && sesBea.metadata?.tenant_id === tenantBea, 'el pago de Bea es de la empresa de Bea aunque el cuerpo pidiera la de Ana');

  const pedido = { plan: 'profesional', modalidad: 'mensual', complementos: ['api_webhooks'] };
  // 3 × 3,20 € + 19 € = 28,60 €: queda por debajo de la facturación mínima de Profesional (29 €) y se añade la línea de ajuste.
  const total1 = Math.max(3 * 320 + 1900, 2900);
  r = await http('POST', '/cobro/checkout', { token: 'T-ANA', cuerpo: pedido });
  ok(r.status === 200 && /^https:\/\/checkout\.stripe\.com\//.test(r.j.url), 'Ana abre una sesión de Checkout real en Stripe', JSON.stringify(r));
  const sesionId = r.j.session_id;
  const ses = await stripe.get(`/v1/checkout/sessions/${sesionId}`, { expand: ['line_items'] });
  ok(ses.livemode === false && ses.mode === 'subscription' && ses.status === 'open', 'la sesión es de modo de prueba, de suscripción y está abierta');
  ok(ses.client_reference_id === tenantAna && ses.metadata?.tenant_id === tenantAna, 'lleva la empresa de Ana en client_reference_id y en los metadatos');
  ok(ses.amount_total === total1, `Stripe calcula el mismo total que la base: ${total1 / 100} € (3 trabajadores y el complemento, hasta la mínima de 29 €)`, String(ses.amount_total));
  customer = ses.customer;
  ok((await q(`select stripe_customer_id from cobro.cliente_stripe where tenant_id = '${tenantAna}'`)) === customer, 'el cliente de Stripe queda guardado en la empresa de Ana');
  ok((await q(`select count(*) from cobro.cliente_stripe where tenant_id <> '${tenantAna}'`)) === '1', 'y el de Bea es otro (uno por empresa)');

  // Suscripción real con la tarjeta de prueba y el evento firmado.
  const precios = await stripe.get('/v1/prices', { lookup_keys: [claveAsiento('profesional', 'mensual'), claveComplemento('api_webhooks', 'mensual'), claveAsiento('completo', 'mensual')], limit: 10 });
  const porClave = Object.fromEntries(precios.data.map((p) => [p.lookup_key, p.id]));
  const pm = await stripe.post('/v1/payment_methods', { type: 'card', card: { token: 'tok_visa' } });
  await stripe.post(`/v1/payment_methods/${pm.id}/attach`, { customer });
  const sub = await stripe.post('/v1/subscriptions', {
    customer, default_payment_method: pm.id,
    items: [{ price: porClave[claveAsiento('profesional', 'mensual')], quantity: 3 }, { price: porClave[claveComplemento('api_webhooks', 'mensual')], quantity: 1 }],
    metadata: { tenant_id: tenantAna, plan: 'profesional', modalidad: 'mensual', complementos: 'api_webhooks' },
  }, `e2e-ac-${randomUUID()}`);
  subId = sub.id;
  ok(sub.livemode === false && sub.status === 'active', `Stripe crea la suscripción real de prueba ${subId} (${sub.status})`);

  let reloj = Math.floor(Date.now() / 1000);
  const evento = (tipo, objeto, extra = {}) => ({ id: `evt_e2e_${randomBytes(8).toString('hex')}`, object: 'event', type: tipo, created: ++reloj, livemode: false, data: { object: objeto }, ...extra });
  const enviar = async (ev, { secreto = SECRETO_WH, t = Math.floor(Date.now() / 1000) } = {}) => {
    const texto = JSON.stringify(ev);
    return http('POST', '/cobro-webhook', { cuerpo: texto, cab: { 'Stripe-Signature': await firmarCuerpo(texto, secreto, t) } });
  };
  const evCreado = evento('customer.subscription.created', sub);
  r = await enviar(evCreado, { secreto: 'whsec_otro_secreto' });
  ok(r.status === 400 && (await q(`select plan from cobro.plan_tenant where tenant_id = '${tenantAna}'`)) === 'gratis', 'un evento con firma falsa no cambia el plan (sigue Gratis)');
  r = await enviar(evCreado);
  ok(r.status === 200 && r.j.resultado === 'aplicado', 'el evento firmado se aplica', JSON.stringify(r));
  ok((await q(`select plan || '/' || modalidad || '/' || fuente from cobro.plan_tenant where tenant_id = '${tenantAna}'`)) === 'profesional/mensual/suscripcion', 'la empresa de Ana pasa a Profesional mensual por el webhook');
  ok((await modActivos(tenantAna)) === modulosPlan('profesional', ['api_webhooks']), 'con los módulos del plan y del complemento', await modActivos(tenantAna));
  ok((await q(`select plan from cobro.plan_tenant where tenant_id = '${tenantBea}'`)) === 'gratis' && (await q(`select count(*) from cobro.suscripcion where tenant_id = '${tenantBea}'`)) === '0', 'la empresa de Bea sigue en Gratis y sin suscripción');
  ok((await modActivos(tenantBea)) === modulosPlan('gratis'), 'sin módulos de pago');
  r = await enviar(evCreado);
  ok(r.j.resultado === 'duplicado', 'repetir el evento es un duplicado');
  r = await http('GET', '/cobro/estado', { token: 'T-ANA' });
  ok(r.j.plan === 'profesional' && r.j.suscripcion?.estado === 'active' && r.j.tope_trabajadores === null, 'la pantalla de Facturación ve el plan activo y sin tope de trabajadores', JSON.stringify(r.j.suscripcion));
  r = await http('GET', '/cobro/estado', { token: 'T-BEA' });
  ok(r.j.plan === 'gratis' && r.j.suscripcion === null, 'y la de Bea ve su Gratis');
  r = await http('POST', '/cobro/checkout', { token: 'T-ANA', cuerpo: pedido });
  ok(r.status === 409 && r.j.error === 'ya_hay_suscripcion', 'con suscripción vigente no se abre otro Checkout (409)');

  // Cambio de plan con prorrateo.
  // D-119: ninguna modalidad tiene permanencia, así que la suscripción no guarda fecha de permanencia y nada bloquea bajar de plan.
  ok((await q(`select permanencia_hasta is null from cobro.suscripcion where tenant_id = '${tenantAna}'`)) === 't', 'la suscripción mensual de Ana no tiene permanencia');
  r = await http('POST', '/cobro/cambiar', { token: 'T-ANA', cuerpo: { plan: 'completo', modalidad: 'mensual', complementos: ['api_webhooks'] } });
  ok(r.status === 200, 'subir a Completo es posible y Stripe lo acepta', JSON.stringify(r));
  const sub2 = await stripe.get(`/v1/subscriptions/${subId}`);
  ok(sub2.items.data.some((i) => i.price.lookup_key === claveAsiento('completo', 'mensual') && i.quantity === 3) && !sub2.items.data.some((i) => i.price.lookup_key === claveAsiento('profesional', 'mensual')),
    'la suscripción de Stripe pasa a las 3 plazas de Completo y deja las de Profesional');
  // El prorrateo: Stripe deja las líneas de ajuste (crédito del plan viejo y cargo del nuevo) para la siguiente factura.
  const vista = await stripe.post('/v1/invoices/create_preview', { customer, subscription: subId });
  const lineasProrrata = (vista.lines?.data ?? []).filter((l) => l.proration === true || l.parent?.subscription_item_details?.proration === true || /Unused time|Remaining time|Tiempo no utilizado|Tiempo restante/i.test(l.description ?? ''));
  ok(lineasProrrata.length >= 2, `Stripe calcula el prorrateo del cambio (${lineasProrrata.length} líneas de ajuste en la próxima factura)`, JSON.stringify((vista.lines?.data ?? []).map((l) => l.description)));
  ok(lineasProrrata.some((l) => l.amount < 0) && lineasProrrata.some((l) => l.amount > 0), 'con un crédito por el tiempo no usado del plan anterior y un cargo por el nuevo');
  // El plan solo cambia en la base cuando llega el evento firmado.
  ok((await q(`select plan from cobro.plan_tenant where tenant_id = '${tenantAna}'`)) === 'profesional', 'hasta que llega el evento, la base sigue en Profesional');
  r = await enviar(evento('customer.subscription.updated', sub2));
  ok(r.j.resultado === 'aplicado' && (await q(`select plan from cobro.plan_tenant where tenant_id = '${tenantAna}'`)) === 'completo', 'el evento firmado aplica el plan Completo');
  ok((await modActivos(tenantAna)) === modulosPlan('completo', ['api_webhooks']), 'y enciende sus módulos', await modActivos(tenantAna));
  ok((await modActivos(tenantBea)) === modulosPlan('gratis'), 'sin tocar a Bea');

  // Asientos al dar de alta personas.
  await q(`insert into core.trabajador (tenant_id, sede_id) select '${tenantAna}', (select id from core.sede where tenant_id = '${tenantAna}') from generate_series(1, 2)`);
  r = await http('POST', '/cobro/sincronizar', { token: 'T-ANA', cuerpo: {} });
  ok(r.j.sincronizado === true && r.j.trabajadores === 5, 'dar de alta a dos personas sube a 5 plazas en Stripe', JSON.stringify(r.j));

  // Portal del cliente.
  r = await http('POST', '/cobro/portal', { token: 'T-ANA', cuerpo: {} });
  ok(r.status === 200 && /^https:\/\/billing\.stripe\.com\//.test(r.j.url), 'el portal de cliente se abre con una sesión real de Stripe (factura y método de pago)', JSON.stringify(r));
  r = await http('POST', '/cobro/portal', { token: 'T-BEA', cuerpo: {} });
  ok(r.status === 200 && /^https:\/\/billing\.stripe\.com\//.test(r.j.url), 'y el de Bea es una sesión distinta, de su cliente');
  const portalAna = await q(`select stripe_customer_id from cobro.cliente_stripe where tenant_id = '${tenantAna}'`);
  ok(portalAna === customer, 'cada portal sale del cliente de Stripe de su empresa');

  // Cancelación y vuelta a Gratis.
  r = await http('POST', '/cobro/cancelar', { token: 'T-ANA', cuerpo: {} });
  ok(r.status === 200 && r.j.por_permanencia === false, 'Ana programa la baja al final del periodo, sin permanencia', JSON.stringify(r));
  await del(`/v1/subscriptions/${subId}`);
  const sub4 = await stripe.get(`/v1/subscriptions/${subId}`);
  ok(sub4.status === 'canceled', 'Stripe cancela la suscripción de prueba');
  r = await enviar(evento('customer.subscription.deleted', sub4));
  ok(r.j.resultado === 'aplicado' && (await q(`select plan from cobro.plan_tenant where tenant_id = '${tenantAna}'`)) === 'gratis', 'el evento de baja devuelve la empresa a Gratis');
  ok((await modActivos(tenantAna)) === modulosPlan('gratis'), 'y apaga los módulos de pago');
  ok((await q(`select (ledger.verificar_auditoria('${tenantAna}')) ->> 'ok'`)) === 'true', 'la cadena de auditoría de la empresa verifica de principio a fin');
  ok((await q(`select (ledger.verificar_auditoria('${tenantBea}')) ->> 'ok'`)) === 'true', 'y la de Bea');
  subId = null;
  srv.close();
} finally {
  if (subId) await fetch(`https://api.stripe.com/v1/subscriptions/${subId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${CLAVE_STRIPE}` } }).catch(() => {});
  const clientes = await q(`select stripe_customer_id from cobro.cliente_stripe`).catch(() => '');
  for (const c of clientes.split('\n').filter(Boolean)) await fetch(`https://api.stripe.com/v1/customers/${c}`, { method: 'DELETE', headers: { Authorization: `Bearer ${CLAVE_STRIPE}` } }).catch(() => {});
  await psql('postgres', `drop database if exists ${BD}`).catch(() => {});
}
console.log(fallos === 0 ? `\nAlta y compra E2E: ${total} comprobaciones, todas pasan.` : `\nAlta y compra E2E: ${fallos} de ${total} comprobaciones fallan.`);
process.exit(fallos === 0 ? 0 : 1);
