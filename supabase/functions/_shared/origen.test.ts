import assert from 'node:assert/strict';
import { test } from 'node:test';
import { huellaDeOrigen, origenDe } from './origen.ts';

const cab = (o: Record<string, string>) => ({ get: (n: string) => o[n.toLowerCase()] ?? null });

test('el origen sale de cf-connecting-ip, x-real-ip o la última de x-forwarded-for', () => {
  assert.equal(origenDe(cab({ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9, 2.2.2.2' })), '1.1.1.1');
  assert.equal(origenDe(cab({ 'x-real-ip': '3.3.3.3' })), '3.3.3.3');
  assert.equal(origenDe(cab({ 'x-forwarded-for': '9.9.9.9, 4.4.4.4' })), '4.4.4.4');
  assert.equal(origenDe(cab({})), null);
});

test('la huella es SHA-256 en hexadecimal, estable y distinta con otra dirección o con otra sal; no contiene la dirección', async () => {
  const a = await huellaDeOrigen('203.0.113.9', 'sal');
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(a, await huellaDeOrigen('203.0.113.9', 'sal'));
  assert.notEqual(a, await huellaDeOrigen('203.0.113.10', 'sal'));
  assert.notEqual(a, await huellaDeOrigen('203.0.113.9', 'otra'));
  assert.ok(!a.includes('203'), 'sin la dirección en claro');
  assert.equal(await huellaDeOrigen(' 2001:DB8::1 ', ''), await huellaDeOrigen('2001:db8::1', ''), 'mayúsculas y espacios no cambian la huella');
});
