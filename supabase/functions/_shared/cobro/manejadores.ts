/* eslint-disable @typescript-eslint/no-explicit-any -- los objetos de Stripe son JSON sin tipar: se leen campo a campo y se validan */
// Lógica de las funciones de borde de cobro, sin nada propio de Deno: cada manejador recibe sus
// dependencias (verificación del usuario, base, cliente de Stripe, secretos) y devuelve
// {status, cuerpo}. Las funciones de supabase/functions/cobro y cobro-webhook solo conectan
// peticiones HTTP con estos manejadores. Así se prueban con node --test y con un servidor local.
import { calcularPedido, ErrorPedido, MONEDA, type Pedido } from './catalogo.ts';
import { crearClienteStripe, CobroSinConfigurar, ErrorStripe, type ClienteStripe } from './stripe.ts';
import { ErrorFirma, verificarFirma } from './firma_webhook.ts';
import { EventoNoValido, traducirEvento } from './eventos.ts';
import type { ContextoAdmin, DbCobro } from './db.ts';

export interface Usuario {
  id: string;
  /** El token es de nivel aal2 (segundo factor). */
  mfa: boolean;
}

export interface Secretos {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  /** Origen público de la aplicación, sin barra final: a él vuelve Stripe tras el Checkout y el portal. */
  KANTEN_APP_URL?: string;
  /** Configuración del portal de cliente (bpc_...), opcional: sin ella Stripe usa la predeterminada. */
  STRIPE_PORTAL_CONFIG?: string;
}

export interface Dependencias {
  usuario(token: string | null): Promise<Usuario | null>;
  db: DbCobro;
  secretos: Secretos;
  fetchFn?: typeof fetch;
  stripeBaseUrl?: string;
  ahora?: () => number;
}

export interface Respuesta {
  status: number;
  cuerpo: Record<string, unknown>;
}

const r = (status: number, cuerpo: Record<string, unknown>): Respuesta => ({ status, cuerpo });
const SIN_CONFIGURAR = (que: string) =>
  r(503, { error: 'cobro_sin_configurar', mensaje: `Cobro sin configurar: falta ${que}.` });
const VIGENTES = ['active', 'trialing', 'past_due', 'incomplete'];

function stripeDe(d: Dependencias): ClienteStripe {
  return crearClienteStripe({ clave: d.secretos.STRIPE_SECRET_KEY, fetchFn: d.fetchFn, baseUrl: d.stripeBaseUrl });
}

function errorAResp(e: unknown): Respuesta {
  if (e instanceof CobroSinConfigurar) return r(503, { error: 'cobro_sin_configurar', mensaje: e.message });
  if (e instanceof ErrorStripe) {
    return r(e.status >= 500 || e.status === 429 ? 502 : 422, { error: 'stripe', tipo: e.tipo, mensaje: e.message });
  }
  throw e;
}

type ResultadoAdmin = { fallo: Respuesta; u?: undefined; ctx?: undefined } | { fallo?: undefined; u: Usuario; ctx: ContextoAdmin };

/** Comprueba usuario, segundo factor y que sea administrador de un cliente. */
async function admin(d: Dependencias, token: string | null): Promise<ResultadoAdmin> {
  const u = await d.usuario(token);
  if (!u) return { fallo: r(401, { error: 'sin_sesion', mensaje: 'Inicie sesión.' }) };
  if (!u.mfa) return { fallo: r(403, { error: 'mfa_requerida', mensaje: 'El cobro exige haber iniciado sesión con segundo factor.' }) };
  const ctx = await d.db.contexto(u.id);
  if (!ctx) return { fallo: r(403, { error: 'no_es_administrador', mensaje: 'Solo el administrador de la empresa gestiona el cobro.' }) };
  return { u, ctx };
}

