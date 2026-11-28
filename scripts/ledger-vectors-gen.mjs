// Genera los vectores del libro (JSON) y su versión SQL para las pruebas pgTAP.
// Uso: node scripts/ledger-vectors-gen.mjs   (la prueba ledger-ref.test.mjs comprueba que están al día)
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cadena, genesis, hashDispositivo, raizMerkle } from './ledger-ref.mjs';

const tenant = '11111111-1111-4111-8111-111111111111';
const dev = '22222222-2222-4222-8222-222222222222';
const wrk = '33333333-3333-4333-8333-333333333333';
const boot = '44444444-4444-4444-8444-444444444444';
const actor = '66666666-6666-4666-8666-666666666666';

const aparato = (n, prev) => JSON.stringify({
  event_id: `5555555${n}-5555-4555-8555-555555555555`, origen: 'aparato', device_id: dev, device_seq: n,
  device_prev_hash: prev, worker_ref: wrk, event_type: 'entrada', schema_version: 1,
  t_wall: `2026-11-27T08:0${n}:00.123456+01:00`, t_mono: 1000 * n, boot_id: boot, declared_time_quality: 'anclada',
  declared_metodo: 'nfc_sdm', declared_g_level: 3
});
// El tercero lleva texto con acentos y emojis solo para fijar que la longitud se cuenta en bytes.
const servidor = JSON.stringify({
  event_id: '55555553-5555-4555-8555-555555555555', origen: 'servidor', worker_ref: wrk,
  event_type: 'correccion', schema_version: 1, t_wall: '2026-11-27T08:03:00Z', declared_time_quality: 'anclada',
  declared_metodo: 'servidor', declared_g_level: 0, nota_solo_para_el_vector: 'acentuación ñ é ü 日本 😀'
});
const c1 = aparato(1, '0'.repeat(64));
const h1 = hashDispositivo(c1).toString('hex');
const c2 = aparato(2, h1);
const firma2 = createHash('sha256').update('firma de prueba').digest();
const eventos = [
  { recibido: '2026-11-27T10:00:01.100001Z', registradoPor: null, trabajadorEstado: 'activo',
    estadoCadena: 'continua', firma: null, firmaAlg: null, firmaVerificada: false, contenido: c1 },
  { recibido: '2026-11-27T10:00:02.200002Z', registradoPor: actor, trabajadorEstado: 'temporal_vigente',
    estadoCadena: 'continua', firma: Buffer.concat([firma2, firma2]), firmaAlg: 'ecdsa-p256-sha256',
    firmaVerificada: false, contenido: c2 },
  { recibido: '2026-11-27T10:00:03.300003Z', registradoPor: null, trabajadorEstado: 'baja',
    estadoCadena: 'no_aplica', firma: Buffer.from('aa', 'hex'), firmaAlg: 'ed25519', firmaVerificada: true,
    contenido: servidor }
];
const filas = cadena(tenant, eventos);
const merkle = [];
for (let n = 1; n <= 9; n++) {
  const hojas = Array.from({ length: n }, (_, i) => createHash('sha256').update(`hoja-${i}`).digest());
  merkle.push({ n, raiz: raizMerkle(hojas).toString('hex') });
}
const vec = {
  tenant, device: dev, genesis: genesis(tenant).toString('hex'),
  eventos: eventos.map((e, i) => ({
    ...e, firma: e.firma ? e.firma.toString('hex') : null, hashDispositivo: hashDispositivo(e.contenido).toString('hex'),
    ...filas[i]
  })),
  merkle
};
writeFileSync('supabase/tests/vectors/ledger_v1.json', JSON.stringify(vec, null, 2) + '\n');

const q = (s) => (s == null ? 'null' : `'${String(s).replaceAll("'", "''")}'`);
let sql = `-- GENERADO por scripts/ledger-vectors-gen.mjs desde supabase/tests/vectors/ledger_v1.json. No editar.\n`;
sql += `create temp table vec_evento (seq bigint, recibido timestamptz, actor uuid, trab text, cad text, firma bytea, firma_alg text, verif boolean, contenido text, hash_dispositivo text, prev text, hash text);\n`;
for (const e of vec.eventos) {
  sql += `insert into vec_evento values (${e.seq}, ${q(e.recibido)}, ${q(e.registradoPor)}, ${q(e.trabajadorEstado)}, ${q(e.estadoCadena)}, ${e.firma ? `decode(${q(e.firma)}, 'hex')` : 'null'}, ${q(e.firmaAlg)}, ${e.firmaVerificada}, ${q(e.contenido)}, ${q(e.hashDispositivo)}, ${q(e.prev)}, ${q(e.hash)});\n`;
}
sql += `create temp table vec_merkle (n int, raiz text);\n`;
for (const m of merkle) sql += `insert into vec_merkle values (${m.n}, ${q(m.raiz)});\n`;
sql += `create temp table vec_base (tenant uuid, device uuid, genesis text);\ninsert into vec_base values (${q(tenant)}, ${q(dev)}, ${q(vec.genesis)});\n`;
writeFileSync('supabase/tests/database/fixtures/vectores_ledger.sql', sql);
