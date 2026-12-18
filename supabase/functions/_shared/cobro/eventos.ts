/* eslint-disable @typescript-eslint/no-explicit-any -- los objetos de Stripe son JSON sin tipar: se leen campo a campo y se validan */
// Traduce un evento de Stripe (ya verificado) al formato de cobro.aplicar_evento. Es lógica pura:
// no consulta Stripe ni la base. Lo que decide el estado de la suscripción es el objeto de
// suscripción del evento; el cliente de OpskrOn NO sale de los metadatos, sino del cliente de
// Stripe, que la base conoce desde que se abrió el Checkout.
import { esClaveAntigua, interpretarClave } from './catalogo.ts';

export interface EventoAplicable {
  id: string;
  tipo: string;
  creado: number;
  livemode: boolean;
  customer: string | null;
  suscripcion?: {
    id: string;
    estado: string;
    /** Plan y modalidad salen de las claves de precio de las líneas; nulos si no hay línea de trabajadores. */
    plan: string | null;
    modalidad: string | null;
    trabajadores: number | null;
    complementos: string[];
    total_centimos: number;
    moneda: string;
    periodo_inicio: number | null;
    periodo_fin: number | null;
    cancelar_al_final: boolean;
    /** cancel_at de Stripe (segundos Unix): baja programada a una fecha, por ejemplo el fin de la permanencia. */
    cancela_en: number | null;
    asientos_item_id: string | null;
    /** Suscripción del modelo anterior (precios por centro): no se aplica. */
    antigua: boolean;
  };
  sesion?: { id: string; modo: string | null; pagada: boolean };
}

export class EventoNoValido extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EventoNoValido';
  }
}

function idDe(x: any): string | null {
  if (typeof x === 'string') return x;
  if (x && typeof x.id === 'string') return x.id;
  return null;
}

export function traducirEvento(ev: any): EventoAplicable {
  if (!ev || typeof ev.id !== 'string' || typeof ev.type !== 'string' || typeof ev.created !== 'number' || typeof ev.livemode !== 'boolean') {
    throw new EventoNoValido('El evento no tiene id, type, created y livemode');
  }
  const base: EventoAplicable = { id: ev.id, tipo: ev.type, creado: ev.created, livemode: ev.livemode, customer: null };
  const o = ev.data?.object;
  if (!o || typeof o !== 'object') return base;

  if (ev.type.startsWith('customer.subscription.')) {
    base.customer = idDe(o.customer);
    const items: any[] = Array.isArray(o.items?.data) ? o.items.data : [];
    let total = 0;
    let plan: string | null = null;
    let modalidad: string | null = null;
    let trabajadores: number | null = null;
    let asientosItem: string | null = null;
    let antigua = false;
    const complementos = new Set<string>();
    for (const it of items) {
      const clave: string | undefined = it?.price?.lookup_key ?? undefined;
      const cantidad = Number.isInteger(it?.quantity) ? it.quantity : 1;
      total += (Number.isInteger(it?.price?.unit_amount) ? it.price.unit_amount : 0) * cantidad;
      const k = interpretarClave(clave);
      if (k?.tipo === 'asiento') {
        plan = k.plan;
        modalidad = k.modalidad;
        trabajadores = cantidad;
        asientosItem = typeof it?.id === 'string' ? it.id : null;
      } else if (k?.tipo === 'complemento') complementos.add(k.complemento);
      else if (!k && esClaveAntigua(clave)) antigua = true;
    }
    // En la API reciente el periodo está en cada línea; en las antiguas, en la suscripción.
    const it0 = items[0] ?? {};
    base.suscripcion = {
      id: String(o.id ?? ''),
      estado: String(o.status ?? ''),
      plan, modalidad, trabajadores,
      complementos: [...complementos].sort(),
      total_centimos: total,
      moneda: String(o.currency ?? items[0]?.price?.currency ?? 'eur'),
      periodo_inicio: it0.current_period_start ?? o.current_period_start ?? null,
      periodo_fin: it0.current_period_end ?? o.current_period_end ?? null,
      // Cualquiera de las dos formas de programar la baja cuenta: al final del periodo o en una fecha (cancel_at).
      cancelar_al_final: o.cancel_at_period_end === true || typeof o.cancel_at === 'number',
      cancela_en: typeof o.cancel_at === 'number' ? o.cancel_at : null,
      asientos_item_id: asientosItem,
      antigua: antigua && plan === null,
    };
  } else if (['checkout.session.completed', 'checkout.session.expired', 'checkout.session.async_payment_succeeded'].includes(ev.type)) {
    base.customer = idDe(o.customer);
    base.sesion = { id: String(o.id ?? ''), modo: typeof o.mode === 'string' ? o.mode : null, pagada: o.payment_status === 'paid' };
  } else {
    base.customer = idDe(o.customer);
  }
  return base;
}
