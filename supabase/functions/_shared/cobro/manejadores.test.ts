import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  abrirPortal, cambiarSuscripcion, cancelarSuscripcion, crearCheckout, estadoCobro, recibirWebhook, sincronizarAsientos, sincronizarPendientes,
  type Dependencias,
} from './manejadores.ts';
import { firmarCuerpo } from './firma_webhook.ts';
import { claveAjuste, claveAsiento, claveComplemento, todasLasLineas } from './catalogo.ts';
import type { ContextoAdmin, DbCobro, DatosSesion } from './db.ts';

const SECRETO_WH = 'whsec_prueba_no_real';
const TENANT = '11111111-1111-4111-8111-111111111111';
const ADMIN = '22222222-2222-4222-8222-222222222222';

interface Llamada { metodo: string; ruta: string; cuerpo: URLSearchParams; cab: Record<string, string> }

const ctxBase = (o: Partial<ContextoAdmin> = {}): ContextoAdmin => ({
  tenant_id: TENANT, nombre: 'Empresa SL', pais: 'ES', cliente: null, suscripcion_estado: null, mercado: 'es_europa', plan: 'gratis', modalidad: null,
  trabajadores_activos: 7, centros: 1, tope_trabajadores: 5, max_centros: 1, suscripcion: null, ...o,
});
const susBase = (o: Record<string, unknown> = {}) => ({
  referencia: 'sub_ABC', origen: 'suscripcion' as const, estado: 'active', plan: 'profesional', modalidad: 'mensual', trabajadores: 7, complementos: [] as string[],
  asientos_item_id: 'si_ASIENTOS', permanencia_hasta: null, periodo_fin: '2027-02-01T00:00:00Z', cancelar_al_final: false, ...o,
});

function montar(op: {
  ctx?: ContextoAdmin | null; usuario?: { id: string; mfa: boolean } | null; secretos?: Record<string, string | undefined>;
  preciosFaltan?: string[]; livemode?: boolean; items?: { id: string; quantity: number; price: { lookup_key: string } }[]; ahora?: number; cancelAtFijado?: boolean;
} = {}) {
  const llamadas: Llamada[] = [];
  const dbLlamadas: string[] = [];
  const sesiones: DatosSesion[] = [];
  // Baja programada con cancel_at: cancel_at_period_end=false NO la quita, hace falta cancel_at vacío.
  const cancelAtInicial = op.cancelAtFijado ? 'sigue' : 'no';
  let cancelAt: number | null = op.cancelAtFijado ? 1800000000 : null;
  const claves = todasLasLineas().map((l) => l.lookup_key);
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
    if (u.pathname.startsWith('/v1/subscriptions/')) {
      // Reglas de la API vigente de Stripe, comprobadas con la petición real: formas antiguas se rechazan con 422.
      const rechazo = (m: string) => new Response(JSON.stringify({ error: { type: 'invalid_request_error', message: m } }), { status: 422 });
      if (cuerpo.has('billing_cycle_anchor')) return rechazo('Invalid billing_cycle_anchor: expected an object with a type field');
      if (cuerpo.has('cancel_at_period_end') && cuerpo.has('cancel_at')) return rechazo('Received both cancel_at_period_end and cancel_at parameters. Please pass in only one.');
      if (init.method === 'POST' && cuerpo.get('cancel_at_period_end') === 'false') cancelAt = cancelAtInicial === 'sigue' ? cancelAt : null;
      if (init.method === 'POST' && cuerpo.get('cancel_at') === '') cancelAt = null;
      j = { id: 'sub_ABC', livemode: lv, items: { data: op.items ?? [] }, cancel_at: cancelAt };
    }
    return new Response(JSON.stringify(j), { status: 200 });
  }) as typeof fetch;
  const ctx = op.ctx === undefined ? ctxBase() : op.ctx;
  const db: DbCobro = {
    contexto: async () => ctx,
    contextoTenant: async () => ctx,
    asegurarCliente: async (_t, c) => { dbLlamadas.push(`cliente:${c}`); return c; },
    registrarSesion: async (s) => { sesiones.push(s); dbLlamadas.push(`sesion:${s.sesion}:${s.plan}:${s.modalidad}:${s.trabajadores}:${s.totalRecurrente}:${s.totalUnico}`); },
    estado: async () => (ctx === null ? null : { tenant_id: TENANT, mercado: 'es_europa', suscripcion: null }),
    aplicarEvento: async (e) => { dbLlamadas.push(`evento:${e.id}`); return { resultado: 'aplicado' }; },
    pendientes: async () => { dbLlamadas.push('pendientes'); return [TENANT]; },
    asientosHechos: async (_t, ok, err) => { dbLlamadas.push(`hechos:${ok}${err ? ':' + err : ''}`); },
  };
  const d: Dependencias = {
    usuario: async (t) => (t === null ? null : op.usuario === undefined ? { id: ADMIN, mfa: true } : op.usuario),
    db,
    secretos: op.secretos ?? { STRIPE_SECRET_KEY: 'sk_test_abc', STRIPE_WEBHOOK_SECRET: SECRETO_WH, OPS_APP_URL: 'https://app.ejemplo.test/', OPS_COBRO_CRON_SECRET: 'cron-secreto-de-prueba' },
    fetchFn,
    ahora: op.ahora === undefined ? undefined : () => op.ahora!,
  };
  return { d, llamadas, dbLlamadas, sesiones };
}

