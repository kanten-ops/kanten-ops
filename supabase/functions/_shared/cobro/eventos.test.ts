import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventoNoValido, traducirEvento } from './eventos.ts';
import { AJUSTE_MINIMO, BASE, MODULOS } from './catalogo.ts';

const item = (clave: string, centimos: number, cantidad: number, periodo = true) => ({
  quantity: cantidad, price: { lookup_key: clave, unit_amount: centimos, currency: 'eur' },
  ...(periodo ? { current_period_start: 1800000000, current_period_end: 1802592000 } : {}),
});

const sub = (items: unknown[], extra: Record<string, unknown> = {}) => ({
  id: 'evt_1', type: 'customer.subscription.updated', created: 1800000001, livemode: false,
  data: { object: { id: 'sub_1', object: 'subscription', status: 'active', customer: 'cus_1', currency: 'eur', cancel_at_period_end: false, items: { data: items }, ...extra } },
});

test('traduce una suscripción: centros, módulos, total y periodo', () => {
  const e = traducirEvento(sub([
    item(BASE.lookup_key, 900, 3), item(MODULOS.cuadrantes!.lookup_key, 500, 3), item(MODULOS.ausencias!.lookup_key, 300, 3),
  ]));
  assert.equal(e.customer, 'cus_1');
  assert.equal(e.suscripcion!.centros, 3);
  assert.deepEqual(e.suscripcion!.modulos, ['ausencias', 'cuadrantes']);
  assert.equal(e.suscripcion!.total_centimos, 3 * (900 + 500 + 300));
  assert.equal(e.suscripcion!.periodo_fin, 1802592000);
  assert.equal(e.suscripcion!.estado, 'active');
});

test('la línea de ajuste a la mínima cuenta en el total pero no en los centros ni en los módulos', () => {
  const e = traducirEvento(sub([item(BASE.lookup_key, 900, 1), item(AJUSTE_MINIMO.lookup_key, 1, 4000)]));
  assert.equal(e.suscripcion!.centros, 1);
  assert.deepEqual(e.suscripcion!.modulos, []);
  assert.equal(e.suscripcion!.total_centimos, 4900);
});

test('ignora precios que no son de Kanten y acepta el cliente como objeto y el periodo antiguo', () => {
  const e = traducirEvento(sub([item('otra_cosa', 100, 7, false), item(BASE.lookup_key, 900, 2, false)],
    { customer: { id: 'cus_obj' }, current_period_start: 1, current_period_end: 2, cancel_at_period_end: true }));
  assert.equal(e.customer, 'cus_obj');
  assert.equal(e.suscripcion!.centros, 2);
  assert.equal(e.suscripcion!.periodo_inicio, 1);
  assert.equal(e.suscripcion!.cancelar_al_final, true);
});

test('traduce el Checkout y deja pasar los demás tipos solo con lo básico', () => {
  const c = traducirEvento({ id: 'evt_2', type: 'checkout.session.completed', created: 5, livemode: false, data: { object: { id: 'cs_test_1', customer: 'cus_1' } } });
  assert.deepEqual(c.sesion, { id: 'cs_test_1' });
  const i = traducirEvento({ id: 'evt_3', type: 'invoice.paid', created: 5, livemode: false, data: { object: { customer: 'cus_1' } } });
  assert.equal(i.suscripcion, undefined);
  assert.equal(i.customer, 'cus_1');
});

test('rechaza un evento sin lo imprescindible', () => {
  for (const x of [null, {}, { id: 'evt', type: 't', created: '5', livemode: false }, { id: 'evt', type: 't', created: 5 }]) {
    assert.throws(() => traducirEvento(x), EventoNoValido);
  }
});
