/* eslint-disable @typescript-eslint/no-explicit-any -- los objetos de Stripe son JSON sin tipar: se leen campo a campo y se validan */
// Lógica de las funciones de borde de cobro, sin nada propio de Deno: cada manejador recibe sus
// dependencias (verificación del usuario, base, cliente de Stripe, secretos) y devuelve
// {status, cuerpo}. Las funciones de supabase/functions/cobro y cobro-webhook solo conectan
// peticiones HTTP con estos manejadores. Así se prueban con node --test y con un servidor local.
import {
  calcularPedido, claveAjuste, ErrorPedido, interpretarClave, listaVigente, mercado as mercadoDe, modalidad as modalidadDe, plan as planDe,
  type Pedido,
} from './catalogo.ts';
import { crearClienteStripe, CobroSinConfigurar, ErrorStripe, type ClienteStripe, type Valor } from './stripe.ts';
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
  OPS_APP_URL?: string;
  /** Configuración del portal de cliente (bpc_...), opcional: sin ella Stripe usa la predeterminada. */
  STRIPE_PORTAL_CONFIG?: string;
  /** Secreto del planificador que llama a /sincronizar-pendientes (sin él, la ruta responde 503). */
  OPS_COBRO_CRON_SECRET?: string;
  /**
   * Cada entidad vendedora tiene su cuenta de cobro. La principal usa STRIPE_SECRET_KEY y
   * STRIPE_WEBHOOK_SECRET; las demás, STRIPE_SECRET_KEY_<ALIAS> y STRIPE_WEBHOOK_SECRET_<ALIAS>
   * (el alias en mayúsculas, el de cobro.mercado.cuenta_cobro).
   */
  [otro: string]: string | undefined;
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
const ACTIVAS = ['active', 'trialing', 'past_due'];

/** Alias de la cuenta de cobro de la entidad vendedora de un mercado. */
function cuentaDe(mercadoId: string): string {
  return mercadoDe(mercadoId)?.cuenta_cobro ?? 'principal';
}
function nombreSecreto(base: string, cuenta: string): string {
  return cuenta === 'principal' ? base : `${base}_${cuenta.toUpperCase()}`;
}
function claveStripeDe(d: Dependencias, cuenta: string): string | undefined {
  return d.secretos[nombreSecreto('STRIPE_SECRET_KEY', cuenta)];
}