const sesionStripe = (l: Llamada[]) => l.find((x) => x.ruta === '/v1/checkout/sessions')!;

test('Checkout del plan Completo en mensual: precio ops_completo_trabajador_mensual y sin permanencia (D-119)', async () => {
  const { d, llamadas, dbLlamadas } = montar();
  const res = await crearCheckout('tok', { plan: 'completo', modalidad: 'mensual' }, d);
  assert.equal(res.status, 200);
  const s = sesionStripe(llamadas);
  assert.equal(s.cuerpo.get('line_items[0][price]'), 'price_ops_completo_trabajador_mensual');
  assert.equal(s.cuerpo.get('line_items[0][quantity]'), '7');
  assert.equal((res.cuerpo.pedido as { permanencia_meses: number }).permanencia_meses, 0);
  assert.deepEqual(dbLlamadas, ['cliente:cus_NUEVO', `sesion:cs_test_1:completo:mensual:7:${7 * 520}:0`]);
});

test('Checkout mensual: cuenta los trabajadores en la base, crea el cliente y abre la sesión con el pedido calculado', async () => {
  const { d, llamadas, dbLlamadas } = montar();
  // El navegador intenta imponer 1 trabajador: se ignora, cuentan los de la base de datos (7).
  const res = await crearCheckout('tok', { plan: 'profesional', modalidad: 'mensual', trabajadores: 1, complementos: ['api_webhooks'] }, d);
  assert.equal(res.status, 200);
  assert.equal(res.cuerpo.url, 'https://checkout.stripe.com/c/pay/cs_test_1');
  const s = sesionStripe(llamadas);
  assert.equal(s.cuerpo.get('mode'), 'subscription');
  assert.equal(s.cuerpo.get('customer'), 'cus_NUEVO');
  assert.equal(s.cuerpo.get('client_reference_id'), TENANT);
  assert.equal(s.cuerpo.get('line_items[0][price]'), `price_${claveAsiento('profesional', 'mensual')}`);
  assert.equal(s.cuerpo.get('line_items[0][quantity]'), '7');
  assert.equal(s.cuerpo.get('line_items[1][price]'), `price_${claveComplemento('api_webhooks', 'mensual')}`);
  assert.equal(s.cuerpo.get('line_items[1][quantity]'), '1');
  assert.equal(s.cuerpo.get('success_url'), 'https://app.ejemplo.test/facturacion/resultado?session_id={CHECKOUT_SESSION_ID}');
  assert.equal(s.cuerpo.get('subscription_data[metadata][tenant_id]'), TENANT);
  assert.equal(s.cuerpo.get('subscription_data[metadata][trabajadores]'), '7');
  assert.equal(s.cuerpo.get('invoice_creation[enabled]'), null);
  assert.match(s.cab['Idempotency-Key']!, /^ops-checkout-/);
  assert.deepEqual(dbLlamadas, ['cliente:cus_NUEVO', `sesion:cs_test_1:profesional:mensual:7:${7 * 320 + 1900}:0`]);
  assert.equal((res.cuerpo.pedido as { total_recurrente_centimos: number }).total_recurrente_centimos, 7 * 320 + 1900);
});

