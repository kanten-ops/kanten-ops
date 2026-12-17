import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ErrorFirma, firmarCuerpo, verificarFirma } from './firma_webhook.ts';

const SECRETO = 'whsec_prueba_no_real_0123456789';
const CUERPO = '{"id":"evt_1","object":"event"}';
const T = 1_800_000_000;

async function motivo(f: () => Promise<void>) {
  try { await f(); } catch (e) { if (e instanceof ErrorFirma) return e.motivo; throw e; }
  return 'aceptada';
}

test('acepta la firma correcta', async () => {
  const h = await firmarCuerpo(CUERPO, SECRETO, T);
  assert.equal(await motivo(() => verificarFirma(CUERPO, h, SECRETO, T + 10)), 'aceptada');
});

test('vector fijo: el HMAC coincide con una referencia calculada aparte', async () => {
  // Calculado con: printf '1800000000.%s' "$CUERPO" | openssl dgst -sha256 -hmac "$SECRETO"
  const { createHmac } = await import('node:crypto');
  const esperado = createHmac('sha256', SECRETO).update(`${T}.${CUERPO}`).digest('hex');
  assert.equal(await firmarCuerpo(CUERPO, SECRETO, T), `t=${T},v1=${esperado}`);
});

test('rechaza un cuerpo alterado, otro secreto y una firma mal copiada', async () => {
  const h = await firmarCuerpo(CUERPO, SECRETO, T);
  assert.equal(await motivo(() => verificarFirma(CUERPO + ' ', h, SECRETO, T)), 'no_coincide');
  assert.equal(await motivo(() => verificarFirma(CUERPO, h, 'whsec_otro', T)), 'no_coincide');
  assert.equal(await motivo(() => verificarFirma(CUERPO, h.slice(0, -1) + (h.endsWith('0') ? '1' : '0'), SECRETO, T)), 'no_coincide');
});

test('rechaza la repetición tardía y el reloj adelantado', async () => {
  const h = await firmarCuerpo(CUERPO, SECRETO, T);
  assert.equal(await motivo(() => verificarFirma(CUERPO, h, SECRETO, T + 301)), 'fuera_de_tolerancia');
  assert.equal(await motivo(() => verificarFirma(CUERPO, h, SECRETO, T - 301)), 'fuera_de_tolerancia');
  assert.equal(await motivo(() => verificarFirma(CUERPO, h, SECRETO, T + 300)), 'aceptada');
});

test('cabecera ausente o mal formada', async () => {
  assert.equal(await motivo(() => verificarFirma(CUERPO, null, SECRETO, T)), 'cabecera_ausente');
  assert.equal(await motivo(() => verificarFirma(CUERPO, '', SECRETO, T)), 'cabecera_ausente');
  assert.equal(await motivo(() => verificarFirma(CUERPO, 'basura', SECRETO, T)), 'cabecera_mal_formada');
  assert.equal(await motivo(() => verificarFirma(CUERPO, `t=${T}`, SECRETO, T)), 'cabecera_mal_formada');
  assert.equal(await motivo(() => verificarFirma(CUERPO, `v1=${'a'.repeat(64)}`, SECRETO, T)), 'cabecera_mal_formada');
  assert.equal(await motivo(() => verificarFirma(CUERPO, `t=${T},v1=zz`, SECRETO, T)), 'cabecera_mal_formada');
});

test('con varias firmas v1 basta una; las v0 se ignoran', async () => {
  const buena = (await firmarCuerpo(CUERPO, SECRETO, T)).split(',v1=')[1]!;
  assert.equal(await motivo(() => verificarFirma(CUERPO, `t=${T},v1=${'0'.repeat(64)},v1=${buena}`, SECRETO, T)), 'aceptada');
  assert.equal(await motivo(() => verificarFirma(CUERPO, `t=${T},v0=${buena}`, SECRETO, T)), 'cabecera_mal_formada');
  assert.equal(await motivo(() => verificarFirma(CUERPO, `t=${T},v0=${buena},v1=${'0'.repeat(64)}`, SECRETO, T)), 'no_coincide');
});
