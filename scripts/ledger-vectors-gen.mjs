// Genera los vectores del libro (JSON) y su versión SQL para las pruebas pgTAP.
// Uso: node scripts/ledger-vectors-gen.mjs   (la prueba ledger-ref.test.mjs comprueba que están al día)
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cadena, genesis, hashDispositivo, raizMerkle } from './ledger-ref.mjs';

const tenant = '11111111-1111-4111-8111-111111111111';
const dev = '22222222-2222-4222-8222-222222222222';
const wrk = '33333333-3333-4333-8333-333333333333';
const boot = '44444444-4444-4444-8444-444444444444';
const mk = (n, prevDev) => JSON.stringify({
  event_id: `5555555${n}-5555-4555-8555-555555555555`, device_id: dev, device_seq: n,
  device_prev_hash: prevDev, worker_ref: wrk, event_type: 'entrada', schema_version: 1,
  t_wall: `2026-11-27T08:0${n}:00.123456+01:00`, t_mono: 1000 * n, boot_id: boot, time_quality: 'anclada',
  nota: 'acentuación: ñ é ü 日本'
});
const eventos = [];
let prevDev = '0'.repeat(64);
for (let n = 1; n <= 3; n++) {
  const contenido = mk(n, prevDev);
  prevDev = hashDispositivo(contenido).toString('hex');
  eventos.push({
    eventId: JSON.parse(contenido).event_id, deviceId: dev, deviceSeq: n,
    recibido: `2026-11-27T10:00:0${n}.${n}00001Z`, contenido, hashDispositivo: prevDev
  });
}
const filas = cadena(tenant, eventos);
const merkle = [];
for (let n = 1; n <= 9; n++) {
  const hojas = Array.from({ length: n }, (_, i) => createHash('sha256').update(`hoja-${i}`).digest());
  merkle.push({ n, raiz: raizMerkle(hojas).toString('hex') });
}
const vec = {
  tenant, genesis: genesis(tenant).toString('hex'),
  eventos: eventos.map((e, i) => ({ ...e, ...filas[i] })), merkle
};
writeFileSync('supabase/tests/vectors/ledger_v1.json', JSON.stringify(vec, null, 2) + '\n');

const q = (s) => `'${s.replaceAll("'", "''")}'`;
let sql = `-- GENERADO por scripts/ledger-vectors-gen.mjs desde supabase/tests/vectors/ledger_v1.json. No editar.\n`;
sql += `create temp table vec_evento (seq bigint, event_id uuid, device_seq bigint, recibido timestamptz, contenido text, hash_dispositivo text, prev text, hash text);\n`;
for (const e of vec.eventos) {
  sql += `insert into vec_evento values (${e.seq}, ${q(e.eventId)}, ${e.deviceSeq}, ${q(e.recibido)}, ${q(e.contenido)}, ${q(e.hashDispositivo)}, ${q(e.prev)}, ${q(e.hash)});\n`;
}
sql += `create temp table vec_merkle (n int, raiz text);\n`;
for (const m of merkle) sql += `insert into vec_merkle values (${m.n}, ${q(m.raiz)});\n`;
sql += `create temp table vec_base (tenant uuid, device uuid, genesis text);\ninsert into vec_base values (${q(tenant)}, ${q(dev)}, ${q(vec.genesis)});\n`;
writeFileSync('supabase/tests/database/fixtures/vectores_ledger.sql', sql);
