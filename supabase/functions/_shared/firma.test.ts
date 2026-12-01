// Pruebas de la verificación de firmas ECDSA P-256 de los dispositivos (L1-S-23 a S-25, parte del borde).
// Ejecutar: node --test supabase/functions/_shared/*.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import {
  altaDispositivo, base64aBytes, bytesABase64, consultarEstado, esSpkiP256, firmar, generarParNoExportable, huella,
  importarClavePublica, mensajeAlta, mensajeEstado, mensajeEvento, registrarEvento, respuestaDeErrorBase, verificar,
  type ClaveRegistrada, type Dependencias,
} from './firma.ts';
import { deHex, hex } from './sdm.ts';

interface Wycheproof {
  numberOfTests: number;
  testGroups: { publicKeyDer: string; sha: string; tests: { tcId: number; msg: string; sig: string; result: string; flags: string[] }[] }[];
}

test('Wycheproof: los 262 vectores ECDSA P-256 SHA-256 en formato P1363 dan el resultado esperado', async () => {
  const w: Wycheproof = JSON.parse(readFileSync(new URL('../../tests/vectors/wycheproof/ecdsa_secp256r1_sha256_p1363_test.json', import.meta.url), 'utf8'));
  let n = 0;
  let validos = 0;
  const fallos: number[] = [];
  for (const g of w.testGroups) {
    assert.equal(g.sha, 'SHA-256');
    const clave = await importarClavePublica(deHex(g.publicKeyDer));
    for (const t of g.tests) {
      n++;
      const ok = await verificar(clave, deHex(t.msg), deHex(t.sig));
      if (t.result === 'valid') validos++;
      if (ok !== (t.result === 'valid')) fallos.push(t.tcId);
      assert.notEqual(t.result, 'acceptable', 'no hay casos aceptables en este archivo');
    }
  }
  assert.equal(n, w.numberOfTests);
  assert.equal(n, 262);
  assert.equal(validos, 173);
  assert.deepEqual(fallos, []);
});

test('el par se genera con la privada no exportable, y la firma es r || s de 64 bytes', async () => {
  const { privada, spki } = await generarParNoExportable();
  assert.equal(privada.extractable, false);
  await assert.rejects(crypto.subtle.exportKey('pkcs8', privada));
  await assert.rejects(crypto.subtle.exportKey('jwk', privada));
  assert.ok(esSpkiP256(spki));
  const m = mensajeEvento('{"event_id":"x"}');
  const f = await firmar(privada, m);
  assert.equal(f.length, 64);
  const clave = await importarClavePublica(spki);
  assert.equal(await verificar(clave, m, f), true);
  const alterada = f.slice();
  alterada[10] = (alterada[10] as number) ^ 1;
  assert.equal(await verificar(clave, m, alterada), false, 'firma alterada');
  assert.equal(await verificar(clave, mensajeEvento('{"event_id":"y"}'), f), false, 'contenido alterado');
  assert.equal(await verificar(clave, m, f.slice(0, 63)), false, 'firma recortada');
  assert.equal(await verificar(clave, m, new Uint8Array(64)), false, 'r y s a cero');
  const otra = await generarParNoExportable();
  assert.equal(await verificar(await importarClavePublica(otra.spki), m, f), false, 'otra clave');
});

test('se rechazan claves que no son SPKI de P-256 sin comprimir', async () => {
  const p384 = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-384' }, true, ['sign', 'verify']);
  const spki384 = new Uint8Array(await crypto.subtle.exportKey('spki', p384.publicKey));
  await assert.rejects(importarClavePublica(spki384));
  const { spki } = await generarParNoExportable();
  const fuera = spki.slice();
  fuera[90] = (fuera[90] as number) ^ 1; // el punto deja de estar en la curva
  await assert.rejects(importarClavePublica(fuera));
  await assert.rejects(importarClavePublica(spki.slice(0, 90)));
});

test('contraste con la librería cryptography de Python en los dos sentidos', async (t) => {
  const py = spawnSync('python3', ['-I', '-c', 'import cryptography'], { encoding: 'utf8' });
  if (py.status !== 0) {
    t.skip('python3 con cryptography no está disponible');
    return;
  }
  // Node firma, Python verifica.
  const { privada, spki } = await generarParNoExportable();
  const m = mensajeEvento('{"event_id":"contraste","n":1}');
  const f = await firmar(privada, m);
  const verif = spawnSync('python3', ['-I', '-c', `
import sys
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, utils
spki, msg, sig = (bytes.fromhex(x) for x in sys.argv[1:4])
k = serialization.load_der_public_key(spki)
der = utils.encode_dss_signature(int.from_bytes(sig[:32], 'big'), int.from_bytes(sig[32:], 'big'))
try:
    k.verify(der, msg, ec.ECDSA(hashes.SHA256()))
    print('ok')
except Exception:
    print('mal')
`, hex(spki), hex(m), hex(f)], { encoding: 'utf8' });
  assert.equal(verif.stdout.trim(), 'ok', verif.stderr);
  // Python firma (DER, convertido a r || s), Node verifica.
  const firmaPy = spawnSync('python3', ['-I', '-c', `
import sys
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, utils
msg = bytes.fromhex(sys.argv[1])
k = ec.generate_private_key(ec.SECP256R1())
r, s = utils.decode_dss_signature(k.sign(msg, ec.ECDSA(hashes.SHA256())))
spki = k.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
print(spki.hex(), (r.to_bytes(32, 'big') + s.to_bytes(32, 'big')).hex())
`, hex(m)], { encoding: 'utf8' });
  const [spkiPy, sigPy] = firmaPy.stdout.trim().split(' ');
  const clavePy = await importarClavePublica(deHex(spkiPy as string));
  assert.equal(await verificar(clavePy, m, deHex(sigPy as string)), true);
  assert.equal(await verificar(clavePy, mensajeEvento('{"event_id":"otro"}'), deHex(sigPy as string)), false);
});

