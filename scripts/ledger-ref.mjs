// Implementación de referencia del libro inmutable (hash_alg sha256-v1), escrita aparte del SQL.
// Sirve para contrastar la fórmula del servidor con una segunda implementación: si SQL y Node
// discrepan en un vector, uno de los dos tiene un error. Los vectores están en
// supabase/tests/vectors/ledger_v1.json y se repiten en 03_libro_inmutable.test.sql.
import { createHash } from 'node:crypto';

const sha256 = (...partes) => {
  const h = createHash('sha256');
  for (const p of partes) h.update(p);
  return h.digest();
};
const uuidBytes = (u) => Buffer.from(u.replaceAll('-', ''), 'hex');
const int8 = (n) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64BE(BigInt(n));
  return b;
};

export const genesis = (tenant) =>
  sha256(Buffer.from('KANTEN-LEDGER-V1-GENESIS'), Buffer.from([0]), uuidBytes(tenant));

// Microsegundos desde la época a partir de una cadena ISO con zona. Se evita Date, que solo
// llega a milisegundos, y se trabaja con la parte fraccionaria como texto.
export const micros = (iso) => {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/.exec(iso);
  if (!m) throw new Error(`Fecha no válida: ${iso}`);
  const seg = BigInt(Date.parse(`${m[1]}${m[3]}`)) / 1000n;
  return seg * 1000000n + BigInt((m[2] ?? '').padEnd(6, '0') || '0');
};

// Codificaciones con presencia o longitud, iguales a ledger.opt_uuid, ledger.campo y
// ledger.campo_bytes del servidor.
const optUuid = (u) => (u == null ? Buffer.alloc(17) : Buffer.concat([Buffer.from([1]), uuidBytes(u)]));
const campo = (t) => {
  if (t == null) return int8(-1);
  const b = Buffer.from(t, 'utf8');
  return Buffer.concat([int8(b.length), b]);
};
const campoBytes = (b) => (b == null ? int8(-1) : Buffer.concat([int8(b.length), b]));

// hash = SHA-256( 'KANTEN-LEDGER-V1' 00 tenant seq prev micros registrado_por estado_trabajador
//                 estado_cadena firma firma_alg firma_verificada longitud(contenido) contenido ).
export const hashEvento = ({ tenant, seq, prev, recibido, registradoPor = null, trabajadorEstado,
  estadoCadena, firma = null, firmaAlg = null, firmaVerificada = false, contenido }) => {
  const c = Buffer.from(contenido, 'utf8');
  return sha256(
    Buffer.from('KANTEN-LEDGER-V1'), Buffer.from([0]),
    uuidBytes(tenant), int8(seq), prev, int8(micros(recibido)),
    optUuid(registradoPor), campo(trabajadorEstado), campo(estadoCadena),
    campoBytes(firma), campo(firmaAlg), Buffer.from([firmaVerificada ? 1 : 0]),
    int8(c.length), c);
};

export const hashDispositivo = (contenido) => sha256(Buffer.from(contenido, 'utf8'));

export const raizMerkle = (hojas) => {
  if (hojas.length === 0) throw new Error('Un lote sin eventos no tiene raíz');
  let nivel = hojas.map((h) => sha256(Buffer.from([0]), h));
  while (nivel.length > 1) {
    const sig = [];
    for (let i = 0; i < nivel.length; i += 2) {
      sig.push(i + 1 < nivel.length ? sha256(Buffer.from([1]), nivel[i], nivel[i + 1]) : nivel[i]);
    }
    nivel = sig;
  }
  return nivel[0];
};

// Árbol de la RFC 6962 por definición recursiva, para contrastar el método por niveles.
export const raizMerkleRfc6962 = (hojas) => {
  const mth = (xs) => {
    if (xs.length === 1) return sha256(Buffer.from([0]), xs[0]);
    let k = 1;
    while (k * 2 < xs.length) k *= 2;
    return sha256(Buffer.from([1]), mth(xs.slice(0, k)), mth(xs.slice(k)));
  };
  return mth(hojas);
};

// Cadena completa a partir de eventos en orden de recepción.
export const cadena = (tenant, eventos) => {
  let prev = genesis(tenant);
  return eventos.map((e, i) => {
    const hash = hashEvento({ ...e, tenant, seq: i + 1, prev });
    const fila = { seq: i + 1, prev: prev.toString('hex'), hash: hash.toString('hex') };
    prev = hash;
    return fila;
  });
};
