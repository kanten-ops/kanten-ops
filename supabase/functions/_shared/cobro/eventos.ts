/* eslint-disable @typescript-eslint/no-explicit-any -- los objetos de Stripe son JSON sin tipar: se leen campo a campo y se validan */
// Traduce un evento de Stripe (ya verificado) al formato de cobro.aplicar_evento. Es lógica pura:
// no consulta Stripe ni la base. Lo que decide el estado de la suscripción es el objeto de
// suscripción del evento; el cliente de Kanten NO sale de los metadatos, sino del cliente de
// Stripe, que la base conoce desde que se abrió el Checkout.
import { AJUSTE_MINIMO, BASE, moduloDeLookupKey } from './catalogo.ts';

export interface EventoAplicable {
  id: string;
  tipo: string;
  creado: number;
  livemode: boolean;
  customer: string | null;
  suscripcion?: {
    id: string;
    estado: string;
    centros: number;
    modulos: string[];
    total_centimos: number;
    moneda: string;
    periodo_inicio: number | null;
    periodo_fin: number | null;
    cancelar_al_final: boolean;
  };
  sesion?: { id: string };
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
    let centros = 0;
    let total = 0;
    const modulos = new Set<string>();
    for (const it of items) {
      const clave: string | undefined = it?.price?.lookup_key ?? undefined;
      const cantidad = Number.isInteger(it?.quantity) ? it.quantity : 1;
      total += (Number.isInteger(it?.price?.unit_amount) ? it.price.unit_amount : 0) * cantidad;
      if (clave === BASE.lookup_key) centros = Math.max(centros, cantidad);
      else if (clave === AJUSTE_MINIMO.lookup_key) continue;
      else {
        const m = moduloDeLookupKey(clave);
        if (m) {
          modulos.add(m);
          if (centros === 0) centros = cantidad;
        }
      }
    }
    // En la API reciente el periodo está en cada línea; en las antiguas, en la suscripción.
    const it0 = items[0] ?? {};
    base.suscripcion = {
      id: String(o.id ?? ''),
      estado: String(o.status ?? ''),
      centros: Math.max(1, centros),
      modulos: [...modulos].sort(),
      total_centimos: total,
      moneda: String(o.currency ?? items[0]?.price?.currency ?? 'eur'),
      periodo_inicio: it0.current_period_start ?? o.current_period_start ?? null,
      periodo_fin: it0.current_period_end ?? o.current_period_end ?? null,
      cancelar_al_final: o.cancel_at_period_end === true,
    };
  } else if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.expired') {
    base.customer = idDe(o.customer);
    base.sesion = { id: String(o.id ?? '') };
  } else {
    base.customer = idDe(o.customer);
  }
  return base;
}
