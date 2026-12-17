import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventoNoValido, traducirEvento } from './eventos.ts';
import { claveAjuste, claveAsiento, claveComplemento, claveInstalacionBase } from './catalogo.ts';

const item = (clave: string, centimos: number, cantidad: number, periodo = true, id = 'si_X1') => ({
  id, quantity: cantidad, price: { lookup_key: clave, unit_amount: centimos, currency: 'eur' },
  ...(periodo ? { current_period_start: 1800000000, current_period_end: 1802592000 } : {}),
});

const sub = (items: unknown[], extra: Record<string, unknown> = {}) => ({
  id: 'evt_1', type: 'customer.subscription.updated', created: 1800000001, livemode: false,
  data: { object: { id: 'sub_1', object: 'subscription', status: 'active', customer: 'cus_1', currency: 'eur', cancel_at_period_end: false, items: { data: items }, ...extra } },
});

test('traduce una suscripción: plan, modalidad, trabajadores, complementos, total y periodo', () => {
  const e = traducirEvento(sub([
    item(claveAsiento('profesional', 'anual'), 3200, 7, true, 'si_ASIENTOS'), item(claveComplemento('api_webhooks', 'anual'), 19000, 1), item(claveComplemento('firma_avanzada', 'anual'), 9000, 1),
  ]));
  assert.equal(e.customer, 'cus_1');
  assert.equal(e.suscripcion!.plan, 'profesional');
  assert.equal(e.suscripcion!.modalidad, 'anual');
  assert.equal(e.suscripcion!.trabajadores, 7);
  assert.equal(e.suscripcion!.asientos_item_id, 'si_ASIENTOS');
  assert.deepEqual(e.suscripcion!.complementos, ['api_webhooks', 'firma_avanzada']);
  assert.equal(e.suscripcion!.total_centimos, 7 * 3200 + 19000 + 9000);
  assert.equal(e.suscripcion!.periodo_fin, 1802592000);
  assert.equal(e.suscripcion!.estado, 'active');
  assert.equal(e.suscripcion!.antigua, false);
});

test('la línea de ajuste a la mínima cuenta en el total pero no en los trabajadores ni en los complementos', () => {
  const e = traducirEvento(sub([item(claveAsiento('esencial', 'mensual'), 149, 3), item(claveAjuste('mensual'), 1, 1053)]));
  assert.equal(e.suscripcion!.trabajadores, 3);
  assert.deepEqual(e.suscripcion!.complementos, []);
  assert.equal(e.suscripcion!.total_centimos, 1500);
});

test('ignora precios que no son de Kanten y acepta el cliente como objeto y el periodo antiguo', () => {
  const e = traducirEvento(sub([item('otra_cosa', 100, 7, false), item(claveAsiento('esencial', 'mensual'), 149, 2, false)],
    { customer: { id: 'cus_obj' }, current_period_start: 1, current_period_end: 2, cancel_at_period_end: true }));
  assert.equal(e.customer, 'cus_obj');
  assert.equal(e.suscripcion!.trabajadores, 2);
  assert.equal(e.suscripcion!.periodo_inicio, 1);
  assert.equal(e.suscripcion!.cancelar_al_final, true);
});

test('una suscripción del modelo anterior se marca como antigua y sin plan', () => {
  const e = traducirEvento(sub([item('kanten_base_centro_mensual', 900, 3), item('kanten_mod_ausencias_centro_mensual', 300, 3)]));
  assert.equal(e.suscripcion!.antigua, true);
  assert.equal(e.suscripcion!.plan, null);
  // Una suscripción sin ninguna línea conocida no es antigua: la base la rechaza por no tener plan.
  const x = traducirEvento(sub([item('otra_cosa', 100, 1)]));
  assert.equal(x.suscripcion!.antigua, false);
  assert.equal(x.suscripcion!.plan, null);
});

test('traduce el Checkout (suscripción y pago único) y deja pasar los demás tipos solo con lo básico', () => {
  const c = traducirEvento({ id: 'evt_2', type: 'checkout.session.completed', created: 5, livemode: false, data: { object: { id: 'cs_test_1', customer: 'cus_1', mode: 'payment', payment_status: 'paid' } } });
  assert.deepEqual(c.sesion, { id: 'cs_test_1', modo: 'payment', pagada: true });
  const s = traducirEvento({ id: 'evt_2b', type: 'checkout.session.async_payment_succeeded', created: 5, livemode: false, data: { object: { id: 'cs_test_1', customer: 'cus_1', mode: 'payment', payment_status: 'paid' } } });
  assert.equal(s.sesion!.pagada, true);
  const np = traducirEvento({ id: 'evt_2c', type: 'checkout.session.completed', created: 5, livemode: false, data: { object: { id: 'cs_test_2', customer: 'cus_1', mode: 'payment', payment_status: 'unpaid' } } });
  assert.equal(np.sesion!.pagada, false);
  const i = traducirEvento({ id: 'evt_3', type: 'invoice.paid', created: 5, livemode: false, data: { object: { customer: 'cus_1' } } });
  assert.equal(i.suscripcion, undefined);
  assert.equal(i.customer, 'cus_1');
  void claveInstalacionBase;
});

test('rechaza un evento sin lo imprescindible', () => {
  for (const x of [null, {}, { id: 'evt', type: 't', created: '5', livemode: false }, { id: 'evt', type: 't', created: 5 }]) {
    assert.throws(() => traducirEvento(x), EventoNoValido);
  }
});

test('una baja programada con cancel_at (fin de permanencia) cuenta como cancelación programada y guarda su fecha', () => {
  const e = traducirEvento(sub([item(claveAsiento('completo', 'mensual'), 520, 7, true)], { cancel_at_period_end: false, cancel_at: 1800000000 }));
  assert.equal(e.suscripcion!.cancelar_al_final, true);
  assert.equal(e.suscripcion!.cancela_en, 1800000000);
  const sin = traducirEvento(sub([item(claveAsiento('completo', 'mensual'), 520, 7, true)], { cancel_at_period_end: false, cancel_at: null }));
  assert.equal(sin.suscripcion!.cancelar_al_final, false);
  assert.equal(sin.suscripcion!.cancela_en, null);
});
