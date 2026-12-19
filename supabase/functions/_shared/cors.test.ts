import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cabecerasCors, origenesPermitidos, ORIGENES_POR_DEFECTO } from './cors.ts';

test('sin configurar, solo la aplicación', () => {
  assert.deepEqual(origenesPermitidos(undefined), ORIGENES_POR_DEFECTO);
  assert.deepEqual(origenesPermitidos(''), ORIGENES_POR_DEFECTO);
  assert.deepEqual(origenesPermitidos('*'), ORIGENES_POR_DEFECTO, 'el comodín no se admite');
});

test('la lista admite https y localhost, y descarta lo demás', () => {
  assert.deepEqual(origenesPermitidos('https://app.opskron.com/, http://localhost:3000, http://otro.ejemplo, ftp://x, https://panel.ejemplo.test:8443'),
    ['https://app.opskron.com', 'http://localhost:3000', 'https://panel.ejemplo.test:8443']);
});

test('solo un origen de la lista recibe el permiso, y se le devuelve el suyo, nunca «*»', () => {
  const lista = ['https://app.opskron.com'];
  const a = cabecerasCors('https://app.opskron.com', lista);
  assert.equal(a['access-control-allow-origin'], 'https://app.opskron.com');
  assert.equal(a['vary'], 'Origin');
  for (const o of ['https://malo.ejemplo', 'null', null, 'https://app.opskron.com.malo.ejemplo']) {
    const b = cabecerasCors(o, lista);
    assert.equal(b['access-control-allow-origin'], undefined, String(o));
    assert.equal(b['vary'], 'Origin');
  }
  assert.ok(!JSON.stringify(a).includes('*'));
});
