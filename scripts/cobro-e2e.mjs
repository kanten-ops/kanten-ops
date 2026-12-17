#!/usr/bin/env node
// Prueba de punta a punta del cobro con Stripe en MODO DE PRUEBA.
//
//  - Base: una PostgreSQL real (localhost:55432 por defecto) con las migraciones del repositorio y
//    una empresa sintética. Las llamadas de la función de borde van con el rol kanten_cobro.
//  - Funciones de borde: se ejecutan los MISMOS manejadores que usan supabase/functions/cobro y
//    cobro-webhook (supabase/functions/_shared/cobro/manejadores.ts) detrás de un servidor HTTP
//    local con las mismas rutas. Lo único que no es el código de despliegue es el envoltorio Deno y
//    la verificación del token de Supabase Auth, que aquí se sustituye por tokens de prueba.
//  ESTADO: adaptado al modelo por trabajador y plan SIN HABERSE EJECUTADO contra Stripe (en el entorno de construcción no hay
//  clave de prueba: el bloque PRECIOS no usa Stripe). Hay que correrlo una vez con la clave de prueba del propietario después
//  de ejecutar scripts/stripe-catalogo.mjs. Las comprobaciones de base de datos y de manejadores sí se prueban con node --test
//  y pgTAP.
//  - Stripe: la API real de pruebas (crear sesión de Checkout, cliente, suscripción, portal).
//    Una sesión de Checkout no se puede pagar sin navegador, así que la suscripción real se crea
//    por API con la tarjeta de prueba tok_visa, con los mismos precios del pedido.
//  - Webhooks: los eventos se construyen con los objetos REALES de Stripe, se FIRMAN aquí con un
//    secreto de prueba inventado (no el de ningún endpoint de Stripe) y se envían al receptor local.
//
// Uso: NODE_USE_ENV_PROXY=1 node scripts/cobro-e2e.mjs   (en este entorno la salida a Stripe va por el proxy)
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { crearDbCobro } from '../supabase/functions/_shared/cobro/db.ts';
import { abrirPortal, cambiarSuscripcion, crearCheckout, estadoCobro, recibirWebhook, sincronizarAsientos } from '../supabase/functions/_shared/cobro/manejadores.ts';
import { firmarCuerpo } from '../supabase/functions/_shared/cobro/firma_webhook.ts';
import { crearClienteStripe } from '../supabase/functions/_shared/cobro/stripe.ts';
import { claveAjuste, claveAsiento, claveComplemento, modulosEncendidos } from '../supabase/functions/_shared/cobro/catalogo.ts';

const exec = promisify(execFile);
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const PG = { host: process.env.PGHOST ?? 'localhost', port: process.env.PGPORT ?? '55432', user: process.env.PGUSER ?? 'postgres' };
const BD = process.env.COBRO_E2E_DB ?? 'pago_e2e';
const SECRETO_WH = `whsec_e2e_${randomBytes(16).toString('hex')}`;
const CLAVE_STRIPE = process.env.STRIPE_SECRET_KEY ?? 'sk_test_dummy';
if (!/^(sk|rk)_test_/.test(CLAVE_STRIPE)) throw new Error('Solo modo de prueba');

let fallos = 0;
function ok(cond, msg, extra = '') {
  console.log(`${cond ? 'ok' : 'FALLO'} - ${msg}${!cond && extra ? ` :: ${extra}` : ''}`);
  if (!cond) fallos++;
}

