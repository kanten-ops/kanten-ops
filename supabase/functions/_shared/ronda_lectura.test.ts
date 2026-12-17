import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerPunto, respuestaDeError, validar, type Dependencias } from './ronda_lectura.ts';

const U = '11111111-1111-4111-8111-111111111111';
const base = { id: '22222222-2222-4222-8222-222222222222', ronda: '33333333-3333-4333-8333-333333333333', punto: '44444444-4444-4444-8444-444444444444', sdm: `${'a'.repeat(32)}:${'b'.repeat(16)}` };

test('acepta una lectura completa y normaliza la hora', () => {
  const v = validar({ ...base, declarada: '2026-12-20T22:00:00+01:00', lat: 40.4, lon: -3.7, precision: 12, nota: 'ok', respuestas: [{ id: 't1', hecha: true }], foto: { b64: 'AA==' } });
  assert.ok(v.ok);
  if (v.ok) { assert.equal(v.lectura.declarada, '2026-12-20T21:00:00.000Z'); assert.equal(v.lectura.punto, base.punto); assert.equal(v.lectura.firma, null); }
});

test('rechaza identificadores, mensajes, posiciones, horas y archivos que no valen', () => {
  const motivo = (c: Record<string, unknown>) => { const v = validar({ ...base, ...c }); return v.ok ? null : v.motivo; };
  assert.equal(motivo({ id: 'x' }), 'identificador_no_valido');
  assert.equal(motivo({ ronda: null }), 'identificador_no_valido');
  assert.equal(motivo({ dispositivo: 'no' }), 'identificador_no_valido');
  assert.equal(motivo({ sdm: 'hola' }), 'mensaje_de_placa_no_valido');
  assert.equal(motivo({ lat: 91 }), 'posicion_no_valida');
  assert.equal(motivo({ lon: '3' }), 'posicion_no_valida');
  assert.equal(motivo({ declarada: 'ayer' }), 'hora_no_valida');
  assert.equal(motivo({ foto: [1] }), 'archivo_no_valido');
  assert.equal(motivo({ foto: { b64: 'x'.repeat(1_200_000) } }), 'archivo_no_valido');
  assert.equal(motivo({ respuestas: 'x' }), 'respuestas_no_validas');
  assert.equal(motivo({ respuestas: new Array(41).fill({}) }), 'respuestas_no_validas');
  assert.equal(motivo({ punto: undefined }), null, 'el punto puede faltar: lo deduce la placa');
});

test('sin sesión no se llama a la base; con sesión se pasa la lectura validada', async () => {
  let llamadas = 0;
  const dep: Dependencias = { usuario: async (t) => (t === 'bueno' ? { id: U, mfa: false } : null), leer: async (u, l) => { llamadas++; return { estado: 'aceptada', u: u.id, id: l.id }; } };
  const a = await leerPunto(dep, null, base);
  assert.equal(a.status, 401); assert.equal(llamadas, 0);
  const b = await leerPunto(dep, 'bueno', { ...base, sdm: 'mal' });
  assert.equal(b.status, 400); assert.equal(llamadas, 0);
  const c = await leerPunto(dep, 'bueno', base);
  assert.equal(c.status, 200); assert.equal(llamadas, 1);
  assert.deepEqual(c.cuerpo, { estado: 'aceptada', u: U, id: base.id });
});

test('los errores definitivos salen como 4xx y los pasajeros como 503 para reintentar', () => {
  assert.equal(respuestaDeError({ code: '22023' }).status, 422);
  assert.equal(respuestaDeError({ code: '42501' }).status, 403);
  assert.equal(respuestaDeError({ code: '57P01' }).status, 503);
  assert.equal(respuestaDeError(new Error('x')).status, 503);
});