// ---------------------------------------------------------------------------------------------
// Lógica de la función de borde con una base simulada.
// ---------------------------------------------------------------------------------------------

function base(registro: Map<string, ClaveRegistrada>, llamadas: string[]): Dependencias {
  return {
    usuario: async (token) => (token === 'token-bueno' ? { id: 'u1', mfa: false } : null),
    claveDe: async (id) => registro.get(id) ?? null,
    canjearAlta: async (codigo, spki, usuario) => { llamadas.push(`alta:${codigo}:${spki.length}:${usuario}`); return { estado: 'registrado' }; },
    ingerir: async (usuario, id, h) => { llamadas.push(`ingerir:${usuario}:${id}:${hex(h).slice(0, 8)}`); return { estado: 'creado' }; },
    estado: async (id, _h, nonce) => { llamadas.push(`estado:${id}:${nonce}`); return { estado: 'revocado', orden: 'borrar_datos_app' }; },
    confirmarBorrado: async (id, _h, nonce) => { llamadas.push(`borrado:${id}:${nonce}`); return { estado: 'confirmado' }; },
    ahora: () => new Date('2026-12-01T10:00:00Z'),
  };
}

test('alta: solo con prueba de posesión de la clave privada', async () => {
  const llamadas: string[] = [];
  const dep = base(new Map(), llamadas);
  const { privada, spki } = await generarParNoExportable();
  const codigo = 'K7P2-XQ9M-4TRA-BC3D';
  const prueba = await firmar(privada, mensajeAlta(codigo, spki));
  const ok = await altaDispositivo(dep, 'token-bueno', { codigo, spki: bytesABase64(spki), prueba: bytesABase64(prueba) });
  assert.equal(ok.status, 200);
  assert.deepEqual(llamadas, ['alta:K7P2-XQ9M-4TRA-BC3D:91:u1']);
  // Otra clave privada no puede presentar esta pública.
  const ajena = await generarParNoExportable();
  const mala = await firmar(ajena.privada, mensajeAlta(codigo, spki));
  const r = await altaDispositivo(dep, 'token-bueno', { codigo, spki: bytesABase64(spki), prueba: bytesABase64(mala) });
  assert.deepEqual(r, { status: 400, cuerpo: { estado: 'rechazado', motivo: 'prueba_de_posesion_no_valida' } });
  // La prueba de un código no sirve para otro.
  const r2 = await altaDispositivo(dep, 'token-bueno', { codigo: 'AAAA-BBBB-CCCC-DDDD', spki: bytesABase64(spki), prueba: bytesABase64(prueba) });
  assert.equal(r2.status, 400);
  assert.equal(llamadas.length, 1, 'la base no recibe ningún canje con prueba inválida');
});

test('evento: dispositivo no registrado, firma alterada y firma válida (L1-S-23)', async () => {
  const llamadas: string[] = [];
  const { privada, spki } = await generarParNoExportable();
  const id = '0f0e0d0c-0b0a-4908-8706-050403020100';
  const reg = new Map([[id, { tenant_id: 't', clave_publica: spki, estado: 'activo' }]]);
  const dep = base(reg, llamadas);
  const contenido = '{"event_id":"e1","device_id":"' + id + '"}';
  const f = bytesABase64(await firmar(privada, mensajeEvento(contenido)));
  assert.equal((await registrarEvento(dep, null, { dispositivo_id: id, contenido, firma: f })).status, 401, 'sin sesión');
  const noReg = await registrarEvento(dep, 'token-bueno', { dispositivo_id: '11111111-1111-4111-8111-111111111111', contenido, firma: f });
  assert.deepEqual(noReg, { status: 403, cuerpo: { estado: 'rechazado', motivo: 'dispositivo_no_registrado' } });
  const otro = await registrarEvento(dep, 'token-bueno', { dispositivo_id: id, contenido: contenido.replace('e1', 'e2'), firma: f });
  assert.deepEqual(otro, { status: 400, cuerpo: { estado: 'rechazado', motivo: 'firma_no_valida' } });
  assert.equal(llamadas.length, 0, 'nada llega a la base sin firma válida');
  const ok = await registrarEvento(dep, 'token-bueno', { dispositivo_id: id, contenido, firma: f });
  assert.equal(ok.status, 200);
  assert.deepEqual(llamadas, [`ingerir:u1:${id}:${hex(await huella(spki)).slice(0, 8)}`], 'la base recibe la huella de la clave con la que se verificó');
});

