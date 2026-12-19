import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kekWebhookValida, secretoValido } from './secreto_entrega.ts';

test('el secreto de entrega solo vale si es idéntico, de cualquier longitud', async () => {
  assert.equal(await secretoValido('abc123', 'abc123'), true);
  assert.equal(await secretoValido('abc124', 'abc123'), false);
  assert.equal(await secretoValido('abc12', 'abc123'), false, 'más corto');
  assert.equal(await secretoValido('abc1234', 'abc123'), false, 'más largo');
  assert.equal(await secretoValido('', 'abc123'), false);
  assert.equal(await secretoValido('x'.repeat(10_000), 'abc123'), false, 'una cabecera enorme tampoco se cuela ni da error');
});

test('un secreto esperado vacío (variable sin fijar) no valida nada, ni siquiera una cabecera vacía', async () => {
  assert.equal(await secretoValido('', ''), false);
  assert.equal(await secretoValido('lo que sea', ''), false);
});

test('la clave de envoltura son 64 cifras hexadecimales en minúscula', () => {
  assert.equal(kekWebhookValida('ab'.repeat(32)), true);
  for (const k of [undefined, null, '', 'ab'.repeat(31), 'ab'.repeat(33), 'AB'.repeat(32), 'zz'.repeat(32), ' ' + 'ab'.repeat(32)]) assert.equal(kekWebhookValida(k as string), false, String(k));
});
