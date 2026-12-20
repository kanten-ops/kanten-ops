#!/usr/bin/env node
// Crea (o reconcilia) en Stripe, en MODO DE PRUEBA, los productos y precios por trabajador del catálogo de
// cobro de OpskrOn: lo que define supabase/functions/_shared/cobro/datos_cobro.json para el mercado
// elegido (por defecto «es_europa»). Es idempotente:
//  - cada producto tiene un identificador fijo, de modo que repetir el guion no duplica nada;
//  - cada precio se busca por su lookup_key; si existe con el mismo importe, moneda, producto, periodicidad
//    y tratamiento del impuesto no se toca, y si algo cambió se crea un precio nuevo que se queda con la
//    clave (transfer_lookup_key) y el anterior se archiva. Los precios de las suscripciones ya creadas no
//    cambian: Stripe no modifica un precio en uso.
// Hay precios periódicos (mensual: mes; anual: año) y de cobro único (la modalidad trienal, que Stripe no
// puede facturar cada tres años, y los paquetes de instalación).
// También deja una configuración del portal de cliente (v2: facturas, método de pago y datos del cliente;
// SIN cancelación, que pasa por OpskrOn para programar la baja al final del periodo; no hay permanencia, D-119), buscándola por metadata.ops_config.
//
// Clave: STRIPE_SECRET_KEY (de la cuenta de cobro del mercado). Se niega a ejecutarse con una clave de
// producción y se detiene si cualquier respuesta trae livemode: true. STRIPE_API_URL permite apuntar a un
// Stripe simulado (así se prueba en scripts/stripe-catalogo.test.mjs).
//
// Uso: node scripts/stripe-catalogo.mjs [--mercado es_europa] [--salida docs/cobro/stripe_catalogo_creado.json]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { todasLasLineas, productosDelCatalogo, MERCADO_POR_DEFECTO, mercado, taxBehavior } from '../supabase/functions/_shared/cobro/catalogo.ts';

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const MERCADO = arg('--mercado') ?? MERCADO_POR_DEFECTO;
const BASE_URL = process.env.STRIPE_API_URL ?? 'https://api.stripe.com';
const CLAVE = process.env.STRIPE_SECRET_KEY ?? 'sk_test_dummy';
if (/^(sk|rk)_live_/.test(CLAVE)) throw new Error('Clave de producción rechazada: este guion solo trabaja en modo de prueba.');
if (!/^(sk|rk)_test_/.test(CLAVE)) throw new Error('La clave debe tener formato sk_test_... (o rk_test_...).');
const m = mercado(MERCADO);
if (!m) throw new Error(`Mercado desconocido: ${MERCADO}`);
const lineas = todasLasLineas(MERCADO);
if (lineas.length === 0) throw new Error(`El mercado ${MERCADO} no tiene una lista de precios vigente: no hay nada que crear.`);