test('estado y borrado: firma con instante y valor aleatorio, con margen de cinco minutos (L1-S-24)', async () => {
  const llamadas: string[] = [];
  const { privada, spki } = await generarParNoExportable();
  const id = '0f0e0d0c-0b0a-4908-8706-050403020101';
  const dep = base(new Map([[id, { tenant_id: 't', clave_publica: spki, estado: 'revocado' }]]), llamadas);
  const nonce = 'q1w2e3r4t5y6u7i8o9p0';
  const instante = '2026-12-01T09:58:00Z';
  const firma = bytesABase64(await firmar(privada, mensajeEstado(id, instante, nonce)));
  const r = await consultarEstado(dep, { dispositivo_id: id, instante, nonce, firma });
  assert.deepEqual(r, { status: 200, cuerpo: { estado: 'revocado', orden: 'borrar_datos_app' } }, 'un dispositivo revocado recibe la orden');
  const vieja = await consultarEstado(dep, { dispositivo_id: id, instante: '2026-12-01T09:50:00Z', nonce, firma });
  assert.equal((vieja.cuerpo as { motivo: string }).motivo, 'instante_fuera_de_margen');
  const otroNonce = await consultarEstado(dep, { dispositivo_id: id, instante, nonce: nonce + 'x', firma });
  assert.equal((otroNonce.cuerpo as { motivo: string }).motivo, 'firma_no_valida');
  const conEstado = await consultarEstado(dep, { dispositivo_id: id, instante, nonce, firma }, true);
  assert.deepEqual(conEstado.cuerpo, { estado: 'rechazado', motivo: 'firma_no_valida' },
    'M1: la firma de una consulta de estado no sirve para confirmar el borrado');
  const nonceB = 'b1w2e3r4t5y6u7i8o9p0';
  const firmaB = bytesABase64(await firmar(privada, mensajeEstado(id, instante, nonceB, 'borrado')));
  const conf = await consultarEstado(dep, { dispositivo_id: id, instante, nonce: nonceB, firma: firmaB }, true);
  assert.deepEqual(conf.cuerpo, { estado: 'confirmado' });
  assert.deepEqual(llamadas, [`estado:${id}:${nonce}`, `borrado:${id}:${nonceB}`], 'la base recibe el valor aleatorio para impedir repetirlo');
  assert.throws(() => base64aBytes('no es base64!'));
});

test('evento: un exceso de ritmo sale como 429 con Retry-After, no como rechazo (D-071, A2)', async () => {
  const { privada, spki } = await generarParNoExportable();
  const id = '0f0e0d0c-0b0a-4908-8706-050403020102';
  const dep = base(new Map([[id, { tenant_id: 't', clave_publica: spki, estado: 'activo' }]]), []);
  dep.ingerir = async () => ({ estado: 'reintentar', motivo: 'ritmo_excedido', espera_s: 17 });
  const contenido = '{"event_id":"e9","device_id":"' + id + '"}';
  const f = bytesABase64(await firmar(privada, mensajeEvento(contenido)));
  const r = await registrarEvento(dep, 'token-bueno', { dispositivo_id: id, contenido, firma: f });
  assert.equal(r.status, 429);
  assert.equal(r.cabeceras?.['retry-after'], '17');
  assert.deepEqual(r.cuerpo, { estado: 'reintentar', motivo: 'ritmo_excedido', espera_s: 17 });
  dep.ingerir = async () => ({ estado: 'retenido', motivo: 'contador_menor', id: 'x' });
  const ret = await registrarEvento(dep, 'token-bueno', { dispositivo_id: id, contenido, firma: f });
  assert.equal(ret.status, 200, 'A1: retenido es una respuesta de la aplicación, no un error');
});

test('errores de la base: 22023 y 42501 salen como 4xx definitivos; lo demás, 500 sin detalle (D-071, A3)', () => {
  assert.deepEqual(respuestaDeErrorBase({ code: '22023', message: 'interno' }), { status: 422, cuerpo: { estado: 'rechazado', motivo: 'contenido_no_valido' } });
  assert.deepEqual(respuestaDeErrorBase({ code: '42501', message: 'interno' }), { status: 403, cuerpo: { estado: 'rechazado', motivo: 'sin_permiso' } });
  assert.deepEqual(respuestaDeErrorBase(new Error('conexión perdida')), { status: 500, cuerpo: { estado: 'error' } });
  assert.deepEqual(respuestaDeErrorBase({ code: '28000' }), { status: 500, cuerpo: { estado: 'error' } }, 'sin clave de envoltura es un fallo del servidor, pasajero');
});
