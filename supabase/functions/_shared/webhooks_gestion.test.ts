// Gestión de secretos de webhook: la función de borde pone la clave de envoltura y falla cerrada si no la tiene.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atenderGestion, CABECERAS_GESTION, validarGuardar, validarRotar, type DependenciasGestion } from './webhooks_gestion.ts';

const KEK = 'ab'.repeat(32);
const ID = '11111111-1111-4111-8111-111111111111';
const ok = { nombre: 'Suite', url: 'https://hooks.ejemplo.test/a', eventos: ['periodo.cerrado'] };

function dobles(respuesta: { status: number; cuerpo: unknown } = { status: 200, cuerpo: { id: ID, secreto: 'whsec_' + 'c'.repeat(64) } }) {
  const llamadas: { nombre: string; token: string; args: Record<string, unknown> }[] = [];
  const dep: DependenciasGestion = { rpc: async (nombre, token, args) => (llamadas.push({ nombre, token, args }), respuesta) };
  return { dep, llamadas };
}

test('M-1: sin clave de envoltura, o con una que no son 64 cifras hexadecimales, falla cerrada y no llama a la base', async () => {
  for (const k of [undefined, '', 'ab'.repeat(31), 'zz'.repeat(32), 'AB'.repeat(32)]) {
    const { dep, llamadas } = dobles();
    const r = await atenderGestion(dep, k, '/webhook/guardar', 'tok', ok, 'https');
    assert.equal(r.status, 503, String(k));
    assert.equal(r.cuerpo.motivo, 'servicio_sin_clave_de_envoltura');
    assert.equal(llamadas.length, 0);
  }
});

test('el alta reenvía a la base con la sesión de la persona y la clave de envoltura, y devuelve el secreto una vez, sin caché', async () => {
  const { dep, llamadas } = dobles();
  const r = await atenderGestion(dep, KEK, '/webhook/guardar', 'tok-de-la-persona', { ...ok, activo: true, extra: 'se ignora' }, 'https');
  assert.equal(r.status, 200);
  assert.match(String(r.cuerpo.secreto), /^whsec_[0-9a-f]{64}$/);
  assert.deepEqual(llamadas, [{ nombre: 'integ_webhook_guardar', token: 'tok-de-la-persona', args: { p: { ...ok, activo: true }, p_kek: KEK } }]);
  for (const [k, v] of Object.entries(CABECERAS_GESTION)) assert.equal(r.cabeceras[k], v);
  assert.match(r.cabeceras['cache-control']!, /no-store/);
});

test('la rotación pide el solape (24 horas por defecto) y también lleva la clave de envoltura', async () => {
  const { dep, llamadas } = dobles();
  await atenderGestion(dep, KEK, '/webhook/rotar', 'tok', { id: ID }, 'https');
  await atenderGestion(dep, KEK, '/webhook/rotar', 'tok', { id: ID, solape_horas: 0 }, 'https');
  assert.deepEqual(llamadas.map((l) => [l.nombre, l.args]), [
    ['integ_webhook_rotar_secreto', { p_id: ID, p_solape_horas: 24, p_kek: KEK }],
    ['integ_webhook_rotar_secreto', { p_id: ID, p_solape_horas: 0, p_kek: KEK }],
  ]);
});

test('sin sesión, sin https o con una ruta desconocida no se llama a la base', async () => {
  const { dep, llamadas } = dobles();
  assert.equal((await atenderGestion(dep, KEK, '/webhook/guardar', null, ok, 'https')).status, 401);
  assert.equal((await atenderGestion(dep, KEK, '/webhook/guardar', 'tok', ok, null)).status, 400, 'sin x-forwarded-proto');
  assert.equal((await atenderGestion(dep, KEK, '/webhook/guardar', 'tok', ok, 'http')).status, 400);
  assert.equal((await atenderGestion(dep, KEK, '/webhook/otra', 'tok', ok, 'https')).status, 404);
  assert.equal(llamadas.length, 0);
});

test('los datos mal formados se rechazan antes de llegar a la base', async () => {
  assert.equal(validarGuardar({ ...ok, id: 'x' }).ok, false);
  assert.equal(validarGuardar({ ...ok, nombre: 3 }).ok, false);
  assert.equal(validarGuardar({ ...ok, eventos: 'periodo.cerrado' }).ok, false);
  assert.equal(validarGuardar({ ...ok, eventos: Array(9).fill('a') }).ok, false);
  assert.equal(validarGuardar({ ...ok, activo: 'si' }).ok, false);
  assert.equal(validarGuardar({ ...ok, url: 'h'.repeat(601) }).ok, false);
  assert.equal(validarRotar({ id: 'x' }).ok, false);
  assert.equal(validarRotar({ id: ID, solape_horas: 169 }).ok, false);
  assert.equal(validarRotar({ id: ID, solape_horas: 1.5 }).ok, false);
  assert.equal(validarRotar({ id: ID, solape_horas: '24' }).ok, false);
  const { dep, llamadas } = dobles();
  assert.equal((await atenderGestion(dep, KEK, '/webhook/guardar', 'tok', { ...ok, eventos: 7 }, 'https')).status, 400);
  assert.equal(llamadas.length, 0);
});

test('un error de la base llega con su mensaje en castellano; uno del servidor, sin detalle interno', async () => {
  const a = await atenderGestion(dobles({ status: 403, cuerpo: { code: '42501', message: 'Solo el administrador con segundo factor', details: null } }).dep, KEK,
    '/webhook/guardar', 'tok', ok, 'https');
  assert.equal(a.status, 403);
  assert.equal(a.cuerpo.mensaje, 'Solo el administrador con segundo factor');
  const b = await atenderGestion(dobles({ status: 400, cuerpo: { code: '22023', message: 'Una empresa tiene como mucho 10 webhooks', details: 'tope_de_webhooks' } }).dep, KEK,
    '/webhook/guardar', 'tok', ok, 'https');
  assert.equal(b.cuerpo.motivo, 'tope_de_webhooks');
  const c = await atenderGestion(dobles({ status: 500, cuerpo: { code: 'XX000', message: 'relation integ.webhook_secreto: password=hunter2' } }).dep, KEK,
    '/webhook/guardar', 'tok', ok, 'https');
  assert.equal(c.status, 502);
  assert.ok(!JSON.stringify(c.cuerpo).includes('hunter2'));
  const d = await atenderGestion({ rpc: async () => { throw new Error('ECONNREFUSED 10.0.0.5'); } }, KEK, '/webhook/guardar', 'tok', ok, 'https');
  assert.equal(d.status, 502);
  assert.ok(!JSON.stringify(d.cuerpo).includes('10.0.0.5'));
});

test('la clave de envoltura no aparece en ninguna respuesta', async () => {
  const { dep } = dobles({ status: 400, cuerpo: { code: '22023', message: 'x' } });
  const r = await atenderGestion(dep, KEK, '/webhook/guardar', 'tok', ok, 'https');
  assert.ok(!JSON.stringify(r).includes(KEK));
});
