import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirPortal, crearCheckout, estadoCobro, recibirWebhook, type Dependencias } from './manejadores.ts';
import { firmarCuerpo } from './firma_webhook.ts';
import { BASE, MODULOS, AJUSTE_MINIMO } from './catalogo.ts';
import type { DbCobro } from './db.ts';

const SECRETO_WH = 'whsec_prueba_no_real';
const TENANT = '11111111-1111-4111-8111-111111111111';
const ADMIN = '22222222-2222-4222-8222-222222222222';

interface Llamada { metodo: string; ruta: string; cuerpo: URLSearchParams; cab: Record<string, string> }

function montar(op: { ctx?: Record<string, unknown> | null; usuario?: { id: string; mfa: boolean } | null; secretos?: Record<string, string | undefined>; preciosFaltan?: string[]; livemode?: boolean } = {}) {
  const llamadas: Llamada[] = [];
  const dbLlamadas: string[] = [];
  const claves = [BASE, ...Object.values(MODULOS), AJUSTE_MINIMO].map((l) => l.lookup_key);
  const fetchFn = (async (url: string, init: RequestInit) => {
    const u = new URL(url);
    const cuerpo = new URLSearchParams(init.body as string ?? u.search);
    llamadas.push({ metodo: init.method!, ruta: u.pathname, cuerpo, cab: init.headers as Record<string, string> });
    const lv = op.livemode ?? false;
    let j: Record<string, unknown> = {};
    if (u.pathname === '/v1/prices') j = { object: 'list', data: claves.filter((c) => !(op.preciosFaltan ?? []).includes(c)).map((c) => ({ id: `price_${c}`, lookup_key: c, livemode: lv })) };
    if (u.pathname === '/v1/customers') j = { id: 'cus_NUEVO', livemode: lv };
    if (u.pathname === '/v1/checkout/sessions') j = { id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1', livemode: lv };
    if (u.pathname === '/v1/billing_portal/sessions') j = { id: 'bps_1', url: 'https://billing.stripe.com/p/session/x', livemode: lv };
    return new Response(JSON.stringify(j), { status: 200 });
  }) as typeof fetch;
  const db: DbCobro = {
    contexto: async () => (op.ctx === undefined ? { tenant_id: TENANT, nombre: 'Empresa SL', cliente: null, suscripcion_estado: null } : op.ctx) as never,
    asegurarCliente: async (_t, c) => { dbLlamadas.push(`cliente:${c}`); return c; },
    registrarSesion: async (_t, _u, s, _p, centros, modulos, total) => { dbLlamadas.push(`sesion:${s}:${centros}:${modulos.join('+')}:${total}`); },
    estado: async () => (op.ctx === null ? null : { tenant_id: TENANT, suscripcion: null }),
    aplicarEvento: async (e) => { dbLlamadas.push(`evento:${e.id}`); return { resultado: 'aplicado' }; },
  };
  const d: Dependencias = {
    usuario: async (t) => (t === null ? null : op.usuario === undefined ? { id: ADMIN, mfa: true } : op.usuario),
    db,
    secretos: op.secretos ?? { STRIPE_SECRET_KEY: 'sk_test_abc', STRIPE_WEBHOOK_SECRET: SECRETO_WH, KANTEN_APP_URL: 'https://app.ejemplo.test/' },
    fetchFn,
  };
  return { d, llamadas, dbLlamadas };
}

test('Checkout: crea el cliente, resuelve los precios por clave y abre la sesión con el pedido calculado', async () => {
  const { d, llamadas, dbLlamadas } = montar();
  const res = await crearCheckout('tok', { plan: 'base', centros: 3, modulos: ['cuadrantes', 'ausencias'] }, d);
  assert.equal(res.status, 200);
  assert.equal(res.cuerpo.url, 'https://checkout.stripe.com/c/pay/cs_test_1');
  const s = llamadas.find((l) => l.ruta === '/v1/checkout/sessions')!;
  assert.equal(s.cuerpo.get('mode'), 'subscription');
  assert.equal(s.cuerpo.get('customer'), 'cus_NUEVO');
  assert.equal(s.cuerpo.get('client_reference_id'), TENANT);
  assert.equal(s.cuerpo.get('line_items[0][price]'), `price_${BASE.lookup_key}`);
  assert.equal(s.cuerpo.get('line_items[0][quantity]'), '3');
  assert.equal(s.cuerpo.get('line_items[1][price]'), `price_${MODULOS.ausencias!.lookup_key}`);
  assert.equal(s.cuerpo.get('line_items[2][price]'), `price_${MODULOS.cuadrantes!.lookup_key}`);
  assert.equal(s.cuerpo.get('success_url'), 'https://app.ejemplo.test/facturacion/resultado?session_id={CHECKOUT_SESSION_ID}');
  assert.equal(s.cuerpo.get('subscription_data[metadata][tenant_id]'), TENANT);
  assert.equal(s.cuerpo.get('subscription_data[metadata][modulos]'), 'ausencias,cuadrantes');
  assert.match(s.cab['Idempotency-Key']!, /^kanten-checkout-/);
  assert.deepEqual(dbLlamadas, ['cliente:cus_NUEVO', 'sesion:cs_test_1:3:ausencias+cuadrantes:5100']);
  assert.equal((res.cuerpo.pedido as { total_centimos: number }).total_centimos, 5100);
});

test('Checkout: con pedido pequeño añade la línea de ajuste a la mínima', async () => {
  const { d, llamadas } = montar();
  await crearCheckout('tok', { centros: 1, modulos: [] }, d);
  const s = llamadas.find((l) => l.ruta === '/v1/checkout/sessions')!;
  assert.equal(s.cuerpo.get('line_items[1][quantity]'), '4000');
  assert.equal(s.cuerpo.get('line_items[1][price]'), `price_${AJUSTE_MINIMO.lookup_key}`);
});

test('Checkout: reutiliza el cliente de Stripe que ya tiene la empresa', async () => {
  const { d, llamadas } = montar({ ctx: { tenant_id: TENANT, nombre: 'Empresa SL', cliente: 'cus_YA', suscripcion_estado: null } });
  await crearCheckout('tok', { centros: 2, modulos: [] }, d);
  assert.equal(llamadas.some((l) => l.ruta === '/v1/customers'), false);
  assert.equal(llamadas.find((l) => l.ruta === '/v1/checkout/sessions')!.cuerpo.get('customer'), 'cus_YA');
});

test('Checkout: sin sesión, sin segundo factor y sin ser administrador', async () => {
  assert.equal((await crearCheckout(null, {}, montar().d)).status, 401);
  assert.equal((await crearCheckout('tok', { centros: 1 }, montar({ usuario: { id: ADMIN, mfa: false } }).d)).cuerpo.error, 'mfa_requerida');
  assert.equal((await crearCheckout('tok', { centros: 1 }, montar({ ctx: null }).d)).cuerpo.error, 'no_es_administrador');
});

test('Checkout: pedido no válido, suscripción ya vigente y catálogo sin crear', async () => {
  assert.equal((await crearCheckout('tok', { centros: 0 }, montar().d)).status, 422);
  assert.equal((await crearCheckout('tok', { centros: 1, modulos: ['inventado'] }, montar().d)).cuerpo.error, 'pedido_no_valido');
  const ya = await crearCheckout('tok', { centros: 1 }, montar({ ctx: { tenant_id: TENANT, nombre: 'E', cliente: 'cus_1', suscripcion_estado: 'active' } }).d);
  assert.equal(ya.status, 409);
  const sin = await crearCheckout('tok', { centros: 1 }, montar({ preciosFaltan: [BASE.lookup_key] }).d);
  assert.equal(sin.cuerpo.error, 'catalogo_no_creado');
});

test('«Cobro sin configurar» cuando faltan la clave o la dirección, sin llamar a Stripe', async () => {
  const a = montar({ secretos: { STRIPE_WEBHOOK_SECRET: SECRETO_WH, KANTEN_APP_URL: 'https://x.test' } });
  const r1 = await crearCheckout('tok', { centros: 1 }, a.d);
  assert.equal(r1.status, 503);
  assert.equal(r1.cuerpo.error, 'cobro_sin_configurar');
  assert.match(String(r1.cuerpo.mensaje), /Cobro sin configurar/);
  assert.equal(a.llamadas.length, 0);
  const b = montar({ secretos: { STRIPE_SECRET_KEY: 'sk_test_abc' } });
  assert.equal((await crearCheckout('tok', { centros: 1 }, b.d)).cuerpo.error, 'cobro_sin_configurar');
  assert.equal((await abrirPortal('tok', b.d)).cuerpo.error, 'cobro_sin_configurar');
  assert.equal((await recibirWebhook('{}', 'x', b.d)).cuerpo.error, 'cobro_sin_configurar');
});

test('una clave de producción se rechaza y Stripe con livemode true detiene la operación', async () => {
  const r1 = await crearCheckout('tok', { centros: 1 }, montar({ secretos: { STRIPE_SECRET_KEY: 'sk_live_xyz', KANTEN_APP_URL: 'https://x.test' } }).d);
  assert.equal(r1.status, 503);
  assert.match(String(r1.cuerpo.mensaje), /solo trabaja en modo de prueba/);
  const r2 = await crearCheckout('tok', { centros: 1 }, montar({ livemode: true }).d);
  assert.equal(r2.cuerpo.error, 'stripe');
  assert.match(String(r2.cuerpo.mensaje), /livemode/);
});

test('Portal: abre la sesión del cliente de Stripe de la empresa y vuelve a /facturacion', async () => {
  const m = montar({ ctx: { tenant_id: TENANT, nombre: 'E', cliente: 'cus_YA', suscripcion_estado: 'active' } });
  const res = await abrirPortal('tok', m.d);
  assert.equal(res.status, 200);
  const p = m.llamadas.find((l) => l.ruta === '/v1/billing_portal/sessions')!;
  assert.equal(p.cuerpo.get('customer'), 'cus_YA');
  assert.equal(p.cuerpo.get('return_url'), 'https://app.ejemplo.test/facturacion');
  assert.equal((await abrirPortal('tok', montar().d)).status, 404);
  assert.equal((await abrirPortal(null, montar().d)).status, 401);
});

test('Estado: un administrador lo ve; quien no lo es, no', async () => {
  assert.equal((await estadoCobro('tok', montar().d)).status, 200);
  assert.equal((await estadoCobro('tok', montar({ ctx: null }).d)).status, 403);
  assert.equal((await estadoCobro(null, montar().d)).status, 401);
});

test('Webhook: firma válida aplica el evento; firma mala o cuerpo alterado no llega a la base', async () => {
  const cuerpo = JSON.stringify({ id: 'evt_1', type: 'customer.subscription.updated', created: 5, livemode: false, data: { object: { id: 'sub_1', status: 'active', customer: 'cus_1', items: { data: [] } } } });
  const t = Math.floor(Date.now() / 1000);
  const m = montar();
  const ok = await recibirWebhook(cuerpo, await firmarCuerpo(cuerpo, SECRETO_WH, t), m.d);
  assert.equal(ok.status, 200);
  assert.deepEqual(m.dbLlamadas, ['evento:evt_1']);
  assert.equal((await recibirWebhook(cuerpo + ' ', await firmarCuerpo(cuerpo, SECRETO_WH, t), m.d)).cuerpo.error, 'firma_no_valida');
  assert.equal((await recibirWebhook(cuerpo, await firmarCuerpo(cuerpo, 'whsec_otro', t), m.d)).status, 400);
  assert.equal((await recibirWebhook(cuerpo, null, m.d)).status, 400);
  assert.equal(m.dbLlamadas.length, 1);
});

test('Webhook: un evento de producción se rechaza y un fallo de la base pide reintento', async () => {
  const t = Math.floor(Date.now() / 1000);
  const vivo = JSON.stringify({ id: 'evt_2', type: 'x', created: 5, livemode: true, data: { object: {} } });
  const m = montar();
  const r1 = await recibirWebhook(vivo, await firmarCuerpo(vivo, SECRETO_WH, t), m.d);
  assert.equal(r1.cuerpo.error, 'solo_modo_de_prueba');
  assert.equal(m.dbLlamadas.length, 0);
  const prueba = JSON.stringify({ id: 'evt_3', type: 'x', created: 5, livemode: false, data: { object: {} } });
  m.d.db.aplicarEvento = async () => { throw new Error('conexión caída'); };
  const r2 = await recibirWebhook(prueba, await firmarCuerpo(prueba, SECRETO_WH, t), m.d);
  assert.equal(r2.status, 500);
  m.d.db.aplicarEvento = async () => { throw Object.assign(new Error('Módulos fuera del catálogo: x'), { code: '22023' }); };
  assert.equal((await recibirWebhook(prueba, await firmarCuerpo(prueba, SECRETO_WH, t), m.d)).status, 400);
  const mala = '{no es json';
  assert.equal((await recibirWebhook(mala, await firmarCuerpo(mala, SECRETO_WH, t), m.d)).cuerpo.error, 'evento_no_valido');
});