test('Checkout anual con instalación guiada: va incluida, sin línea ni cobro único en Stripe', async () => {
  const { d, llamadas, sesiones } = montar({ ctx: ctxBase({ trabajadores_activos: 25 }) });
  const res = await crearCheckout('tok', { plan: 'completo', modalidad: 'anual', instalacion: 'guiada' }, d);
  assert.equal(res.status, 200);
  const s = sesionStripe(llamadas);
  assert.equal(s.cuerpo.get('line_items[0][quantity]'), '25');
  assert.equal(s.cuerpo.get('line_items[1][price]'), null, 'la instalación bonificada no crea línea en Stripe');
  assert.equal(sesiones[0]!.instalacion, 'guiada', 'pero el paquete se anota para prestarlo');
  assert.equal(sesiones[0]!.totalUnico, 0);
  assert.equal(sesiones[0]!.totalRecurrente, 25 * 5200);
  assert.equal(((res.cuerpo.pedido as { instalacion_incluida: { etiqueta: string } }).instalacion_incluida).etiqueta, 'incluida con el pago anual');
});

test('Checkout anual con instalación completa: no está bonificada y se cobra aparte', async () => {
  const { d, llamadas, sesiones } = montar({ ctx: ctxBase({ trabajadores_activos: 25 }) });
  const res = await crearCheckout('tok', { plan: 'completo', modalidad: 'anual', instalacion: 'completa' }, d);
  assert.equal(res.status, 200);
  assert.equal(sesionStripe(llamadas).cuerpo.get('line_items[1][price]'), 'price_ops_instalacion_completa_base');
  assert.equal(sesiones[0]!.totalUnico, 39900);
});

test('Checkout trienal: pago único con factura, no suscripción', async () => {
  const { d, llamadas, sesiones } = montar();
  const res = await crearCheckout('tok', { plan: 'profesional', modalidad: 'trienal' }, d);
  assert.equal(res.status, 200);
  const s = sesionStripe(llamadas);
  assert.equal(s.cuerpo.get('mode'), 'payment');
  assert.equal(s.cuerpo.get('invoice_creation[enabled]'), 'true');
  assert.equal(s.cuerpo.get('subscription_data[metadata][tenant_id]'), null);
  assert.equal(sesiones[0]!.modo, 'payment');
  assert.equal(sesiones[0]!.totalRecurrente, 2900 * 27); // 7 × 3,20 € × 27 = 604,80 €: por debajo del mínimo trienal (29 € × 27)
});

test('Checkout: con pedido pequeño añade la línea de ajuste a la mínima', async () => {
  const { d, llamadas } = montar({ ctx: ctxBase({ trabajadores_activos: 2 }) });
  await crearCheckout('tok', { plan: 'esencial', modalidad: 'mensual' }, d);
  const s = sesionStripe(llamadas);
  assert.equal(s.cuerpo.get('line_items[1][quantity]'), String(1500 - 2 * 149));
  assert.equal(s.cuerpo.get('line_items[1][price]'), `price_${claveAjuste('mensual')}`);
});

test('Checkout: reutiliza el cliente de Stripe que ya tiene la empresa', async () => {
  const { d, llamadas } = montar({ ctx: ctxBase({ cliente: 'cus_YA' }) });
  await crearCheckout('tok', { plan: 'esencial', modalidad: 'anual' }, d);
  assert.equal(llamadas.some((l) => l.ruta === '/v1/customers'), false);
  assert.equal(sesionStripe(llamadas).cuerpo.get('customer'), 'cus_YA');
});

test('Checkout: sin sesión, sin segundo factor y sin ser administrador', async () => {
  assert.equal((await crearCheckout(null, {}, montar().d)).status, 401);
  assert.equal((await crearCheckout('tok', { plan: 'esencial' }, montar({ usuario: { id: ADMIN, mfa: false } }).d)).cuerpo.error, 'mfa_requerida');
  assert.equal((await crearCheckout('tok', { plan: 'esencial' }, montar({ ctx: null }).d)).cuerpo.error, 'no_es_administrador');
});

