import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BYTES_CUERPO, fichar, reclamosUtiles, registrar, respuestaDeError, validarFichar, validarRegistro, type Dependencias } from './fichaje_nfc.ts';

const U = '11111111-1111-4111-8111-111111111111';
const SEDE = '22222222-2222-4222-8222-222222222222';
const SDM = `${'a'.repeat(32)}:${'b'.repeat(16)}`;
const contenido = (extra: Record<string, unknown> = {}) => JSON.stringify({ event_id: U, declared_metodo: 'nfc_sdm', sdm: SDM, ...extra });

test('acepta el cuerpo de la RPC api.fichar con una etiqueta y sus pruebas permitidas', () => {
  const v = validarFichar({ p_contenido: contenido(), p_turno_ref: SEDE, p_evidencia: { posicion: { lat: 40, lon: -3, precision_m: 8 }, foto: { ruta: 'a/b/c.jpg', sha256: 'x', bytes: 3 } } });
  assert.ok(v.ok);
  if (v.ok) { assert.equal(v.peticion.turno_ref, SEDE); assert.ok('posicion' in v.peticion.evidencia); }
  const corto = validarFichar({ contenido: contenido() });
  assert.ok(corto.ok && corto.peticion.turno_ref === null && Object.keys(corto.peticion.evidencia).length === 0);
});

test('rechaza lo que no es un fichaje con etiqueta antes de abrir la base', () => {
  const m = (c: Record<string, unknown>) => { const v = validarFichar(c); return v.ok ? null : v.motivo; };
  assert.equal(m({}), 'contenido_no_valido');
  assert.equal(m({ p_contenido: 5 }), 'contenido_no_valido');
  assert.equal(m({ p_contenido: 'x'.repeat(8193) }), 'contenido_no_valido');
  assert.equal(m({ p_contenido: contenido(), p_turno_ref: 'no' }), 'turno_no_valido');
  assert.equal(m({ p_contenido: contenido(), p_evidencia: [] }), 'evidencia_no_valida');
  assert.equal(m({ p_contenido: contenido(), p_evidencia: { pin: '1234' } }), 'evidencia_no_valida', 'el PIN es de otro método');
  assert.equal(m({ p_contenido: contenido(), p_evidencia: { qr_canje: U } }), 'evidencia_no_valida', 'y el canje de QR también');
  assert.equal(m({ p_contenido: contenido(), p_evidencia: { foto: 'x'.repeat(9000) } }), 'evidencia_no_valida');
  assert.equal(m({ p_contenido: JSON.stringify({ event_id: U, declared_metodo: 'nfc_sdm' }) }), 'mensaje_de_placa_no_valido');
  assert.equal(m({ p_contenido: JSON.stringify({ sdm: 'hola' }) }), 'mensaje_de_placa_no_valido');
  assert.equal(m({ p_contenido: contenido(), p_turno_ref: null }), null);
});

test('sin sesión no se llama a la base y el teléfono reintenta; con sesión se pasa lo validado', async () => {
  let llamadas = 0;
  const dep: Dependencias = {
    usuario: async (t) => (t === 'bueno' ? { id: U, claims: { aal: 'aal1' } } : null),
    ficharNfc: async (u, p) => { llamadas++; return { estado: 'creado', u: u.id, turno: p.turno_ref }; },
    registrarEtiqueta: async () => ({ estado: 'registrada' }),
  };
  const a = await fichar(dep, null, { p_contenido: contenido() });
  assert.equal(a.status, 401);
  assert.deepEqual(a.cuerpo, { estado: 'reintentar', motivo: 'sin_sesion' }, 'la cola trata el 401 como pasajero: la sesión se renueva');
  assert.equal(llamadas, 0);
  const b = await fichar(dep, 'bueno', { p_contenido: 'no es' });
  assert.equal(b.status, 200);
  assert.deepEqual(b.cuerpo, { estado: 'rechazado', motivo: 'mensaje_de_placa_no_valido' });
  assert.equal(llamadas, 0);
  const c = await fichar(dep, 'bueno', { p_contenido: contenido(), p_turno_ref: SEDE });
  assert.deepEqual(c.cuerpo, { estado: 'creado', u: U, turno: SEDE });
  assert.equal(llamadas, 1);
});

