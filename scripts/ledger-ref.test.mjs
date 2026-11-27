import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { raizMerkle, raizMerkleRfc6962, genesis, micros } from './ledger-ref.mjs';

test('el árbol por niveles coincide con la definición recursiva de la RFC 6962 (1 a 40 hojas)', () => {
  for (let n = 1; n <= 40; n++) {
    const hojas = Array.from({ length: n }, (_, i) => createHash('sha256').update(`h${i}`).digest());
    assert.equal(raizMerkle(hojas).toString('hex'), raizMerkleRfc6962(hojas).toString('hex'), `n=${n}`);
  }
});

test('la génesis depende del tenant', () => {
  assert.notEqual(
    genesis('11111111-1111-4111-8111-111111111111').toString('hex'),
    genesis('22222222-2222-4222-8222-222222222222').toString('hex'));
});

test('los microsegundos conservan la parte fraccionaria y la zona', () => {
  assert.equal(micros('2026-11-27T10:00:00.123456Z'), micros('2026-11-27T11:00:00.123456+01:00'));
  assert.equal(micros('2026-11-27T10:00:00.5Z') - micros('2026-11-27T10:00:00Z'), 500000n);
});

test('los vectores guardados están al día con el generador', () => {
  const json = () => readFileSync('supabase/tests/vectors/ledger_v1.json', 'utf8');
  const sql = () => readFileSync('supabase/tests/database/fixtures/vectores_ledger.sql', 'utf8');
  const antes = [json(), sql()];
  execFileSync('node', ['scripts/ledger-vectors-gen.mjs']);
  assert.deepEqual([json(), sql()], antes);
});