test('Checkout: pedido no válido, suscripción ya vigente, catálogo sin crear y mercado sin tarifas', async () => {
  const m = montar();
  assert.equal((await crearCheckout('tok', { plan: 'esencial', modalidad: 'semanal' }, m.d)).status, 422);
  assert.equal((await crearCheckout('tok', { plan: 'gratis', modalidad: 'mensual' }, m.d)).cuerpo.error, 'pedido_no_valido');
  assert.equal((await crearCheckout('tok', { plan: 'esencial', modalidad: 'mensual', instalacion: 'guiada' }, m.d)).cuerpo.error, 'pedido_no_valido');
  const ya = await crearCheckout('tok', { plan: 'esencial', modalidad: 'mensual' }, montar({ ctx: ctxBase({ cliente: 'cus_1', suscripcion_estado: 'active', suscripcion: susBase() }) }).d);
  assert.equal(ya.status, 409);
  const sin = await crearCheckout('tok', { plan: 'esencial', modalidad: 'mensual' }, montar({ preciosFaltan: [claveAsiento('esencial', 'mensual')] }).d);
  assert.equal(sin.cuerpo.error, 'catalogo_no_creado');
  const col = await crearCheckout('tok', { plan: 'esencial', modalidad: 'mensual' }, montar({ ctx: ctxBase({ mercado: 'colombia', pais: 'CO' }) }).d);
  assert.equal(col.cuerpo.error, 'mercado_sin_tarifas');
});

test('«Cobro sin configurar» cuando faltan la clave o la dirección, sin llamar a Stripe', async () => {
  const a = montar({ secretos: { STRIPE_WEBHOOK_SECRET: SECRETO_WH, OPS_APP_URL: 'https://x.test' } });
  const r1 = await crearCheckout('tok', { plan: 'esencial', modalidad: 'mensual' }, a.d);
  assert.equal(r1.status, 503);
  assert.equal(r1.cuerpo.error, 'cobro_sin_configurar');
  assert.match(String(r1.cuerpo.mensaje), /Cobro sin configurar/);
  assert.equal(a.llamadas.length, 0);
  const b = montar({ secretos: { STRIPE_SECRET_KEY: 'sk_test_abc' } });
  assert.equal((await crearCheckout('tok', { plan: 'esencial', modalidad: 'mensual' }, b.d)).cuerpo.error, 'cobro_sin_configurar');
  assert.equal((await abrirPortal('tok', b.d)).cuerpo.error, 'cobro_sin_configurar');
  assert.equal((await recibirWebhook('{}', 'x', b.d)).cuerpo.error, 'cobro_sin_configurar');
});

test('una clave de producción se rechaza y Stripe con livemode true detiene la operación', async () => {
  const r1 = await crearCheckout('tok', { plan: 'esencial', modalidad: 'mensual' }, montar({ secretos: { STRIPE_SECRET_KEY: 'sk_live_xyz', OPS_APP_URL: 'https://x.test' } }).d);
  assert.equal(r1.status, 503);
  assert.match(String(r1.cuerpo.mensaje), /solo trabaja en modo de prueba/);
  const r2 = await crearCheckout('tok', { plan: 'esencial', modalidad: 'mensual' }, montar({ livemode: true }).d);
  assert.equal(r2.cuerpo.error, 'stripe');
  assert.match(String(r2.cuerpo.mensaje), /livemode/);
});

test('cada entidad vendedora usa su propia cuenta de cobro: el alias del mercado elige los secretos', async () => {
  // Un mercado cuya cuenta no es la principal pide STRIPE_SECRET_KEY_<ALIAS>; sin ella no cobra, aunque exista la principal.
  const r = await recibirWebhook('{}', 'x', montar().d, 'colombia');
  assert.equal(r.cuerpo.error, 'cobro_sin_configurar');
  assert.match(String(r.cuerpo.mensaje), /STRIPE_WEBHOOK_SECRET/);
});