async function huella(texto: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------------------------------------
// Crear la sesión de Checkout
// ---------------------------------------------------------------------------------------------
export async function crearCheckout(token: string | null, cuerpo: unknown, d: Dependencias): Promise<Respuesta> {
  try {
    const a = await admin(d, token);
    if (a.fallo) return a.fallo;
    const { u, ctx } = a as Extract<ResultadoAdmin, { u: Usuario }>;
    if (!d.secretos.STRIPE_SECRET_KEY) return SIN_CONFIGURAR('la clave secreta de Stripe (STRIPE_SECRET_KEY)');
    if (!d.secretos.KANTEN_APP_URL) return SIN_CONFIGURAR('la dirección pública de la aplicación (KANTEN_APP_URL)');
    const stripe = stripeDe(d);

    const b = (cuerpo ?? {}) as Record<string, unknown>;
    let pedido: Pedido;
    try {
      pedido = calcularPedido({
        plan: typeof b.plan === 'string' ? b.plan : 'base',
        centros: typeof b.centros === 'number' ? b.centros : Number.NaN,
        modulos: Array.isArray(b.modulos) ? (b.modulos as string[]) : [],
      });
    } catch (e) {
      if (e instanceof ErrorPedido) return r(422, { error: 'pedido_no_valido', mensaje: e.message });
      throw e;
    }

    if (ctx.suscripcion_estado && VIGENTES.includes(ctx.suscripcion_estado)) {
      return r(409, { error: 'ya_hay_suscripcion', mensaje: 'La empresa ya tiene una suscripción. Gestiónela desde el portal de facturación.' });
    }

    // Precios por clave de búsqueda: el importe sale de Stripe, no del navegador.
    const claves = pedido.lineas.map((l) => l.lookup_key);
    const precios = await stripe.get('/v1/prices', { lookup_keys: claves, active: true, limit: 20 });
    const porClave = new Map<string, string>((precios.data as any[]).map((p) => [p.lookup_key, p.id]));
    const faltan = claves.filter((c) => !porClave.has(c));
    if (faltan.length > 0) {
      return r(503, { error: 'catalogo_no_creado', mensaje: `Faltan precios en Stripe: ${faltan.join(', ')}. Ejecute scripts/stripe-catalogo.mjs.` });
    }

    // Cliente de Stripe: uno por empresa. La clave de idempotencia evita duplicados si dos
    // peticiones llegan a la vez; la base se queda con el que guardó primero.
    let customer = ctx.cliente;
    if (!customer) {
      const c = await stripe.post('/v1/customers', {
        name: ctx.nombre, metadata: { kanten_tenant_id: ctx.tenant_id },
      }, `kanten-cliente-${ctx.tenant_id}`);
      customer = await d.db.asegurarCliente(ctx.tenant_id, c.id);
    }

    const base = d.secretos.KANTEN_APP_URL.replace(/\/+$/, '');
    const meta = { tenant_id: ctx.tenant_id, plan: pedido.plan, centros: pedido.centros, modulos: pedido.modulos.join(',') };
    const ventana = Math.floor((d.ahora?.() ?? Date.now()) / 1000 / 600);
    const sesion = await stripe.post('/v1/checkout/sessions', {
      mode: 'subscription',
      customer,
      client_reference_id: ctx.tenant_id,
      line_items: pedido.lineas.map((l) => ({ price: porClave.get(l.lookup_key)!, quantity: l.cantidad })),
      success_url: `${base}/facturacion/resultado?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/facturacion?cancelado=1`,
      locale: 'es',
      billing_address_collection: 'required',
      tax_id_collection: { enabled: true },
      customer_update: { name: 'auto', address: 'auto' },
      metadata: meta,
      subscription_data: { metadata: meta },
    }, `kanten-checkout-${ctx.tenant_id}-${await huella(JSON.stringify([pedido.centros, pedido.modulos]))}-${ventana}`);

    await d.db.registrarSesion(ctx.tenant_id, u.id, sesion.id, pedido.plan, pedido.centros, pedido.modulos, pedido.total_centimos);
    return r(200, { url: sesion.url, session_id: sesion.id, pedido: { ...pedido, moneda: MONEDA } });
  } catch (e) {
    return errorAResp(e);
  }
}

// ---------------------------------------------------------------------------------------------
// Portal de cliente
// ---------------------------------------------------------------------------------------------
export async function abrirPortal(token: string | null, d: Dependencias): Promise<Respuesta> {
  try {
    const a = await admin(d, token);
    if (a.fallo) return a.fallo;
    const { ctx } = a as Extract<ResultadoAdmin, { u: Usuario }>;
    if (!d.secretos.STRIPE_SECRET_KEY) return SIN_CONFIGURAR('la clave secreta de Stripe (STRIPE_SECRET_KEY)');
    if (!d.secretos.KANTEN_APP_URL) return SIN_CONFIGURAR('la dirección pública de la aplicación (KANTEN_APP_URL)');
    if (!ctx.cliente) return r(404, { error: 'sin_cliente', mensaje: 'La empresa todavía no tiene nada contratado.' });
    const stripe = stripeDe(d);
    const p = await stripe.post('/v1/billing_portal/sessions', {
      customer: ctx.cliente,
      return_url: `${d.secretos.KANTEN_APP_URL.replace(/\/+$/, '')}/facturacion`,
      configuration: d.secretos.STRIPE_PORTAL_CONFIG,
      locale: 'es',
    });
    return r(200, { url: p.url });
  } catch (e) {
    return errorAResp(e);
  }
}

// ---------------------------------------------------------------------------------------------
// Estado para la pantalla de facturación
// ---------------------------------------------------------------------------------------------
export async function estadoCobro(token: string | null, d: Dependencias): Promise<Respuesta> {
  const u = await d.usuario(token);
  if (!u) return r(401, { error: 'sin_sesion', mensaje: 'Inicie sesión.' });
  const e = await d.db.estado(u.id);
  if (!e) return r(403, { error: 'no_es_administrador', mensaje: 'Solo el administrador de la empresa gestiona el cobro.' });
  return r(200, { ...e, cobro_configurado: Boolean(d.secretos.STRIPE_SECRET_KEY && d.secretos.STRIPE_WEBHOOK_SECRET) });
}

// ---------------------------------------------------------------------------------------------
// Receptor de webhooks
// ---------------------------------------------------------------------------------------------
export async function recibirWebhook(cuerpoCrudo: string, cabeceraFirma: string | null, d: Dependencias): Promise<Respuesta> {
  const secreto = d.secretos.STRIPE_WEBHOOK_SECRET;
  if (!secreto) return SIN_CONFIGURAR('el secreto de firma del webhook (STRIPE_WEBHOOK_SECRET)');
  try {
    await verificarFirma(cuerpoCrudo, cabeceraFirma, secreto, d.ahora ? Math.floor(d.ahora() / 1000) : undefined);
  } catch (e) {
    if (e instanceof ErrorFirma) return r(400, { error: 'firma_no_valida', motivo: e.motivo });
    throw e;
  }
  let evento;
  try {
    evento = traducirEvento(JSON.parse(cuerpoCrudo));
  } catch (e) {
    if (e instanceof EventoNoValido || e instanceof SyntaxError) return r(400, { error: 'evento_no_valido', mensaje: (e as Error).message });
    throw e;
  }
  if (evento.livemode) return r(400, { error: 'solo_modo_de_prueba', mensaje: 'Se rechaza un evento de producción.' });
  try {
    const res = await d.db.aplicarEvento(evento);
    return r(200, { recibido: true, ...res });
  } catch (e) {
    const codigo = (e as { code?: string }).code;
    // Un dato que la base considera imposible no mejora reintentándolo: 400. El resto, 500 para que Stripe reintente.
    if (codigo === '22023') return r(400, { error: 'evento_rechazado', mensaje: (e as Error).message });
    return r(500, { error: 'no_aplicado', mensaje: 'No se pudo aplicar el evento; Stripe lo reintentará.' });
  }
}
