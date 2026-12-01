// Pruebas de la herramienta de provisión contra la placa y el servidor simulados.
// Ejecutar: node --test supabase/functions/_shared/*.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PlacaSimulada, ServidorSimulado, provisionar } from './provision.ts';
import { deHex, hex, kMeta, kPlaca, verificarMensaje } from './sdm.ts';

const MAESTRA = new Uint8Array(16); // ficticia: ceros, como en AN12196
const UID = deHex('04c10000000001');

test('provisión de una placa de fábrica: cinco claves cambiadas, SDM activo y confirmación', async () => {
  const placa = new PlacaSimulada(UID);
  const srv = new ServidorSimulado(MAESTRA);
  const r = await provisionar(placa, srv);
  assert.equal(r.estado, 'activa');
  assert.deepEqual(r.ranurasCambiadas, [1, 2, 3, 4, 0]);
  for (let n = 0; n < 5; n++) assert.equal(hex(placa.claves[n]!), hex(await kPlaca(MAESTRA, UID, 1, n)), `ranura ${n}`);
  // Un móvil lee la placa y el verificador acepta el mensaje con contador creciente.
  const m = await placa.leer();
  const v = await verificarMensaje(m, await kMeta(MAESTRA), async (u) => kPlaca(MAESTRA, u, 1, 2));
  assert.ok(v.valido && v.contador === 2);
});

test('un corte a mitad de la provisión se reanuda sin dejar la placa inservible (C-B-13)', async () => {
  const placa = new PlacaSimulada(UID);
  const srv = new ServidorSimulado(MAESTRA);
  placa.cambiosHastaFallo = 2;
  await assert.rejects(provisionar(placa, srv), /Corte simulado/);
  // Dos ranuras ya tienen la clave nueva y tres siguen de fábrica: la placa está a medias.
  assert.equal(placa.claves.filter((k) => k.every((b) => b === 0)).length, 3);
  // Al reanudar, el servidor repite la época porque la placa sigue en provisión, y la herramienta
  // prueba en cada ranura la clave nueva y, si no, la anterior.
  placa.cambiosHastaFallo = Infinity;
  const r = await provisionar(placa, srv);
  assert.equal(r.estado, 'activa');
  assert.equal(r.epoca, 1);
  assert.deepEqual(r.ranurasCambiadas, [3, 4, 0], 'solo cambia las ranuras que faltaban');
  for (let n = 0; n < 5; n++) assert.equal(hex(placa.claves[n]!), hex(await kPlaca(MAESTRA, UID, 1, n)));
});

test('un corte en una reprovisión también se reanuda sobre la misma época', async () => {
  const placa = new PlacaSimulada(UID);
  const srv = new ServidorSimulado(MAESTRA);
  await provisionar(placa, srv);
  // La ranura 1 (metadatos) no depende de la época, de modo que una reprovisión cambia cuatro.
  placa.cambiosHastaFallo = 3;
  await assert.rejects(provisionar(placa, srv));
  placa.cambiosHastaFallo = Infinity;
  const r = await provisionar(placa, srv);
  assert.equal(r.estado, 'activa');
  assert.equal(r.epoca, 2);
  assert.deepEqual(r.ranurasCambiadas, [0]);
});

test('reprovisión: la época sube, las claves cambian y los mensajes antiguos dejan de verificar', async () => {
  const placa = new PlacaSimulada(UID);
  const srv = new ServidorSimulado(MAESTRA);
  await provisionar(placa, srv);
  const viejo = await placa.leer();
  const r2 = await provisionar(placa, srv);
  assert.equal(r2.estado, 'activa');
  assert.equal(r2.epoca, 2);
  const kf2 = await kPlaca(MAESTRA, UID, 2, 2);
  assert.equal((await verificarMensaje(viejo, await kMeta(MAESTRA), async () => kf2)).valido, false);
  assert.equal((await verificarMensaje(await placa.leer(), await kMeta(MAESTRA), async () => kf2)).valido, true);
});

test('una placa con claves de otro cliente no se provisiona y no se toca', async () => {
  const placa = new PlacaSimulada(UID);
  await provisionar(placa, new ServidorSimulado(deHex('00112233445566778899aabbccddeeff')));
  const antes = placa.claves.map(hex);
  const r = await provisionar(placa, new ServidorSimulado(MAESTRA));
  assert.equal(r.estado, 'rechazado');
  assert.deepEqual(placa.claves.map(hex), antes);
});