function plano(obj, prefijo = '', salida = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const clave = prefijo ? `${prefijo}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => (typeof x === 'object' ? plano(x, `${clave}[${i}]`, salida) : salida.push([`${clave}[${i}]`, String(x)])));
    else if (typeof v === 'object') plano(v, clave, salida);
    else salida.push([clave, String(v)]);
  }
  return salida;
}

async function api(metodo, ruta, params, idem) {
  const init = { method: metodo, headers: { Authorization: `Bearer ${CLAVE}` } };
  let url = BASE_URL + ruta;
  const cuerpo = new URLSearchParams(params ? plano(params) : []);
  if (metodo === 'GET') { if ([...cuerpo].length) url += `?${cuerpo}`; }
  else { init.body = cuerpo; init.headers['Content-Type'] = 'application/x-www-form-urlencoded'; if (idem) init.headers['Idempotency-Key'] = idem; }
  const r = await fetch(url, init);
  const j = await r.json();
  if (j && j.livemode === true) throw new Error(`DETENIDO: ${ruta} devolvió livemode: true`);
  if (Array.isArray(j?.data) && j.data.some((x) => x.livemode === true)) throw new Error(`DETENIDO: ${ruta} devolvió objetos con livemode: true`);
  return { status: r.status, json: j };
}

const moneda = m.moneda;
const tax = taxBehavior(MERCADO);
const resultado = { modo: 'prueba', mercado: MERCADO, moneda, productos: {}, precios: {}, portal: null, acciones: [] };

for (const p of productosDelCatalogo(MERCADO)) {
  let r = await api('GET', `/v1/products/${p.id}`);
  if (r.status === 404) {
    r = await api('POST', '/v1/products', { id: p.id, name: p.nombre, description: p.descripcion, metadata: { ops_mercado: MERCADO } });
    resultado.acciones.push(`producto creado ${p.id}`);
  } else if (r.json.name !== p.nombre || r.json.description !== p.descripcion || r.json.active === false) {
    r = await api('POST', `/v1/products/${p.id}`, { name: p.nombre, description: p.descripcion, active: true });
    resultado.acciones.push(`producto actualizado ${p.id}`);
  }
  if (r.status !== 200) throw new Error(`Producto ${p.id}: ${JSON.stringify(r.json.error ?? r.json)}`);
  resultado.productos[p.id] = r.json.id;
}

for (const l of lineas) {
  const lista = await api('GET', '/v1/prices', { lookup_keys: [l.lookup_key], active: 'true', limit: 5 });
  const vigente = lista.json.data?.[0];
  let precio = vigente;
  const periodicidad = (x) => x.recurring?.interval ?? null;
  const igual = vigente && vigente.unit_amount === l.centimos && vigente.currency === moneda && vigente.product === l.producto
    && periodicidad(vigente) === l.intervalo && (vigente.recurring?.interval_count ?? 1) === 1 && vigente.tax_behavior === tax;
  if (!igual) {
    const nuevo = await api('POST', '/v1/prices', {
      product: l.producto, currency: moneda, unit_amount: l.centimos, nickname: l.nombre,
      ...(l.intervalo ? { recurring: { interval: l.intervalo } } : {}), tax_behavior: tax,
      lookup_key: l.lookup_key, transfer_lookup_key: 'true',
      metadata: { ops_fuente_precio: l.fuente, ops_tipo: l.tipo },
    }, `ops-precio-${l.lookup_key}-${l.centimos}-${l.intervalo ?? 'unico'}-${tax}`);
    if (nuevo.status !== 200) throw new Error(`Precio ${l.lookup_key}: ${JSON.stringify(nuevo.json.error ?? nuevo.json)}`);
    precio = nuevo.json;
    resultado.acciones.push(`${vigente ? 'precio reemplazado' : 'precio creado'} ${l.lookup_key} -> ${precio.id}`);
    if (vigente) await api('POST', `/v1/prices/${vigente.id}`, { active: 'false' });
  }
  resultado.precios[l.lookup_key] = { id: precio.id, producto: l.producto, centimos: precio.unit_amount, moneda: precio.currency, intervalo: l.intervalo, fuente: l.fuente };
}

// Portal de cliente: facturas, método de pago y datos. La cancelación pasa por OpskrOn (baja al final del periodo, sin permanencia).
const configs = await api('GET', '/v1/billing_portal/configurations', { limit: 100 });
let cfg = (configs.json.data ?? []).find((c) => c.metadata?.ops_config === 'portal_v2' && c.active);
if (!cfg) {
  const c = await api('POST', '/v1/billing_portal/configurations', {
    name: 'OpskrOn: portal de cliente',
    metadata: { ops_config: 'portal_v2' },
    business_profile: { headline: 'OpskrOn: facturación' },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ['email', 'address', 'name', 'tax_id'] },
      subscription_cancel: { enabled: false },
    },
  }, 'ops-portal-config-v2');
  if (c.status !== 200) throw new Error(`Portal: ${JSON.stringify(c.json.error ?? c.json)}`);
  cfg = c.json;
  resultado.acciones.push(`configuración de portal creada ${cfg.id}`);
}
resultado.portal = { id: cfg.id, es_predeterminada: cfg.is_default };

console.log(JSON.stringify(resultado, null, 2));
const salida = arg('--salida');
if (salida) {
  mkdirSync(dirname(salida), { recursive: true });
  writeFileSync(salida, JSON.stringify(resultado, null, 2) + '\n');
}
void fileURLToPath;
