import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearClienteStripe } from './stripe.ts';

test('sin versión fijada no se manda Stripe-Version; con ella, sí', async () => {
  const cabeceras: Record<string, string>[] = [];
  const fetchFn = (async (_u: string, init: RequestInit) => { cabeceras.push(init.headers as Record<string, string>); return new Response('{}', { status: 200 }); }) as typeof fetch;
  await crearClienteStripe({ clave: 'sk_test_abc', fetchFn }).post('/v1/x', {});
  await crearClienteStripe({ clave: 'sk_test_abc', fetchFn, version: '2026-11-18.endive' }).post('/v1/x', {});
  assert.equal(cabeceras[0]!['Stripe-Version'], undefined);
  assert.equal(cabeceras[1]!['Stripe-Version'], '2026-11-18.endive');
});