function stripeDe(d: Dependencias, cuenta: string): ClienteStripe {
  return crearClienteStripe({ clave: claveStripeDe(d, cuenta), fetchFn: d.fetchFn, baseUrl: d.stripeBaseUrl, version: d.secretos.STRIPE_API_VERSION || undefined });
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

/** Comprobaciones comunes a contratar y cambiar: mercado con tarifas y claves de su cuenta de cobro. */
function preparar(ctx: ContextoAdmin, d: Dependencias): { fallo: Respuesta } | { cuenta: string } {
  const m = mercadoDe(ctx.mercado);
  if (!m || m.estado !== 'activo' || !listaVigente(ctx.mercado)) {
    return { fallo: r(422, { error: 'mercado_sin_tarifas', mensaje: 'Su región todavía no tiene tarifas publicadas. Escríbanos para contratar.' }) };
  }
  const cuenta = cuentaDe(ctx.mercado);
  if (!claveStripeDe(d, cuenta)) return { fallo: SIN_CONFIGURAR('la clave secreta de Stripe de su entidad vendedora (STRIPE_SECRET_KEY)') };
  if (!d.secretos.OPS_APP_URL) return { fallo: SIN_CONFIGURAR('la dirección pública de la aplicación (OPS_APP_URL)') };
  return { cuenta };
}

function pedidoDe(ctx: ContextoAdmin, b: Record<string, unknown>, trabajadores: number): Pedido | Respuesta {
  try {
    return calcularPedido({
      mercado: ctx.mercado,
      plan: typeof b.plan === 'string' ? b.plan : '',
      modalidad: typeof b.modalidad === 'string' ? b.modalidad : 'mensual',
      trabajadores,
      instalacion: typeof b.instalacion === 'string' ? b.instalacion : undefined,
      complementos: Array.isArray(b.complementos) ? (b.complementos as string[]) : [],
    });
  } catch (e) {
    if (e instanceof ErrorPedido) return r(422, { error: 'pedido_no_valido', mensaje: e.message });
    throw e;
  }
}
const esRespuesta = (x: Pedido | Respuesta): x is Respuesta => 'status' in x;

async function preciosPorClave(stripe: ClienteStripe, claves: string[]): Promise<{ ids: Map<string, string> } | { fallo: Respuesta }> {
  const precios = await stripe.get('/v1/prices', { lookup_keys: claves, active: true, limit: 100 });
  const ids = new Map<string, string>((precios.data as any[]).map((p) => [p.lookup_key, p.id]));
  const faltan = claves.filter((c) => !ids.has(c));
  if (faltan.length > 0) {
    return { fallo: r(503, { error: 'catalogo_no_creado', mensaje: `Faltan precios en Stripe: ${faltan.join(', ')}. Ejecute scripts/stripe-catalogo.mjs.` }) };
  }
  return { ids };
}

// ---------------------------------------------------------------------------------------------
// Crear la sesión de Checkout
// ---------------------------------------------------------------------------------------------
export async function crearCheckout(token: string | null, cuerpo: unknown, d: Dependencias): Promise<Respuesta> {
  try {
    const a = await admin(d, token);
    if (a.fallo) return a.fallo;
    const { u, ctx } = a as Extract<ResultadoAdmin, { u: Usuario }>;
    const p = preparar(ctx, d);
    if ('fallo' in p) return p.fallo;
    const stripe = stripeDe(d, p.cuenta);

    // Los trabajadores se cuentan en la base de datos: el navegador no los envía.
    const pedido = pedidoDe(ctx, (cuerpo ?? {}) as Record<string, unknown>, Math.max(1, ctx.trabajadores_activos));
    if (esRespuesta(pedido)) return pedido;

    if (ctx.suscripcion_estado && VIGENTES.includes(ctx.suscripcion_estado)) {
      return r(409, { error: 'ya_hay_suscripcion', mensaje: 'La empresa ya tiene una suscripción. Cambie de plan desde Facturación o gestiónela desde el portal.' });
    }

    // Precios por clave de búsqueda: el importe sale de Stripe, no del navegador.
    const claves = [...new Set(pedido.lineas.map((l) => l.lookup_key))];
    const pr = await preciosPorClave(stripe, claves);
    if ('fallo' in pr) return pr.fallo;

    // Cliente de Stripe: uno por empresa. La clave de idempotencia evita duplicados si dos
    // peticiones llegan a la vez; la base se queda con el que guardó primero.
    let customer = ctx.cliente;
    if (!customer) {
      const c = await stripe.post('/v1/customers', {
        name: ctx.nombre, metadata: { ops_tenant_id: ctx.tenant_id },
      }, `ops-cliente-${ctx.tenant_id}`);
      customer = await d.db.asegurarCliente(ctx.tenant_id, c.id);
    }

    const base = d.secretos.OPS_APP_URL!.replace(/\/+$/, '');
    const meta = {
      tenant_id: ctx.tenant_id, plan: pedido.plan, modalidad: pedido.modalidad, trabajadores: pedido.trabajadores,
      instalacion: pedido.instalacion ?? '', complementos: pedido.complementos.join(','),
    };
    const modalidad = modalidadDe(pedido.modalidad)!;
    const prepago = modalidad.pago === 'prepago';
    const ventana = Math.floor((d.ahora?.() ?? Date.now()) / 1000 / 600);
    const sesion = await stripe.post('/v1/checkout/sessions', {
      mode: prepago ? 'payment' : 'subscription',
      // Moneda explícita (la del mercado): Adaptive Pricing de la cuenta no debe decidirla por nosotros.
      currency: pedido.moneda,
      customer,
      client_reference_id: ctx.tenant_id,
      line_items: pedido.lineas.map((l) => ({ price: pr.ids.get(l.lookup_key)!, quantity: l.cantidad })),
      success_url: `${base}/facturacion/resultado?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/facturacion?cancelado=1`,
      locale: 'es',
      billing_address_collection: 'required',
      tax_id_collection: { enabled: true },
      customer_update: { name: 'auto', address: 'auto' },
      metadata: meta,
      ...(prepago ? { invoice_creation: { enabled: true, invoice_data: { metadata: meta } } } : { subscription_data: { metadata: meta } }),
    }, `ops-checkout-${ctx.tenant_id}-${await huella(JSON.stringify([pedido.plan, pedido.modalidad, pedido.trabajadores, pedido.instalacion, pedido.complementos]))}-${ventana}`);

    await d.db.registrarSesion({
      tenant: ctx.tenant_id, usuario: u.id, sesion: sesion.id, plan: pedido.plan, modalidad: pedido.modalidad, trabajadores: pedido.trabajadores,
      instalacion: pedido.instalacion, complementos: pedido.complementos, modo: prepago ? 'payment' : 'subscription',
      totalRecurrente: pedido.total_recurrente_centimos, totalUnico: pedido.total_unico_centimos, mercado: pedido.mercado,
    });
    return r(200, { url: sesion.url, session_id: sesion.id, pedido });
  } catch (e) {
    return errorAResp(e);
  }
}

// ---------------------------------------------------------------------------------------------
// Cambiar plan, modalidad o complementos de una suscripción vigente
// ---------------------------------------------------------------------------------------------
export async function cambiarSuscripcion(token: string | null, cuerpo: unknown, d: Dependencias): Promise<Respuesta> {
  try {
    const a = await admin(d, token);
    if (a.fallo) return a.fallo;
    const { ctx } = a as Extract<ResultadoAdmin, { u: Usuario }>;
    const sus = ctx.suscripcion;
    if (!sus || !ACTIVAS.includes(sus.estado)) return r(409, { error: 'sin_suscripcion', mensaje: 'La empresa no tiene una suscripción vigente: contrate un plan.' });
    if (sus.origen === 'prepago') {
      return r(409, { error: 'cambio_no_disponible', mensaje: 'El contrato prepagado no se cambia desde aquí: escríbanos para ampliarlo.' });
    }
    const p = preparar(ctx, d);
    if ('fallo' in p) return p.fallo;
    const stripe = stripeDe(d, p.cuenta);
    const b = (cuerpo ?? {}) as Record<string, unknown>;
    if (b.instalacion) return r(422, { error: 'pedido_no_valido', mensaje: 'La instalación se contrata con un pedido nuevo, no al cambiar de plan.' });
    const nuevo = pedidoDe(ctx, b, Math.max(1, ctx.trabajadores_activos));
    if (esRespuesta(nuevo)) return nuevo;
    if (modalidadDe(nuevo.modalidad)!.pago === 'prepago') {
      return r(409, { error: 'cambio_no_disponible', mensaje: 'La modalidad trienal es un pago único: cancele la suscripción al final del periodo y contrátela entonces.' });
    }

    // Capacidad apagada (D-119): hoy ninguna modalidad tiene permanencia (permanencia_hasta es siempre nula) y este bloque no actúa.
    // Si una modalidad volviera a tenerla, durante la permanencia solo se sube de plan o se amplía: no se baja la facturación.
    const ahora = d.ahora?.() ?? Date.now();
    if (sus.permanencia_hasta && Date.parse(sus.permanencia_hasta) > ahora && sus.modalidad === 'mensual') {
      const bajaPlan = (planDe(nuevo.plan)?.orden ?? 0) < (planDe(sus.plan)?.orden ?? 0);
      const quitaCompl = sus.complementos.some((c) => !nuevo.complementos.includes(c));
      if (bajaPlan || quitaCompl) {
        return r(409, { error: 'permanencia', mensaje: `El contrato mensual tiene permanencia hasta el ${sus.permanencia_hasta.slice(0, 10)}: hasta entonces solo se puede subir de plan o añadir complementos.` });
      }
    }

    const actual = await stripe.get(`/v1/subscriptions/${sus.referencia}`);
    const existentes: any[] = actual?.items?.data ?? [];
    const claves = [...new Set(nuevo.lineas.map((l) => l.lookup_key))];
    const pr = await preciosPorClave(stripe, claves);
    if ('fallo' in pr) return pr.fallo;
    const items: { [k: string]: Valor }[] = [];
    const reutilizadas = new Set<string>();
    for (const l of nuevo.lineas) {
      const ya = existentes.find((it) => it?.price?.lookup_key === l.lookup_key);
      if (ya) {
        reutilizadas.add(ya.id);
        items.push({ id: ya.id, quantity: l.cantidad });
      } else items.push({ price: pr.ids.get(l.lookup_key)!, quantity: l.cantidad });
    }
    for (const it of existentes) {
      if (reutilizadas.has(it.id)) continue;
      const k = interpretarClave(it?.price?.lookup_key);
      if (k) items.push({ id: it.id, deleted: true });
    }
    const cambiaIntervalo = modalidadDe(sus.modalidad)?.intervalo !== modalidadDe(nuevo.modalidad)?.intervalo;
    await stripe.post(`/v1/subscriptions/${sus.referencia}`, {
      items, proration_behavior: 'create_prorations', // billing_cycle_anchor es un objeto con type en la API vigente (type=now reinicia el ciclo al cambiar de intervalo).
      ...(cambiaIntervalo ? { billing_cycle_anchor: { type: 'now' } } : {}),
      metadata: { tenant_id: ctx.tenant_id, plan: nuevo.plan, modalidad: nuevo.modalidad, complementos: nuevo.complementos.join(',') },
    }, `ops-cambio-${ctx.tenant_id}-${await huella(JSON.stringify([nuevo.plan, nuevo.modalidad, nuevo.complementos, nuevo.trabajadores, sus.referencia]))}-${Math.floor(ahora / 1000 / 600)}`);
    // El plan y los módulos cambian cuando llega el evento firmado de Stripe, no antes.
    return r(200, { ok: true, pedido: nuevo, aviso: 'El cambio se aplica en cuanto Stripe confirme la suscripción.' });
  } catch (e) {
    return errorAResp(e);
  }
}

// ---------------------------------------------------------------------------------------------
// Cancelar al final del periodo o reanudar. Sin permanencia (D-119) la baja es siempre al final del periodo; la rama de permanencia
// queda como capacidad apagada y solo actúa si una suscripción trae permanencia_hasta en el futuro
// ---------------------------------------------------------------------------------------------
export async function cancelarSuscripcion(token: string | null, cuerpo: unknown, d: Dependencias): Promise<Respuesta> {
  try {
    const a = await admin(d, token);
    if (a.fallo) return a.fallo;
    const { ctx } = a as Extract<ResultadoAdmin, { u: Usuario }>;
    const sus = ctx.suscripcion;
    if (!sus || !ACTIVAS.includes(sus.estado) || sus.origen === 'prepago') {
      return r(409, { error: 'sin_suscripcion', mensaje: 'No hay una suscripción periódica que cancelar.' });
    }
    const cuenta = cuentaDe(ctx.mercado);
    if (!claveStripeDe(d, cuenta)) return SIN_CONFIGURAR('la clave secreta de Stripe (STRIPE_SECRET_KEY)');
    const stripe = stripeDe(d, cuenta);
    const reanudar = (cuerpo as { reanudar?: unknown } | null)?.reanudar === true;
    if (reanudar) {
      // Stripe rechaza cancel_at_period_end y cancel_at en la misma petición. Documentado: cancel_at_period_end=false detiene la baja
      // programada. Si la baja se programó con cancel_at (fin de permanencia) y sigue fijada, se quita en una segunda petición.
      const tras = await stripe.post(`/v1/subscriptions/${sus.referencia}`, { cancel_at_period_end: false });
      if (tras?.cancel_at !== undefined && tras?.cancel_at !== null) await stripe.post(`/v1/subscriptions/${sus.referencia}`, { cancel_at: '' });
      return r(200, { ok: true, reanudada: true });
    }
    const ahora = d.ahora?.() ?? Date.now();
    const finPeriodo = sus.periodo_fin ? Date.parse(sus.periodo_fin) : 0;
    const perm = sus.permanencia_hasta ? Date.parse(sus.permanencia_hasta) : 0;
    let fin: number;
    if (perm > ahora && perm > finPeriodo) {
      fin = perm;
      await stripe.post(`/v1/subscriptions/${sus.referencia}`, { cancel_at: Math.floor(perm / 1000) });
    } else {
      fin = finPeriodo;
      await stripe.post(`/v1/subscriptions/${sus.referencia}`, { cancel_at_period_end: true });
    }
    return r(200, {
      ok: true, fin: fin ? new Date(fin).toISOString() : null, por_permanencia: perm > ahora && perm > finPeriodo,
      aviso: 'La suscripción termina en esa fecha y la empresa pasa al plan Gratis. Lo ya guardado no se borra.',
    });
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
    const cuenta = cuentaDe(ctx.mercado);
    if (!claveStripeDe(d, cuenta)) return SIN_CONFIGURAR('la clave secreta de Stripe (STRIPE_SECRET_KEY)');
    if (!d.secretos.OPS_APP_URL) return SIN_CONFIGURAR('la dirección pública de la aplicación (OPS_APP_URL)');
    if (!ctx.cliente) return r(404, { error: 'sin_cliente', mensaje: 'La empresa todavía no tiene nada contratado.' });
    const stripe = stripeDe(d, cuenta);
    const p = await stripe.post('/v1/billing_portal/sessions', {
      customer: ctx.cliente,
      return_url: `${d.secretos.OPS_APP_URL.replace(/\/+$/, '')}/facturacion`,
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
  const cuenta = cuentaDe(String(e.mercado ?? ''));
  return r(200, {
    ...e,
    cobro_configurado: Boolean(claveStripeDe(d, cuenta) && d.secretos[nombreSecreto('STRIPE_WEBHOOK_SECRET', cuenta)]),
  });
}

// ---------------------------------------------------------------------------------------------
// Sincronizar la cantidad de asientos con la suscripción
// ---------------------------------------------------------------------------------------------
export interface ResultadoSincronizacion {
  sincronizado: boolean;
  motivo?: 'cobro_sin_configurar' | 'sin_suscripcion' | 'prepago' | 'stripe' | 'sin_cambio';
  trabajadores?: number;
  antes?: number | null;
  mensaje?: string;
}

/**
 * Deja la cantidad de la línea de trabajadores (y el ajuste a la mínima) de la suscripción al día con los
 * trabajadores activos de la base de datos. FALLA SUAVEMENTE: sin Stripe configurado, sin suscripción o con
 * un error de Stripe devuelve sincronizado: false con su motivo y no lanza nada, de modo que dar de alta o
 * de baja a un trabajador nunca se rompe por el cobro.
 */
export async function sincronizarEmpresa(ctx: ContextoAdmin, d: Dependencias): Promise<ResultadoSincronizacion> {
  const sus = ctx.suscripcion;
  const cuenta = cuentaDe(ctx.mercado);
  if (!claveStripeDe(d, cuenta)) return { sincronizado: false, motivo: 'cobro_sin_configurar' };
  if (!sus || !ACTIVAS.includes(sus.estado)) return { sincronizado: false, motivo: 'sin_suscripcion' };
  if (sus.origen === 'prepago') return { sincronizado: false, motivo: 'prepago' };
  const n = Math.max(1, ctx.trabajadores_activos);
  try {
    const stripe = stripeDe(d, cuenta);
    const pedido = calcularPedido({ mercado: ctx.mercado, plan: sus.plan, modalidad: sus.modalidad, trabajadores: n, complementos: sus.complementos });
    const actual = await stripe.get(`/v1/subscriptions/${sus.referencia}`);
    const existentes: any[] = actual?.items?.data ?? [];
    const asiento = existentes.find((it) => interpretarClave(it?.price?.lookup_key)?.tipo === 'asiento');
    const ajuste = existentes.find((it) => interpretarClave(it?.price?.lookup_key)?.tipo === 'ajuste');
    if (!asiento) return { sincronizado: false, motivo: 'stripe', mensaje: 'La suscripción de Stripe no tiene línea de trabajadores.' };
    const unidades = pedido.ajuste_minimo_centimos;
    const igual = asiento.quantity === n && (ajuste?.quantity ?? 0) === unidades;
    if (!igual) {
      const items: { [k: string]: Valor }[] = [{ id: asiento.id, quantity: n }];
      if (ajuste && unidades > 0) items.push({ id: ajuste.id, quantity: unidades });
      else if (ajuste) items.push({ id: ajuste.id, deleted: true });
      else if (unidades > 0) {
        const pr = await preciosPorClave(stripe, [claveAjuste(sus.modalidad)]);
        if ('fallo' in pr) return { sincronizado: false, motivo: 'stripe', mensaje: String(pr.fallo.cuerpo.mensaje) };
        items.push({ price: pr.ids.get(claveAjuste(sus.modalidad))!, quantity: unidades });
      }
      await stripe.post(`/v1/subscriptions/${sus.referencia}`, { items, proration_behavior: 'create_prorations' },
        `ops-asientos-${sus.referencia}-${n}-${unidades}-${Math.floor((d.ahora?.() ?? Date.now()) / 1000 / 60)}`);
    }
    await d.db.asientosHechos(ctx.tenant_id, true);
    return { sincronizado: true, motivo: igual ? 'sin_cambio' : undefined, trabajadores: n, antes: asiento.quantity ?? null };
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : 'Error desconocido';
    try { await d.db.asientosHechos(ctx.tenant_id, false, mensaje); } catch { /* el aviso de fallo no puede romper nada */ }
    return { sincronizado: false, motivo: 'stripe', mensaje };
  }
}

/** Ruta del administrador: sincroniza su empresa. Responde 200 aunque no pueda sincronizar. */
export async function sincronizarAsientos(token: string | null, d: Dependencias): Promise<Respuesta> {
  const a = await admin(d, token);
  if (a.fallo) return a.fallo;
  const { ctx } = a as Extract<ResultadoAdmin, { u: Usuario }>;
  return r(200, { ...(await sincronizarEmpresa(ctx, d)) });
}

/** Ruta del planificador: recorre la cola de asientos pendientes. Se autentica con un secreto compartido. */
export async function sincronizarPendientes(secretoRecibido: string | null, d: Dependencias): Promise<Respuesta> {
  const esperado = d.secretos.OPS_COBRO_CRON_SECRET;
  if (!esperado) return SIN_CONFIGURAR('el secreto del planificador (OPS_COBRO_CRON_SECRET)');
  if (!secretoRecibido || secretoRecibido.length !== esperado.length) return r(401, { error: 'no_autorizado' });
  let dif = 0;
  for (let i = 0; i < esperado.length; i++) dif |= esperado.charCodeAt(i) ^ secretoRecibido.charCodeAt(i);
  if (dif !== 0) return r(401, { error: 'no_autorizado' });
  const pendientes = await d.db.pendientes(25);
  const resultados: Record<string, unknown>[] = [];
  for (const t of pendientes) {
    const ctx = await d.db.contextoTenant(t);
    if (!ctx) continue;
    const res = await sincronizarEmpresa(ctx, d);
    // Sin suscripción periódica ya no hay nada que sincronizar: se da por hecho para no repetir.
    if (!res.sincronizado && (res.motivo === 'sin_suscripcion' || res.motivo === 'prepago')) await d.db.asientosHechos(t, true);
    resultados.push({ tenant_id: t, ...res });
  }
  return r(200, { procesadas: resultados.length, resultados });
}

// ---------------------------------------------------------------------------------------------
// Receptor de webhooks
// ---------------------------------------------------------------------------------------------
export async function recibirWebhook(cuerpoCrudo: string, cabeceraFirma: string | null, d: Dependencias, cuenta = 'principal'): Promise<Respuesta> {
  const secreto = d.secretos[nombreSecreto('STRIPE_WEBHOOK_SECRET', cuenta)];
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