test('Cambiar de plan: reutiliza la línea de trabajadores si no cambia, sustituye las que cambian y prorratea', async () => {
  const items = [
    { id: 'si_ASIENTOS', quantity: 7, price: { lookup_key: claveAsiento('profesional', 'mensual') } },
    { id: 'si_AJ', quantity: 3, price: { lookup_key: claveAjuste('mensual') } },
  ];
  const ctx = ctxBase({ cliente: 'cus_1', plan: 'profesional', suscripcion_estado: 'active', suscripcion: susBase() });
  const m = montar({ ctx, items });
  const res = await cambiarSuscripcion('tok', { plan: 'completo', modalidad: 'anual', complementos: ['api_webhooks'] }, m.d);
  assert.equal(res.status, 200);
  const p = m.llamadas.find((l) => l.ruta === '/v1/subscriptions/sub_ABC' && l.metodo === 'POST')!;
  assert.equal(p.cuerpo.get('proration_behavior'), 'create_prorations');
  assert.equal(p.cuerpo.get('billing_cycle_anchor[type]'), 'now', 'al pasar de mes a año se reinicia el ciclo (objeto con type, no la cadena antigua)');
  assert.equal(p.cuerpo.has('billing_cycle_anchor'), false);
  assert.equal(p.cuerpo.get('items[0][price]'), `price_${claveAsiento('completo', 'anual')}`);
  assert.equal(p.cuerpo.get('items[0][quantity]'), '7');
  assert.equal(p.cuerpo.get('items[1][price]'), `price_${claveComplemento('api_webhooks', 'anual')}`);
  assert.equal(p.cuerpo.get('items[2][id]'), 'si_ASIENTOS');
  assert.equal(p.cuerpo.get('items[2][deleted]'), 'true');
  assert.equal(p.cuerpo.get('items[3][id]'), 'si_AJ');
  assert.equal(m.dbLlamadas.some((x) => x.startsWith('evento:') || x.startsWith('sesion:')), false, 'el plan lo cambia el webhook, no esta ruta');
});

test('Cambiar de plan con una permanencia vigente (capacidad apagada, D-119) impide bajar de plan o quitar complementos, y un prepago no se cambia', async () => {
  const futuro = new Date(Date.now() + 90 * 86400000).toISOString();
  const ctx = ctxBase({ plan: 'profesional', suscripcion_estado: 'active', suscripcion: susBase({ permanencia_hasta: futuro, complementos: ['api_webhooks'] }) });
  const m = montar({ ctx });
  const baja = await cambiarSuscripcion('tok', { plan: 'esencial', modalidad: 'mensual', complementos: ['api_webhooks'] }, m.d);
  assert.equal(baja.cuerpo.error, 'permanencia');
  const quita = await cambiarSuscripcion('tok', { plan: 'profesional', modalidad: 'mensual', complementos: [] }, m.d);
  assert.equal(quita.cuerpo.error, 'permanencia');
  assert.equal(m.llamadas.filter((l) => l.metodo === 'POST').length, 0);
  const sube = await cambiarSuscripcion('tok', { plan: 'profesional', modalidad: 'anual', complementos: ['api_webhooks', 'firma_avanzada'] }, montar({ ctx, items: [{ id: 'si_A', quantity: 7, price: { lookup_key: claveAsiento('profesional', 'mensual') } }] }).d);
  assert.equal(sube.status, 200);
  const pre = ctxBase({ suscripcion_estado: 'active', suscripcion: susBase({ origen: 'prepago', referencia: 'cs_test_X' }) });
  assert.equal((await cambiarSuscripcion('tok', { plan: 'completo', modalidad: 'anual' }, montar({ ctx: pre }).d)).cuerpo.error, 'cambio_no_disponible');
  assert.equal((await cambiarSuscripcion('tok', { plan: 'completo', modalidad: 'anual' }, montar().d)).cuerpo.error, 'sin_suscripcion');
  assert.equal((await cambiarSuscripcion('tok', { plan: 'completo', modalidad: 'trienal' }, montar({ ctx: ctxBase({ suscripcion_estado: 'active', suscripcion: susBase() }) }).d)).cuerpo.error, 'cambio_no_disponible');
});