// ---- psql como adaptador de base ------------------------------------------------------------------
async function psql(db, sql, { rol } = {}) {
  const prefijo = rol ? `begin; set local role ${rol}; ` : '';
  const sufijo = rol ? '; commit;' : '';
  try {
    const { stdout } = await exec('psql', ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-h', PG.host, '-p', PG.port, '-U', PG.user, '-d', db, '-c', prefijo + sql + sufijo], { maxBuffer: 1 << 24 });
    // Con begin/set/commit psql solo imprime el resultado del select (-q).
    return stdout.trim();
  } catch (e) {
    const m = /ERROR:\s+(.*)/.exec(e.stderr ?? '');
    const err = new Error(m ? m[1] : e.message);
    err.code = /fuera del catálogo|livemode|mal formado|no válido/i.test(err.message) ? '22023' : undefined;
    throw err;
  }
}
const lit = (v) => (v === null ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const consulta = (db) => async (texto, params) => {
  const sql = `select to_jsonb(t.r) from (${texto.replace(/\$(\d+)/g, (_m, n) => lit(params[Number(n) - 1]))}) t`;
  const salida = await psql(db, sql, { rol: 'kanten_cobro' });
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
const TENANT = randomUUID();
const ADMIN = randomUUID();
const OPERARIO = randomUUID();
await q(`
  insert into core.tenant (id, nombre) values ('${TENANT}', 'Empresa de ensayo E2E');
  insert into auth.users (id, email) values ('${ADMIN}', 'admin-e2e@prueba.invalid'), ('${OPERARIO}', 'operario-e2e@prueba.invalid');
  insert into core.rol_usuario (user_id, tenant_id, rol) values ('${ADMIN}', '${TENANT}', 'admin_tenant'), ('${OPERARIO}', '${TENANT}', 'operario');
  insert into core.modulo_tenant (tenant_id, modulo, activo) values ('${TENANT}', 'pases_temporales', true);
  insert into core.trabajador (tenant_id) select '${TENANT}' from generate_series(1, 4);`);
const modActivos = async () => (await q(`select coalesce(string_agg(modulo, ',' order by modulo), '') from core.modulo_tenant where tenant_id = '${TENANT}' and activo`));

// ---- Servidor local con las rutas de las funciones -----------------------------------------------
const TOKENS = { 'TOKEN-ADMIN': { id: ADMIN, mfa: true }, 'TOKEN-ADMIN-SIN-MFA': { id: ADMIN, mfa: false }, 'TOKEN-OPERARIO': { id: OPERARIO, mfa: true } };
const db = crearDbCobro(consulta(BD));
function servidor(secretos) {
  const dep = { usuario: async (t) => TOKENS[t] ?? null, db, secretos };
  return createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const cuerpo = Buffer.concat(chunks).toString('utf8');
    const ruta = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '').split('/').pop();
    const t = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1] ?? null;
    let r;
    if (req.url.startsWith('/cobro-webhook')) r = req.method === 'POST' ? await recibirWebhook(cuerpo, req.headers['stripe-signature'] ?? null, dep) : { status: 405, cuerpo: {} };
    else if (ruta === 'checkout') r = await crearCheckout(t, cuerpo ? JSON.parse(cuerpo) : null, dep);
    else if (ruta === 'portal') r = await abrirPortal(t, dep);
    else if (ruta === 'sincronizar') r = await sincronizarAsientos(t, dep);
    else if (ruta === 'cambiar') r = await cambiarSuscripcion(t, cuerpo ? JSON.parse(cuerpo) : null, dep);
    else if (ruta === 'estado') r = await estadoCobro(t, dep);
    else r = { status: 404, cuerpo: { error: 'ruta_desconocida' } };
    res.writeHead(r.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(r.cuerpo));
  });
}
const escuchar = (s) => new Promise((ok) => s.listen(0, '127.0.0.1', () => ok(s.address().port)));
const pConf = servidor({ STRIPE_SECRET_KEY: CLAVE_STRIPE, STRIPE_WEBHOOK_SECRET: SECRETO_WH, KANTEN_APP_URL: 'http://localhost:3000' });
const pSin = servidor({});
const URL_C = `http://127.0.0.1:${await escuchar(pConf)}`;
const URL_S = `http://127.0.0.1:${await escuchar(pSin)}`;
const http = async (base, metodo, ruta, { token, cuerpo, cab } = {}) => {
  const r = await fetch(base + ruta, { method: metodo, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...cab }, body: typeof cuerpo === 'string' ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined });
  return { status: r.status, j: await r.json().catch(() => ({})) };
};
const stripe = crearClienteStripe({ clave: CLAVE_STRIPE });
const del = async (ruta) => (await fetch(`https://api.stripe.com${ruta}`, { method: 'DELETE', headers: { Authorization: `Bearer ${CLAVE_STRIPE}` } })).json();

