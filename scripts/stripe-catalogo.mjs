#!/usr/bin/env node
// Crea (o reconcilia) en Stripe, en MODO DE PRUEBA, los productos y precios del catálogo de cobro
// de Kanten Ops definido en supabase/functions/_shared/cobro/catalogo.ts. Es idempotente:
//  - cada producto tiene un identificador fijo, de modo que repetir el guion no duplica nada;
//  - cada precio se busca por su lookup_key; si existe con el mismo importe no se toca, y si el
//    catálogo cambió de importe se crea un precio nuevo que se queda con la clave
//    (transfer_lookup_key) y el anterior se archiva.
// También deja una configuración del portal de cliente, buscándola por metadata.kanten_config.
//
// Clave: STRIPE_SECRET_KEY. En este entorno el proxy de red inyecta la clave de prueba real en las
// peticiones a api.stripe.com, así que basta una ficticia con formato sk_test_... (valor por
// defecto). Se niega a ejecutarse con una clave de producción y se detiene si cualquier respuesta
// trae livemode: true.
//
// Uso: node scripts/stripe-catalogo.mjs [--salida docs/cobro/stripe_catalogo_creado.json]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { todasLasLineas, MONEDA, TAX_BEHAVIOR } from '../supabase/functions/_shared/cobro/catalogo.ts';

const BASE_URL = process.env.STRIPE_API_URL ?? 'https://api.stripe.com';
const CLAVE = process.env.STRIPE_SECRET_KEY ?? 'sk_test_dummy';
if (/^(sk|rk)_live_/.test(CLAVE)) throw new Error('Clave de producción rechazada: este guion solo trabaja en modo de prueba.');
if (!/^(sk|rk)_test_/.test(CLAVE)) throw new Error('La clave debe tener formato sk_test_... (o rk_test_...).');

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

const resultado = { modo: 'prueba', moneda: MONEDA, productos: {}, precios: {}, portal: null, acciones: [] };

for (const l of todasLasLineas()) {
  // Producto con identificador fijo.
  let p = await api('GET', `/v1/products/${l.producto}`);
  if (p.status === 404) {
    p = await api('POST', '/v1/products', {
      id: l.producto, name: l.nombre, description: l.descripcion,
      metadata: { kanten_lookup_key: l.lookup_key, kanten_fuente_precio: l.fuente },
    });
    resultado.acciones.push(`producto creado ${l.producto}`);
  } else if (p.json.name !== l.nombre || p.json.description !== l.descripcion || p.json.active === false) {
    p = await api('POST', `/v1/products/${l.producto}`, { name: l.nombre, description: l.descripcion, active: true });
    resultado.acciones.push(`producto actualizado ${l.producto}`);
  }
  if (p.status !== 200) throw new Error(`Producto ${l.producto}: ${JSON.stringify(p.json.error ?? p.json)}`);
  resultado.productos[l.producto] = p.json.id;

  // Precio por lookup_key.
  const lista = await api('GET', '/v1/prices', { lookup_keys: [l.lookup_key], active: 'true', limit: 5 });
  const vigente = lista.json.data?.[0];
  let precio = vigente;
  const igual = vigente && vigente.unit_amount === l.centimos && vigente.currency === MONEDA && vigente.product === l.producto
    && vigente.recurring?.interval === 'month' && vigente.tax_behavior === TAX_BEHAVIOR;
  if (!igual) {
    const nuevo = await api('POST', '/v1/prices', {
      product: l.producto, currency: MONEDA, unit_amount: l.centimos, nickname: l.nombre,
      recurring: { interval: 'month' }, tax_behavior: TAX_BEHAVIOR,
      lookup_key: l.lookup_key, transfer_lookup_key: 'true',
      metadata: { kanten_fuente_precio: l.fuente },
    }, `kanten-precio-${l.lookup_key}-${l.centimos}`);
    if (nuevo.status !== 200) throw new Error(`Precio ${l.lookup_key}: ${JSON.stringify(nuevo.json.error ?? nuevo.json)}`);
    precio = nuevo.json;
    resultado.acciones.push(`${vigente ? 'precio reemplazado' : 'precio creado'} ${l.lookup_key} -> ${precio.id}`);
    if (vigente) await api('POST', `/v1/prices/${vigente.id}`, { active: 'false' });
  }
  resultado.precios[l.lookup_key] = { id: precio.id, producto: l.producto, centimos: precio.unit_amount, moneda: precio.currency, fuente: l.fuente };
}

// Configuración del portal de cliente: ver facturas, método de pago y cancelar al final del periodo.
// Los cambios de centros y módulos pasan por Kanten, no por el portal.
const configs = await api('GET', '/v1/billing_portal/configurations', { limit: 100 });
let cfg = (configs.json.data ?? []).find((c) => c.metadata?.kanten_config === 'portal_v1' && c.active);
if (!cfg) {
  const c = await api('POST', '/v1/billing_portal/configurations', {
    name: 'Kanten Ops: portal de cliente',
    metadata: { kanten_config: 'portal_v1' },
    business_profile: { headline: 'Kanten Ops: facturación' },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ['email', 'address', 'name', 'tax_id'] },
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
    },
  }, 'kanten-portal-config-v1');
  if (c.status !== 200) throw new Error(`Portal: ${JSON.stringify(c.json.error ?? c.json)}`);
  cfg = c.json;
  resultado.acciones.push(`configuración de portal creada ${cfg.id}`);
}
resultado.portal = { id: cfg.id, es_predeterminada: cfg.is_default };

console.log(JSON.stringify(resultado, null, 2));
const i = process.argv.indexOf('--salida');
if (i > 0) {
  const f = process.argv[i + 1];
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(resultado, null, 2) + '\n');
}