test('Sin permanencia (D-119): la administración baja de plan, quita complementos y cancela al final del periodo sin bloqueo ni aviso de permanencia', async () => {
  // Estado real de toda suscripción: permanencia_hasta es nula.
  const ctx = ctxBase({ plan: 'completo', suscripcion_estado: 'active', suscripcion: susBase({ plan: 'completo', complementos: ['api_webhooks'], permanencia_hasta: null }) });
  const items = [{ id: 'si_A', quantity: 7, price: { lookup_key: claveAsiento('completo', 'mensual') } }];
  const baja = await cambiarSuscripcion('tok', { plan: 'esencial', modalidad: 'mensual', complementos: [] }, montar({ ctx, items }).d);
  assert.equal(baja.status, 200, 'bajar de plan y quitar complementos no se bloquea');
  assert.notEqual(baja.cuerpo.error, 'permanencia');
  const m = montar({ ctx });
  const cancela = await cancelarSuscripcion('tok', {}, m.d);
  assert.equal(cancela.status, 200);
  assert.equal(cancela.cuerpo.por_permanencia, false);
  const post = m.llamadas.find((l) => l.metodo === 'POST')!;
  assert.equal(post.cuerpo.get('cancel_at_period_end'), 'true');
  assert.equal(post.cuerpo.has('cancel_at'), false, 'sin permanencia no se programa una fecha: se cancela al final del periodo');
  assert.equal(cancela.cuerpo.fin, '2027-02-01T00:00:00.000Z');
  assert.doesNotMatch(JSON.stringify(cancela.cuerpo), /permanencia hasta|contrato m[ií]nimo/i);
});

test('Cancelar con una permanencia vigente (capacidad apagada, D-119) programa la baja al terminar esta', async () => {
  const hasta = new Date(Date.now() + 200 * 86400000);
  const m = montar({ ctx: ctxBase({ plan: 'completo', suscripcion_estado: 'active', suscripcion: susBase({ plan: 'completo', permanencia_hasta: hasta.toISOString() }) }) });
  const r = await cancelarSuscripcion('tok', { accion: 'cancelar' }, m.d);
  assert.equal(r.cuerpo.por_permanencia, true);
  assert.equal(m.llamadas.find((l) => l.metodo === 'POST')!.cuerpo.get('cancel_at'), String(Math.floor(hasta.getTime() / 1000)));
});

test('Cancelar: al final del periodo o, si una suscripción trae permanencia (capacidad apagada, D-119), al terminar esta; y reanudar', async () => {
  const sin = montar({ ctx: ctxBase({ suscripcion_estado: 'active', suscripcion: susBase() }) });
  const r1 = await cancelarSuscripcion('tok', {}, sin.d);
  assert.equal(r1.status, 200);
  assert.equal(sin.llamadas.find((l) => l.metodo === 'POST')!.cuerpo.get('cancel_at_period_end'), 'true');
  const hasta = new Date(Date.now() + 120 * 86400000);
  const con = montar({ ctx: ctxBase({ suscripcion_estado: 'active', suscripcion: susBase({ permanencia_hasta: hasta.toISOString() }) }) });
  const r2 = await cancelarSuscripcion('tok', {}, con.d);
  assert.equal(r2.cuerpo.por_permanencia, true);
  assert.equal(con.llamadas.find((l) => l.metodo === 'POST')!.cuerpo.get('cancel_at'), String(Math.floor(hasta.getTime() / 1000)));
  const re = montar({ ctx: ctxBase({ suscripcion_estado: 'active', suscripcion: susBase({ cancelar_al_final: true }) }) });
  const rr = await cancelarSuscripcion('tok', { reanudar: true }, re.d);
  assert.equal(rr.status, 200, 'reanudar no manda cancel_at_period_end y cancel_at a la vez (Stripe lo rechaza con 422)');
  const posts = re.llamadas.filter((l) => l.metodo === 'POST');
  assert.equal(posts.length, 1, 'con la baja al final del periodo basta cancel_at_period_end=false');
  assert.equal(posts[0]!.cuerpo.get('cancel_at_period_end'), 'false');
  assert.equal(posts[0]!.cuerpo.has('cancel_at'), false);
  assert.equal((await cancelarSuscripcion('tok', {}, montar().d)).cuerpo.error, 'sin_suscripcion');
});

test('Reanudar una baja programada con cancel_at: primero cancel_at_period_end=false y, si sigue fijada, cancel_at vacío en otra petición', async () => {
  const m = montar({ cancelAtFijado: true, ctx: ctxBase({ suscripcion_estado: 'active', suscripcion: susBase({ cancelar_al_final: true }) }) });
  const r = await cancelarSuscripcion('tok', { reanudar: true }, m.d);
  assert.equal(r.status, 200);
  const posts = m.llamadas.filter((l) => l.metodo === 'POST');
  assert.equal(posts.length, 2);
  assert.equal(posts[0]!.cuerpo.get('cancel_at_period_end'), 'false');
  assert.equal(posts[1]!.cuerpo.get('cancel_at'), '');
  assert.equal(posts[1]!.cuerpo.has('cancel_at_period_end'), false);
});