test('el registro de etiquetas valida el UID, el tipo y los identificadores', () => {
  const ok = validarRegistro({ uid: '04:C1:00:00:00:00:01', tipo: 'placa', sede_id: SEDE, nombre: '  Entrada  ' });
  assert.ok(ok.ok);
  if (ok.ok) { assert.equal(ok.peticion.uid, '04c10000000001', 'acepta el formato de Web NFC (con dos puntos) y lo normaliza'); assert.equal(ok.peticion.nombre, 'Entrada'); assert.equal(ok.peticion.zona_id, null); }
  const m = (c: Record<string, unknown>) => { const v = validarRegistro({ uid: '04c10000000001', tipo: 'placa', ...c }); return v.ok ? null : v.motivo; };
  assert.equal(m({ uid: '04c1' }), 'uid_no_valido');
  assert.equal(m({ uid: 7 }), 'uid_no_valido');
  assert.equal(m({ tipo: 'otra' }), 'tipo_no_valido');
  assert.equal(m({ sede_id: 'x' }), 'sede_no_valida');
  assert.equal(m({ zona_id: 'x' }), 'zona_no_valida');
  assert.equal(m({ worker_ref: 'x' }), 'trabajador_desconocido');
  assert.equal(m({ sustituye: 'x' }), 'etiqueta_a_sustituir_desconocida');
  assert.equal(m({ nombre: 'x'.repeat(81) }), 'nombre_demasiado_largo');
  assert.equal(m({ nombre: '   ' }), null, 'un nombre en blanco es no tener nombre');
});

test('el registro exige sesión y entrega el resultado de la base', async () => {
  const dep: Dependencias = {
    usuario: async (t) => (t === 'admin' ? { id: U, claims: { aal: 'aal2' } } : null),
    ficharNfc: async () => ({}),
    registrarEtiqueta: async (u, p) => ({ estado: 'registrada', por: u.id, uid: p.uid, tipo: p.tipo }),
  };
  assert.equal((await registrar(dep, null, { uid: '04c10000000001', tipo: 'placa' })).status, 401);
  assert.deepEqual((await registrar(dep, 'admin', { uid: '04c1', tipo: 'placa' })).cuerpo, { estado: 'rechazado', motivo: 'uid_no_valido' });
  assert.deepEqual((await registrar(dep, 'admin', { uid: '04c10000000001', tipo: 'tarjeta', worker_ref: U })).cuerpo, { estado: 'registrada', por: U, uid: '04c10000000001', tipo: 'tarjeta' });
});

test('errores de la base: lo definitivo se rechaza y lo pasajero se reintenta, sin detalle hacia fuera', () => {
  assert.deepEqual(respuestaDeError({ code: '22023', message: 'secreto interno' }), { status: 422, cuerpo: { estado: 'rechazado', motivo: 'datos_no_validos' } });
  assert.deepEqual(respuestaDeError({ code: '42501' }), { status: 403, cuerpo: { estado: 'rechazado', motivo: 'sin_permiso' } });
  // 28000: no hay clave de envoltura en la transacción (configuración): no es culpa del evento, que debe poder reintentarse.
  assert.deepEqual(respuestaDeError({ code: '28000' }), { status: 503, cuerpo: { estado: 'reintentar', motivo: 'servicio_no_disponible' } });
  assert.deepEqual(respuestaDeError(new Error('conexión')), { status: 503, cuerpo: { estado: 'reintentar', motivo: 'servicio_no_disponible' } });
  assert.ok(MAX_BYTES_CUERPO >= 16_384);
});

test('de las claims del token solo pasan las que usa la política de acceso', () => {
  assert.deepEqual(reclamosUtiles({ aal: 'aal2', amr: [{ method: 'totp', timestamp: 1 }], session_id: U, email: 'a@b.c', ops_tenant_id: SEDE, sub: U }), { aal: 'aal2', amr: [{ method: 'totp', timestamp: 1 }], session_id: U });
  assert.deepEqual(reclamosUtiles({}), {});
});
