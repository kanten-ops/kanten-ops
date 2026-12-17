// Prueba del guion de catálogo de Stripe contra un Stripe SIMULADO (servidor local): idempotencia, precios
// periódicos y de cobro único, reemplazo de un precio cuyo importe cambia y rechazo de claves de producción.
// No habla con Stripe: lo que no prueba es la API real (ver docs/estado/precios.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { todasLasLineas, productosDelCatalogo } from '../supabase/functions/_shared/cobro/catalogo.ts';

const exec = promisify(execFile);
const SCRIPT = fileURLToPath(new URL('./stripe-catalogo.mjs', import.meta.url));

function stripeSimulado() {
  const productos = new Map();
  const precios = [];
  const configs = [];
  const llamadas = [];
  let n = 0;
  const srv = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    let cuerpo = '';
    for await (const c of req) cuerpo += c;
    const f = Object.fromEntries(new URLSearchParams(cuerpo));
    llamadas.push(`${req.method} ${url.pathname}`);
    const json = (st, o) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify({ livemode: false, ...o })); };
    if (url.pathname.startsWith('/v1/products/')) {
      const id = url.pathname.split('/').pop();
      if (req.method === 'GET') return productos.has(id) ? json(200, productos.get(id)) : json(404, { error: { message: 'No such product' } });
      Object.assign(productos.get(id), { name: f.name, description: f.description, active: f.active !== 'false' });
      return json(200, productos.get(id));
    }
    if (url.pathname === '/v1/products') { productos.set(f.id, { id: f.id, name: f.name, description: f.description, active: true }); return json(200, productos.get(f.id)); }
    if (url.pathname === '/v1/prices' && req.method === 'GET') {
      const k = url.searchParams.get('lookup_keys[0]');
      return json(200, { object: 'list', data: precios.filter((p) => p.lookup_key === k && p.active) });
    }
    if (url.pathname === '/v1/prices' && req.method === 'POST') {
      for (const p of precios) if (p.lookup_key === f.lookup_key) p.lookup_key = null;
      const p = {
        id: `price_${++n}`, product: f.product, currency: f.currency, unit_amount: Number(f.unit_amount), lookup_key: f.lookup_key, active: true, tax_behavior: f.tax_behavior,
        recurring: f['recurring[interval]'] ? { interval: f['recurring[interval]'], interval_count: 1 } : null,
      };
      precios.push(p);
      return json(200, p);
    }
    if (url.pathname.startsWith('/v1/prices/')) { const p = precios.find((x) => x.id === url.pathname.split('/').pop()); p.active = f.active !== 'false'; return json(200, p); }
    if (url.pathname === '/v1/billing_portal/configurations' && req.method === 'GET') return json(200, { object: 'list', data: configs });
    if (url.pathname === '/v1/billing_portal/configurations' && req.method === 'POST') {
      const c = { id: `bpc_${++n}`, active: true, is_default: false, metadata: { kanten_config: f['metadata[kanten_config]'] }, cancelar: f['features[subscription_cancel][enabled]'] };
      configs.push(c);
      return json(200, c);
    }
    return json(404, { error: { message: `ruta ${url.pathname}` } });
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ srv, productos, precios, configs, llamadas, url: `http://127.0.0.1:${srv.address().port}` })));
}

const correr = (st, env = {}) => exec(process.execPath, [SCRIPT], { env: { ...process.env, STRIPE_API_URL: st.url, STRIPE_SECRET_KEY: 'sk_test_simulado', ...env } });

test('crea los productos y precios por trabajador, y repetirlo no duplica nada', async () => {
  const st = await stripeSimulado();
  try {
    const a = JSON.parse((await correr(st)).stdout);
    const lineas = todasLasLineas();
    assert.equal(Object.keys(a.precios).length, lineas.length);
    assert.equal(st.productos.size, productosDelCatalogo().length);
    assert.equal(st.precios.length, lineas.length);
    const asiento = st.precios.find((p) => p.lookup_key === 'kanten_profesional_trabajador_mensual');
    assert.equal(asiento.unit_amount, 320);
    assert.equal(asiento.currency, 'eur');
    assert.equal(asiento.tax_behavior, 'exclusive');
    assert.equal(asiento.recurring.interval, 'month');
    assert.equal(st.precios.find((p) => p.lookup_key === 'kanten_profesional_trabajador_anual').recurring.interval, 'year');
    assert.equal(st.precios.find((p) => p.lookup_key === 'kanten_profesional_trabajador_anual').unit_amount, 3200);
    const completoMensual = st.precios.find((p) => p.lookup_key === 'kanten_completo_trabajador_mensual');
    assert.equal(completoMensual.unit_amount, 520);
    assert.equal(completoMensual.recurring.interval, 'month');
    assert.ok(st.precios.find((p) => p.lookup_key === 'kanten_ajuste_minimo_mensual'), 'el ajuste mensual cubre también el mínimo de 29 € de Completo');
    const trienal = st.precios.find((p) => p.lookup_key === 'kanten_completo_trabajador_trienal');
    assert.equal(trienal.recurring, null, 'la trienal es un cobro único');
    assert.equal(trienal.unit_amount, 520 * 27);
    assert.equal(st.precios.find((p) => p.lookup_key === 'kanten_instalacion_guiada_base').unit_amount, 14900);
    assert.equal(st.precios.find((p) => p.lookup_key === 'kanten_compl_api_webhooks_mensual').unit_amount, 1900);
    assert.equal(st.precios.find((p) => p.lookup_key === 'kanten_ajuste_minimo_anual').unit_amount, 1);
    assert.equal(st.configs.length, 1);
    assert.equal(st.configs[0].cancelar, 'false', 'el portal no cancela: pasa por Kanten por la permanencia');
    const antes = st.precios.length;
    const b = JSON.parse((await correr(st)).stdout);
    assert.deepEqual(b.acciones, [], 'la segunda ejecución no hace nada');
    assert.equal(st.precios.length, antes);
    assert.equal(st.configs.length, 1);
  } finally { st.srv.close(); }
});

test('un precio cuyo importe cambió se reemplaza conservando la clave y archivando el anterior', async () => {
  const st = await stripeSimulado();
  try {
    await correr(st);
    const p = st.precios.find((x) => x.lookup_key === 'kanten_esencial_trabajador_mensual');
    p.unit_amount = 100; // alguien lo dejó distinto en Stripe
    const r = JSON.parse((await correr(st)).stdout);
    assert.equal(r.acciones.filter((x) => x.startsWith('precio reemplazado')).length, 1);
    const vigente = st.precios.filter((x) => x.lookup_key === 'kanten_esencial_trabajador_mensual' && x.active);
    assert.equal(vigente.length, 1);
    assert.equal(vigente[0].unit_amount, 149);
    assert.equal(p.active, false);
  } finally { st.srv.close(); }
});

test('rechaza una clave de producción y un mercado sin precios', async () => {
  const st = await stripeSimulado();
  try {
    await assert.rejects(correr(st, { STRIPE_SECRET_KEY: 'sk_live_xyz' }), /producción rechazada/);
    await assert.rejects(exec(process.execPath, [SCRIPT, '--mercado', 'colombia'], { env: { ...process.env, STRIPE_API_URL: st.url, STRIPE_SECRET_KEY: 'sk_test_x' } }), /no tiene una lista de precios vigente/);
    assert.equal(st.productos.size, 0);
  } finally { st.srv.close(); }
});