test('Portal: abre la sesión del cliente de Stripe de la empresa y vuelve a /facturacion', async () => {
  const m = montar({ ctx: ctxBase({ cliente: 'cus_YA', suscripcion_estado: 'active' }) });
  const res = await abrirPortal('tok', m.d);
  assert.equal(res.status, 200);
  const p = m.llamadas.find((l) => l.ruta === '/v1/billing_portal/sessions')!;
  assert.equal(p.cuerpo.get('customer'), 'cus_YA');
  assert.equal(p.cuerpo.get('return_url'), 'https://app.ejemplo.test/facturacion');
  assert.equal((await abrirPortal('tok', montar().d)).status, 404);
  assert.equal((await abrirPortal(null, montar().d)).status, 401);
});

test('Estado: un administrador lo ve; quien no lo es, no', async () => {
  const ok = await estadoCobro('tok', montar().d);
  assert.equal(ok.status, 200);
  assert.equal(ok.cuerpo.cobro_configurado, true);
  assert.equal((await estadoCobro('tok', montar({ ctx: null }).d)).status, 403);
  assert.equal((await estadoCobro(null, montar().d)).status, 401);
  const sinSecretos = await estadoCobro('tok', montar({ secretos: {} }).d);
  assert.equal(sinSecretos.cuerpo.cobro_configurado, false);
});

// ---- Sincronización de asientos --------------------------------------------------------------
const susCtx = (o: Record<string, unknown> = {}, ctx: Partial<ContextoAdmin> = {}) =>
  ctxBase({ cliente: 'cus_1', plan: 'profesional', suscripcion_estado: 'active', suscripcion: susBase(o), ...ctx });

test('Sincronizar: sube la cantidad de trabajadores y el ajuste a la mínima en Stripe, con prorrateo', async () => {
  const items = [
    { id: 'si_ASIENTOS', quantity: 5, price: { lookup_key: claveAsiento('profesional', 'mensual') } },
    { id: 'si_AJ', quantity: 1300, price: { lookup_key: claveAjuste('mensual') } },
  ];
  const m = montar({ ctx: susCtx({ plan: 'profesional' }, { trabajadores_activos: 7 }), items });
  const res = await sincronizarAsientos('tok', m.d);
  assert.equal(res.status, 200);
  assert.equal(res.cuerpo.sincronizado, true);
  assert.equal(res.cuerpo.antes, 5);
  const p = m.llamadas.find((l) => l.metodo === 'POST')!;
  assert.equal(p.cuerpo.get('items[0][id]'), 'si_ASIENTOS');
  assert.equal(p.cuerpo.get('items[0][quantity]'), '7');
  // 7 × 3,20 € = 22,40 € → faltan 6,60 € para los 29 €.
  assert.equal(p.cuerpo.get('items[1][quantity]'), '660');
  assert.equal(p.cuerpo.get('proration_behavior'), 'create_prorations');
  assert.ok(m.dbLlamadas.includes('hechos:true'));
});

test('Sincronizar: quita el ajuste cuando ya no hace falta y no llama a Stripe si todo está igual', async () => {
  const items = [
    { id: 'si_ASIENTOS', quantity: 5, price: { lookup_key: claveAsiento('profesional', 'mensual') } },
    { id: 'si_AJ', quantity: 1300, price: { lookup_key: claveAjuste('mensual') } },
  ];
  const m = montar({ ctx: susCtx({}, { trabajadores_activos: 30 }), items });
  await sincronizarAsientos('tok', m.d);
  const p = m.llamadas.find((l) => l.metodo === 'POST')!;
  assert.equal(p.cuerpo.get('items[0][quantity]'), '30');
  assert.equal(p.cuerpo.get('items[1][deleted]'), 'true');
  const igual = montar({ ctx: susCtx({}, { trabajadores_activos: 30 }), items: [{ id: 'si_A', quantity: 30, price: { lookup_key: claveAsiento('profesional', 'mensual') } }] });
  const r = await sincronizarAsientos('tok', igual.d);
  assert.equal(r.cuerpo.sincronizado, true);
  assert.equal(igual.llamadas.filter((l) => l.metodo === 'POST').length, 0);
});