let customer, subId;
try {
  // 1. Sin configurar -------------------------------------------------------------------------------
  let r = await http(URL_S, 'POST', '/cobro/checkout', { token: 'TOKEN-ADMIN', cuerpo: { plan: 'esencial', modalidad: 'mensual' } });
  ok(r.status === 503 && r.j.error === 'cobro_sin_configurar' && /Cobro sin configurar/.test(r.j.mensaje), 'sin secretos, el checkout contesta 503 «Cobro sin configurar»', JSON.stringify(r));
  r = await http(URL_S, 'POST', '/cobro-webhook', { cuerpo: '{}' });
  ok(r.status === 503 && r.j.error === 'cobro_sin_configurar', 'sin secreto de webhook, el receptor contesta 503 «Cobro sin configurar»', JSON.stringify(r));

  // 2. Permisos del Checkout ----------------------------------------------------------------------
  r = await http(URL_C, 'POST', '/cobro/checkout', { cuerpo: { plan: 'esencial' } });
  ok(r.status === 401, 'sin token: 401');
  r = await http(URL_C, 'POST', '/cobro/checkout', { token: 'TOKEN-ADMIN-SIN-MFA', cuerpo: { plan: 'esencial' } });
  ok(r.status === 403 && r.j.error === 'mfa_requerida', 'administrador sin segundo factor: 403');
  r = await http(URL_C, 'POST', '/cobro/checkout', { token: 'TOKEN-OPERARIO', cuerpo: { plan: 'esencial' } });
  ok(r.status === 403 && r.j.error === 'no_es_administrador', 'un operario no puede contratar: 403');
  r = await http(URL_C, 'POST', '/cobro/checkout', { token: 'TOKEN-ADMIN', cuerpo: { plan: 'esencial', modalidad: 'mensual', complementos: ['inventado'] } });
  ok(r.status === 422, 'un complemento que no existe: 422');

  // 3. Checkout real en Stripe (modo de prueba) ----------------------------------------------------
  // La empresa tiene 4 trabajadores activos en la base: el navegador no los envía y la función los cuenta.
  const pedido = { plan: 'profesional', modalidad: 'mensual', complementos: ['api_webhooks'], trabajadores: 99 };
  const total = 4 * 320 + 1900;
  r = await http(URL_C, 'POST', '/cobro/checkout', { token: 'TOKEN-ADMIN', cuerpo: pedido });
  ok(r.status === 200 && /^https:\/\/checkout\.stripe\.com\//.test(r.j.url), 'se crea una sesión de Checkout real en Stripe', JSON.stringify(r));
  const sesionId = r.j.session_id;
  ok(r.j.pedido?.total_recurrente_centimos === total, `el total calculado es ${total / 100} € al mes (${r.j.pedido?.total_recurrente_centimos} céntimos)`);
  const ses = await stripe.get(`/v1/checkout/sessions/${sesionId}`, { expand: ['line_items'] });
  ok(ses.livemode === false && ses.mode === 'subscription' && ses.status === 'open', 'la sesión es de modo de prueba, de suscripción y está abierta');
  ok(ses.client_reference_id === TENANT && ses.metadata?.tenant_id === TENANT, 'lleva la empresa en client_reference_id y en los metadatos');
  const lineas = ses.line_items.data.map((l) => `${l.price.lookup_key}x${l.quantity}`).sort();
  const esperadas = [`${claveAsiento('profesional', 'mensual')}x4`, `${claveComplemento('api_webhooks', 'mensual')}x1`].sort();
  ok(JSON.stringify(lineas) === JSON.stringify(esperadas), 'las líneas son los 4 trabajadores de la base y el complemento', lineas.join(' '));
  ok(ses.amount_total === total && ses.currency === 'eur', `Stripe calcula el mismo total: ${ses.amount_total} ${ses.currency}`);
  ok(ses.success_url?.includes('/facturacion/resultado?session_id='), 'vuelve a /facturacion/resultado');
  customer = ses.customer;
  ok(/^cus_/.test(customer ?? ''), `se creó el cliente de Stripe de la empresa (${customer})`);
  ok((await q(`select stripe_customer_id from cobro.cliente_stripe where tenant_id = '${TENANT}'`)) === customer, 'y la base lo guardó');
  ok((await q(`select estado || '/' || trabajadores || '/' || total_mensual_centimos from cobro.sesion_checkout where stripe_session_id = '${sesionId}'`)) === `abierta/4/${total}`, 'la sesión queda registrada como abierta');
  r = await http(URL_C, 'POST', '/cobro/checkout', { token: 'TOKEN-ADMIN', cuerpo: { plan: 'esencial', modalidad: 'mensual' } });
  ok(r.status === 200 && (await stripe.get(`/v1/checkout/sessions/${r.j.session_id}`, { expand: ['line_items'] })).line_items.data.some((l) => l.price.lookup_key === claveAjuste('mensual') && l.quantity === 1500 - 4 * 149), 'un pedido pequeño añade la línea de ajuste hasta la mínima de 15 €');
  ok((await q(`select count(*) from cobro.cliente_stripe where tenant_id = '${TENANT}'`)) === '1', 'y no se duplica el cliente de Stripe');

  // 4. Suscripción real (tarjeta de prueba) y webhook firmado ---------------------------------------
  const precios = await stripe.get('/v1/prices', { lookup_keys: [claveAsiento('profesional', 'mensual'), claveComplemento('api_webhooks', 'mensual'), claveAsiento('esencial', 'mensual'), claveAjuste('mensual')], limit: 10 });
  const porClave = Object.fromEntries(precios.data.map((p) => [p.lookup_key, p.id]));
  // Tarjeta de prueba de Stripe (token tok_visa): no se mueve dinero real.
  const pm = await stripe.post('/v1/payment_methods', { type: 'card', card: { token: 'tok_visa' } });
  await stripe.post(`/v1/payment_methods/${pm.id}/attach`, { customer });
  const sub = await stripe.post('/v1/subscriptions', {
    customer, default_payment_method: pm.id,
    items: [{ price: porClave[claveAsiento('profesional', 'mensual')], quantity: 4 }, { price: porClave[claveComplemento('api_webhooks', 'mensual')], quantity: 1 }],
    metadata: { tenant_id: TENANT },
  }, `e2e-${randomUUID()}`);
  subId = sub.id;
  ok(sub.livemode === false && sub.status === 'active', `Stripe crea la suscripción real de prueba ${subId} (${sub.status})`);
  const modulosPlan = (plan, c = []) => [...new Set([...modulosEncendidos(plan, c), 'pases_temporales'])].sort().join(',');

  let reloj = Math.floor(Date.now() / 1000);
  const evento = (tipo, objeto, extra = {}) => ({ id: `evt_e2e_${randomBytes(8).toString('hex')}`, object: 'event', type: tipo, created: ++reloj, livemode: false, data: { object: objeto }, ...extra });
  // «alterado»: se firma el cuerpo original pero se envía otro (alguien lo cambió por el camino).
  const enviar = async (ev, { secreto = SECRETO_WH, t = Math.floor(Date.now() / 1000), alterado } = {}) => {
    const texto = JSON.stringify(ev);
    return http(URL_C, 'POST', '/cobro-webhook', { cuerpo: alterado ?? texto, cab: { 'Stripe-Signature': await firmarCuerpo(texto, secreto, t) } });
  };

  const evCreado = evento('customer.subscription.created', sub);
  // Firma mala: no se aplica nada.
  r = await enviar(evCreado, { secreto: 'whsec_otro_secreto' });
  ok(r.status === 400 && r.j.error === 'firma_no_valida', 'un evento con firma de otro secreto se rechaza (400)');
  r = await enviar(evCreado, { alterado: JSON.stringify(evCreado) + ' ' });
  ok(r.status === 400, 'un cuerpo alterado después de firmar se rechaza (400)');
  r = await enviar(evCreado, { t: Math.floor(Date.now() / 1000) - 3600 });
  ok(r.status === 400 && r.j.error === 'firma_no_valida', 'una firma de hace una hora se rechaza (repetición tardía)');
  r = await http(URL_C, 'POST', '/cobro-webhook', { cuerpo: JSON.stringify(evCreado) });
  ok(r.status === 400, 'sin cabecera de firma se rechaza (400)');
  ok((await q('select count(*) from cobro.evento_webhook')) === '0' && (await q('select count(*) from cobro.suscripcion')) === '0', 'ninguno de esos intentos dejó rastro');
  ok((await modActivos()) === 'pases_temporales', 'y los módulos siguen como estaban');

  // Firma buena: se aplica.
  r = await enviar(evCreado);
  ok(r.status === 200 && r.j.resultado === 'aplicado', 'el evento firmado se aplica', JSON.stringify(r));
  ok((await modActivos()) === modulosPlan('profesional', ['api_webhooks']), 'la empresa queda con los módulos de Profesional y del complemento (más el del contrato)', await modActivos());
  ok((await q(`select estado || '/' || trabajadores || '/' || plan || '/' || modalidad || '/' || total_mensual_centimos from cobro.suscripcion where tenant_id = '${TENANT}'`)) === `active/4/profesional/mensual/${total}`, 'la suscripción local: active, 4 trabajadores, plan y modalidad');
  ok((await q(`select app.modulo_activo_en('${TENANT}', 'cuadrantes') and app.modulo_activo_en('${TENANT}', 'ausencias') and app.modulo_activo_en('${TENANT}', 'api_webhooks') and not app.modulo_activo_en('${TENANT}', 'placas_nfc')`)) === 't', 'app.modulo_activo_en lo confirma');
  const huella = async () => q(`select md5(coalesce((select row(s.*)::text from cobro.suscripcion s where tenant_id = '${TENANT}'), '') || (select string_agg(modulo || activo::text, ',' order by modulo) from core.modulo_tenant where tenant_id = '${TENANT}') || (select count(*) from ledger.auditoria_admin where tenant_id = '${TENANT}')::text)`);
  const h1 = await huella();
  const nAud1 = await q(`select count(*) from ledger.auditoria_admin where tenant_id = '${TENANT}' and accion like 'cobro.%'`);

  // Idempotencia.
  r = await enviar(evCreado);
  ok(r.status === 200 && r.j.resultado === 'duplicado', 'repetir el mismo evento contesta «duplicado»');
  r = await enviar(evCreado);
  ok(r.j.resultado === 'duplicado' && (await huella()) === h1, 'y no cambia nada: ni suscripción, ni módulos, ni auditoría');
  const x = await enviar(evento('customer.subscription.updated', sub));
  ok(x.status === 200, 'un evento nuevo con el mismo estado se acepta');
  // Dos entregas simultáneas del mismo evento: una aplica, la otra es duplicado.
  const evPar = evento('customer.subscription.updated', { ...sub, cancel_at_period_end: false });
  const par = await Promise.all([enviar(evPar), enviar(evPar), enviar(evPar)]);
  ok(par.every((p) => p.status === 200) && par.filter((p) => p.j.resultado === 'aplicado').length === 1 && par.filter((p) => p.j.resultado === 'duplicado').length === 2,
    'tres entregas simultáneas del mismo evento: una se aplica y dos son duplicado', JSON.stringify(par.map((p) => p.j.resultado)));

  // Auditoría.
  ok(nAud1 !== '0', `hay rastro de auditoría de cobro (${nAud1} anotaciones: módulos y suscripción)`);
  ok((await q(`select (ledger.verificar_auditoria('${TENANT}')) ->> 'ok'`)) === 'true', 'la cadena de auditoría de la empresa verifica');

  // Checkout completado + estado para la pantalla.
  r = await enviar(evento('checkout.session.completed', ses));
  ok(r.j.resultado === 'sesion_actualizada' && (await q(`select estado from cobro.sesion_checkout where stripe_session_id = '${sesionId}'`)) === 'completada', 'checkout.session.completed marca la sesión como completada');
  r = await http(URL_C, 'GET', '/cobro/estado', { token: 'TOKEN-ADMIN' });
  ok(r.status === 200 && r.j.suscripcion?.estado === 'active' && r.j.suscripcion.trabajadores === 4 && r.j.plan === 'profesional' && r.j.modulos_activos.includes('cuadrantes') && r.j.cobro_configurado === true, 'GET /estado devuelve lo que pintará la pantalla de resultado', JSON.stringify(r.j));
  r = await http(URL_C, 'GET', '/cobro/estado', { token: 'TOKEN-OPERARIO' });
  ok(r.status === 403, 'un operario no ve el estado de cobro');

  // Con suscripción vigente: no hay segundo Checkout; sí hay portal.
  r = await http(URL_C, 'POST', '/cobro/checkout', { token: 'TOKEN-ADMIN', cuerpo: pedido });
  ok(r.status === 409 && r.j.error === 'ya_hay_suscripcion', 'con una suscripción vigente no se abre otro Checkout (409)');
  r = await http(URL_C, 'POST', '/cobro/portal', { token: 'TOKEN-ADMIN', cuerpo: {} });
  ok(r.status === 200 && /^https:\/\/billing\.stripe\.com\//.test(r.j.url), 'el portal de cliente se abre con una sesión real de Stripe', JSON.stringify(r));

  // 5. Asientos y cambio de plan ----------------------------------------------------------------------
  await q(`insert into core.trabajador (tenant_id) select '${TENANT}' from generate_series(1, 3)`);
  ok((await q(`select pendiente from cobro.cola_asientos where tenant_id = '${TENANT}'`)) === 't', 'dar de alta a tres trabajadores deja los asientos pendientes');
  r = await http(URL_C, 'POST', '/cobro/sincronizar', { token: 'TOKEN-ADMIN', cuerpo: {} });
  ok(r.status === 200 && r.j.sincronizado === true && r.j.trabajadores === 7, 'sincronizar sube a 7 trabajadores en la suscripción real de Stripe', JSON.stringify(r));
  const sub2 = await stripe.get(`/v1/subscriptions/${subId}`);
  ok(sub2.items.data.find((i) => i.price.lookup_key === claveAsiento('profesional', 'mensual')).quantity === 7, 'Stripe tiene 7 asientos');
  ok((await q(`select pendiente from cobro.cola_asientos where tenant_id = '${TENANT}'`)) === 'f', 'y la cola queda al día');
  r = await http(URL_C, 'POST', '/cobro/cambiar', { token: 'TOKEN-ADMIN', cuerpo: { plan: 'esencial', modalidad: 'mensual', complementos: [] } });
  ok(r.status === 409 && r.j.error === 'permanencia', 'en los primeros 6 meses no se baja de plan ni se quitan complementos', JSON.stringify(r));
  r = await http(URL_C, 'POST', '/cobro/cambiar', { token: 'TOKEN-ADMIN', cuerpo: { plan: 'completo', modalidad: 'anual', complementos: ['api_webhooks'] } });
  ok(r.status === 200, 'subir a Completo anual es posible y Stripe lo acepta', JSON.stringify(r));
  const sub3 = await stripe.get(`/v1/subscriptions/${subId}`);
  const evUpd = evento('customer.subscription.updated', sub3);
  r = await enviar(evUpd);
  ok(r.j.resultado === 'aplicado' && (await modActivos()) === modulosPlan('completo', ['api_webhooks']), 'el evento de Stripe aplica el plan Completo y enciende sus módulos', await modActivos());
  // Orden: un evento anterior llega tarde.
  r = await enviar({ ...evento('customer.subscription.updated', sub), created: evUpd.created - 100, id: `evt_e2e_${randomBytes(8).toString('hex')}` });
  ok(r.j.resultado === 'obsoleto' && (await modActivos()) === modulosPlan('completo', ['api_webhooks']), 'un evento más viejo que el último aplicado se descarta (obsoleto)');
  // Producción: se rechaza.
  r = await enviar(evento('customer.subscription.updated', sub3, { livemode: true }));
  ok(r.status === 400 && r.j.error === 'solo_modo_de_prueba', 'un evento con livemode true se rechaza');
  // Un módulo desconocido en una línea de Stripe no entra: se ignora; un precio ajeno tampoco enciende nada.
  // Baja real.
  await del(`/v1/subscriptions/${subId}`);
  const sub4 = await stripe.get(`/v1/subscriptions/${subId}`);
  ok(sub4.status === 'canceled', 'Stripe cancela la suscripción de prueba');
  r = await enviar(evento('customer.subscription.deleted', sub4));
  ok(r.j.resultado === 'aplicado' && (await modActivos()) === modulosPlan('gratis'), 'customer.subscription.deleted devuelve la empresa a Gratis, apaga los módulos de pago y respeta el del contrato', await modActivos());
  ok((await q(`select estado from cobro.suscripcion where tenant_id = '${TENANT}'`)) === 'canceled', 'la suscripción local queda cancelada');
  ok((await q(`select (ledger.verificar_auditoria('${TENANT}')) ->> 'ok'`)) === 'true', 'la cadena de auditoría sigue verificando');
  r = await http(URL_C, 'GET', '/cobro/estado', { token: 'TOKEN-ADMIN' });
  ok(r.j.suscripcion?.estado === 'canceled', 'el estado muestra la cancelación');
  r = await http(URL_C, 'POST', '/cobro/checkout', { token: 'TOKEN-ADMIN', cuerpo: { plan: 'esencial', modalidad: 'mensual' } });
  ok(r.status === 200, 'tras cancelar se puede volver a contratar (la misma petición repetida devuelve la misma sesión, sin error)', JSON.stringify(r));
  const r2 = await http(URL_C, 'POST', '/cobro/checkout', { token: 'TOKEN-ADMIN', cuerpo: { plan: 'esencial', modalidad: 'mensual' } });
  ok(r2.status === 200 && r2.j.session_id === r.j.session_id, 'pulsar «Contratar» dos veces seguidas devuelve la misma sesión de Checkout');
  subId = null;
} finally {
  if (subId) await del(`/v1/subscriptions/${subId}`).catch(() => {});
  if (customer) await del(`/v1/customers/${customer}`).catch(() => {});
  pConf.close(); pSin.close();
  await psql('postgres', `drop database if exists ${BD}`).catch(() => {});
}
console.log(fallos === 0 ? '\nCobro E2E: todas las comprobaciones pasan.' : `\nCobro E2E: ${fallos} comprobaciones fallan.`);
process.exit(fallos === 0 ? 0 : 1);