test('Sincronizar FALLA SUAVEMENTE: sin Stripe, sin suscripción, con prepago o con un error de Stripe devuelve 200 y un motivo', async () => {
  const sinStripe = await sincronizarAsientos('tok', montar({ ctx: susCtx(), secretos: {} }).d);
  assert.equal(sinStripe.status, 200);
  assert.deepEqual({ s: sinStripe.cuerpo.sincronizado, m: sinStripe.cuerpo.motivo }, { s: false, m: 'cobro_sin_configurar' });
  const gratis = await sincronizarAsientos('tok', montar().d);
  assert.deepEqual({ s: gratis.cuerpo.sincronizado, m: gratis.cuerpo.motivo, st: gratis.status }, { s: false, m: 'sin_suscripcion', st: 200 });
  const pre = await sincronizarAsientos('tok', montar({ ctx: susCtx({ origen: 'prepago', referencia: 'cs_test_1' }) }).d);
  assert.equal(pre.cuerpo.motivo, 'prepago');
  const roto = montar({ ctx: susCtx() });
  roto.d.fetchFn = (async () => { throw new Error('red caída'); }) as unknown as typeof fetch;
  const r = await sincronizarAsientos('tok', roto.d);
  assert.deepEqual({ st: r.status, s: r.cuerpo.sincronizado, m: r.cuerpo.motivo }, { st: 200, s: false, m: 'stripe' });
  assert.ok(roto.dbLlamadas.some((x) => x.startsWith('hechos:false')), 'el fallo se anota en la cola');
  // Aun así exige ser administrador.
  assert.equal((await sincronizarAsientos(null, montar().d)).status, 401);
  assert.equal((await sincronizarAsientos('tok', montar({ ctx: null }).d)).status, 403);
});

test('Sincronizar pendientes (planificador): exige su secreto y recorre la cola', async () => {
  const items = [{ id: 'si_A', quantity: 3, price: { lookup_key: claveAsiento('profesional', 'mensual') } }];
  const m = montar({ ctx: susCtx({}, { trabajadores_activos: 9 }), items });
  assert.equal((await sincronizarPendientes(null, m.d)).status, 401);
  assert.equal((await sincronizarPendientes('otro-secreto-distinto!!', m.d)).status, 401);
  assert.equal((await sincronizarPendientes('x', m.d)).status, 401);
  const ok = await sincronizarPendientes('cron-secreto-de-prueba', m.d);
  assert.equal(ok.status, 200);
  assert.equal(ok.cuerpo.procesadas, 1);
  assert.equal(m.llamadas.find((l) => l.metodo === 'POST')!.cuerpo.get('items[0][quantity]'), '9');
  const sinSecreto = montar({ secretos: { STRIPE_SECRET_KEY: 'sk_test_abc' } });
  assert.equal((await sincronizarPendientes('x', sinSecreto.d)).status, 503);
  // Una empresa sin suscripción periódica se da por hecha para no repetirla.
  const gratis = montar();
  await sincronizarPendientes('cron-secreto-de-prueba', gratis.d);
  assert.ok(gratis.dbLlamadas.includes('hechos:true'));
});

// ---- Webhook ---------------------------------------------------------------------------------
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
  m.d.db.aplicarEvento = async () => { throw Object.assign(new Error('Plan de la suscripción no válido: x'), { code: '22023' }); };
  assert.equal((await recibirWebhook(prueba, await firmarCuerpo(prueba, SECRETO_WH, t), m.d)).status, 400);
  const mala = '{no es json';
  assert.equal((await recibirWebhook(mala, await firmarCuerpo(mala, SECRETO_WH, t), m.d)).cuerpo.error, 'evento_no_valido');
});

test('Checkout manda la moneda del mercado de forma explícita (EUR) y no deja que la decida Adaptive Pricing', async () => {
  const m = montar();
  await crearCheckout('tok', { plan: 'profesional', modalidad: 'mensual' }, m.d);
  assert.equal(sesionStripe(m.llamadas).cuerpo.get('currency'), 'eur');
  const t = montar();
  await crearCheckout('tok', { plan: 'esencial', modalidad: 'trienal' }, t.d);
  assert.equal(sesionStripe(t.llamadas).cuerpo.get('currency'), 'eur', 'también en el pago único');
});
