import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CABECERAS_PROVISION, MAX_BYTES_PROVISION, atenderProvision as atenderProvisionSinCabecera, estadoDeRespuesta, tlsAceptable, validarAnular, validarClaves, validarComprobar, validarMensaje, validarSolicitud,
  type DependenciasProvision,
} from './provision_remota.ts';

/** La función de borde recibe siempre x-forwarded-proto de la pasarela de Supabase: las pruebas la ponen salvo que prueben su ausencia. */
const atenderProvision = (dep: DependenciasProvision, ruta: string, token: string | null, cuerpo: Record<string, unknown>, proto: string | null = 'https') =>
  atenderProvisionSinCabecera(dep, ruta, token, cuerpo, proto);

const U = '11111111-1111-4111-8111-111111111111';
const C = '22222222-2222-4222-8222-222222222222';
const SEDE = '33333333-3333-4333-8333-333333333333';
const SDM = `${'a'.repeat(32)}:${'b'.repeat(16)}`;
const CLAVES = Array.from({ length: 5 }, (_, i) => `${i}`.repeat(32));

test('la solicitud acepta lo mínimo, normaliza el UID y rellena los valores por defecto', () => {
  const v = validarSolicitud({ uid: '04:E1:00:00:00:00:01', tipo: 'placa', sede_id: SEDE });
  assert.ok(v.ok);
  if (v.ok) {
    assert.equal(v.peticion.uid, '04e10000000001');
    assert.equal(v.peticion.estado_final, 'activa');
    assert.equal(v.peticion.reprovisionar, false);
    assert.equal(v.peticion.zona_id, null);
  }
  const todo = validarSolicitud({ uid: '04e10000000001', tipo: 'tarjeta', worker_ref: U, estado_final: 'reserva', reprovisionar: true, sustituye: C, nombre: ' Tarjeta ' });
  assert.ok(todo.ok && todo.peticion.estado_final === 'reserva' && todo.peticion.reprovisionar === true && todo.peticion.nombre === 'Tarjeta');
});

test('la solicitud rechaza lo que no es válido antes de abrir la base', () => {
  const m = (c: Record<string, unknown>) => { const v = validarSolicitud({ uid: '04e10000000001', tipo: 'placa', sede_id: SEDE, ...c }); return v.ok ? null : v.motivo; };
  assert.equal(m({ uid: '04e1' }), 'uid_no_valido');
  assert.equal(m({ uid: 5 }), 'uid_no_valido');
  assert.equal(m({ tipo: 'otra' }), 'tipo_no_valido');
  assert.equal(m({ sede_id: 'no' }), 'sede_no_valida');
  assert.equal(m({ estado_final: 'retirada' }), 'estado_final_no_valido');
  assert.equal(m({ estado_final: 5 }), 'estado_final_no_valido');
  assert.equal(m({ reprovisionar: 'si' }), 'reprovisionar_no_valido');
  assert.equal(m({ reprovisionar: 1 }), 'reprovisionar_no_valido');
  assert.equal(m({ nombre: 'x'.repeat(81) }), 'nombre_demasiado_largo');
  assert.equal(m({ estado_final: null, reprovisionar: null }), null, 'nulos equivalen a no indicarlos');
});

test('claves, verificar, cerrar, anular y comprobar validan sus campos', () => {
  const okC = validarClaves({ concesion: C, uid: '04E10000000001', etapa: 'nuevas' });
  assert.ok(okC.ok && okC.peticion.uid === '04e10000000001');
  const c = (x: Record<string, unknown>) => { const v = validarClaves({ concesion: C, uid: '04e10000000001', etapa: 'nuevas', ...x }); return v.ok ? null : v.motivo; };
  assert.equal(c({ concesion: 'x' }), 'concesion_no_valida');
  assert.equal(c({ uid: '04' }), 'uid_no_valido');
  assert.equal(c({ etapa: 'otras' }), 'etapa_no_valida');
  assert.equal(c({ etapa: undefined }), 'etapa_no_valida');
  const m = (x: Record<string, unknown>) => { const v = validarMensaje({ concesion: C, uid: '04e10000000001', sdm: SDM, ...x }); return v.ok ? null : v.motivo; };
  assert.equal(m({}), null);
  assert.equal(m({ sdm: 'hola' }), 'mensaje_no_valido');
  assert.equal(m({ sdm: SDM.toUpperCase() }), 'mensaje_no_valido', 'solo hexadecimal en minúscula, como lo espera la base');
  assert.equal(m({ concesion: undefined }), 'concesion_no_valida');
  assert.equal(m({ uid: 'zz' }), 'uid_no_valido');
  const a = (x: Record<string, unknown>) => { const v = validarAnular({ concesion: C, ...x }); return v.ok ? (v.peticion.motivo) : v.motivo; };
  assert.equal(a({}), 'abandono');
  assert.equal(a({ motivo: 'error_herramienta' }), 'error_herramienta');
  assert.equal(a({ motivo: 'porque sí' }), 'motivo_no_valido');
  assert.equal(a({ concesion: 'x' }), 'concesion_no_valida');
  assert.ok(validarComprobar({ sdm: SDM }).ok);
  assert.ok(!validarComprobar({ sdm: 'x' }).ok);
});

test('TLS: sin cabecera se rechaza (B-9), con https se acepta y con http no', () => {
  assert.equal(tlsAceptable(null), false);
  assert.equal(tlsAceptable(''), false);
  assert.equal(tlsAceptable('  '), false);
  assert.equal(tlsAceptable('https'), true);
  assert.equal(tlsAceptable('HTTPS'), true);
  assert.equal(tlsAceptable('https,http'), true, 'el primer salto es el del cliente');
  assert.equal(tlsAceptable('http'), false);
  assert.equal(tlsAceptable('http,https'), false);
  assert.equal(tlsAceptable('ws'), false);
});

function dobles() {
  const llamadas: Array<[string, unknown]> = [];
  const dep: DependenciasProvision = {
    usuario: async (t) => (t === 'bueno' ? { id: U, claims: { aal: 'aal2' } } : null),
    solicitar: async (u, p) => (llamadas.push(['solicitar', p]), { estado: 'concedida', por: u.id, uid: p.uid }),
    claves: async (_u, p) => (llamadas.push(['claves', p]), { estado: 'entregadas', etapa: p.etapa, claves: CLAVES }),
    verificar: async (_u, p) => (llamadas.push(['verificar', p]), { estado: 'ok', valido: true }),
    cerrar: async (_u, p) => (llamadas.push(['cerrar', p]), { estado: 'activa' }),
    anular: async (_u, p) => (llamadas.push(['anular', p]), { estado: 'anulada' }),
    comprobar: async (_u, p) => (llamadas.push(['comprobar', p]), { estado: 'ok', resultado: 'valido' }),
  };
  return { dep, llamadas };
}

test('sin sesión no se llama a la base; sin TLS ni siquiera se mira la sesión; una ruta desconocida es 404', async () => {
  const { dep, llamadas } = dobles();
  const a = await atenderProvision(dep, '/provision/claves', null, { concesion: C, uid: '04e10000000001', etapa: 'nuevas' });
  assert.equal(a.status, 401);
  assert.deepEqual(a.cuerpo, { estado: 'rechazado', motivo: 'sin_sesion' });
  const b = await atenderProvision(dep, '/provision/claves', 'bueno', { concesion: C, uid: '04e10000000001', etapa: 'nuevas' }, 'http');
  assert.equal(b.status, 400);
  assert.deepEqual(b.cuerpo, { estado: 'rechazado', motivo: 'tls_requerido' });
  const c = await atenderProvision(dep, '/provision/otra', 'bueno', {});
  assert.equal(c.status, 404);
  assert.equal(llamadas.length, 0);
  for (const r of [a, b, c]) for (const [k, v] of Object.entries(CABECERAS_PROVISION)) assert.equal(r.cabeceras[k], v, `${k} también en los rechazos`);
});

test('cada ruta llama a su puerta con lo validado y devuelve la respuesta de la base sin tocarla', async () => {
  const { dep, llamadas } = dobles();
  const u = await atenderProvision(dep, '/provision/solicitar', 'bueno', { uid: '04e10000000001', tipo: 'placa', sede_id: SEDE }, 'https');
  assert.equal(u.status, 200);
  assert.deepEqual(u.cuerpo, { estado: 'concedida', por: U, uid: '04e10000000001' });
  const k = await atenderProvision(dep, '/provision/claves', 'bueno', { concesion: C, uid: '04e10000000001', etapa: 'nuevas' });
  assert.deepEqual(k.cuerpo, { estado: 'entregadas', etapa: 'nuevas', claves: CLAVES }, 'las claves salen tal como las dio la base');
  assert.equal((await atenderProvision(dep, '/provision/verificar', 'bueno', { concesion: C, uid: '04e10000000001', sdm: SDM })).status, 200);
  assert.deepEqual((await atenderProvision(dep, '/provision/cerrar', 'bueno', { concesion: C, uid: '04e10000000001', sdm: SDM })).cuerpo, { estado: 'activa' });
  assert.deepEqual((await atenderProvision(dep, '/provision/anular', 'bueno', { concesion: C })).cuerpo, { estado: 'anulada' });
  assert.deepEqual((await atenderProvision(dep, '/provision/comprobar', 'bueno', { sdm: SDM })).cuerpo, { estado: 'ok', resultado: 'valido' });
  assert.deepEqual(llamadas.map((l) => l[0]), ['solicitar', 'claves', 'verificar', 'cerrar', 'anular', 'comprobar']);
  assert.deepEqual(llamadas[3]?.[1], { concesion: C, uid: '04e10000000001', sdm: SDM });
  assert.deepEqual(llamadas[4]?.[1], { concesion: C, motivo: 'abandono' });
});

test('una petición mal formada se rechaza sin llamar a la base, con 200 y su motivo, como el resto de la función', async () => {
  const { dep, llamadas } = dobles();
  assert.deepEqual((await atenderProvision(dep, '/provision/claves', 'bueno', { concesion: 'x' })).cuerpo, { estado: 'rechazado', motivo: 'concesion_no_valida' });
  assert.deepEqual((await atenderProvision(dep, '/provision/cerrar', 'bueno', { concesion: C, uid: '04e10000000001', sdm: 'hola' })).cuerpo, { estado: 'rechazado', motivo: 'mensaje_no_valido' });
  assert.deepEqual((await atenderProvision(dep, '/provision/solicitar', 'bueno', { uid: '04e1', tipo: 'placa' })).cuerpo, { estado: 'rechazado', motivo: 'uid_no_valido' });
  assert.equal(llamadas.length, 0);
});

test('un límite de ritmo sale como 429 con el tiempo de espera; los demás rechazos, como 200', () => {
  assert.deepEqual(estadoDeRespuesta({ estado: 'rechazado', motivo: 'exceso_de_ritmo', espera_s: 300 }), { status: 429, cabeceras: { 'retry-after': '300' } });
  for (const motivo of ['exceso_de_ritmo_etiqueta', 'demasiadas_concesiones_abiertas', 'demasiados_intentos_sin_cerrar']) assert.equal(estadoDeRespuesta({ estado: 'rechazado', motivo }).status, 429, motivo);
  assert.equal(estadoDeRespuesta({ estado: 'rechazado', motivo: 'exceso_de_ritmo' }).cabeceras['retry-after'], '300', 'sin tiempo, uno por defecto');
  assert.equal(estadoDeRespuesta({ estado: 'rechazado', motivo: 'exceso_de_ritmo', espera_s: -5 }).cabeceras['retry-after'], '300');
  assert.equal(estadoDeRespuesta({ estado: 'rechazado', motivo: 'sin_permiso' }).status, 200);
  assert.equal(estadoDeRespuesta({ estado: 'concedida' }).status, 200);
  assert.equal(estadoDeRespuesta(null).status, 200);
});

test('toda respuesta, también la de claves, prohíbe guardarla en caché', async () => {
  const { dep } = dobles();
  const r = await atenderProvision(dep, '/provision/claves', 'bueno', { concesion: C, uid: '04e10000000001', etapa: 'nuevas' });
  assert.match(r.cabeceras['cache-control'] ?? '', /no-store/);
  assert.equal(r.cabeceras.pragma, 'no-cache');
  assert.equal(r.cabeceras['x-content-type-options'], 'nosniff');
  assert.ok(MAX_BYTES_PROVISION <= 4096 && MAX_BYTES_PROVISION >= 1024);
});

test('un error de la base sale sin detalle: ni mensaje, ni consulta, ni claves', async () => {
  const dep: DependenciasProvision = {
    ...dobles().dep,
    claves: async () => { throw Object.assign(new Error(`select ... ${CLAVES[0]} fallo interno`), { code: '08006' }); },
    cerrar: async () => { throw Object.assign(new Error('secreto'), { code: '42501' }); },
    solicitar: async () => { throw Object.assign(new Error('x'), { code: '22023' }); },
  };
  const a = await atenderProvision(dep, '/provision/claves', 'bueno', { concesion: C, uid: '04e10000000001', etapa: 'nuevas' });
  assert.equal(a.status, 503);
  assert.deepEqual(a.cuerpo, { estado: 'reintentar', motivo: 'servicio_no_disponible' });
  assert.ok(!JSON.stringify(a).includes(CLAVES[0] as string));
  const b = await atenderProvision(dep, '/provision/cerrar', 'bueno', { concesion: C, uid: '04e10000000001', sdm: SDM });
  assert.deepEqual([b.status, b.cuerpo], [403, { estado: 'rechazado', motivo: 'sin_permiso' }]);
  const c = await atenderProvision(dep, '/provision/solicitar', 'bueno', { uid: '04e10000000001', tipo: 'placa', sede_id: SEDE });
  assert.deepEqual([c.status, c.cuerpo], [422, { estado: 'rechazado', motivo: 'datos_no_validos' }]);
  for (const r of [a, b, c]) assert.match(r.cabeceras['cache-control'] ?? '', /no-store/);
});

test('atender una ruta de provisión no escribe nada en ningún registro', async () => {
  const { dep } = dobles();
  const original = { log: console.log, error: console.error, warn: console.warn, info: console.info, debug: console.debug };
  const escrito: unknown[][] = [];
  for (const k of Object.keys(original) as Array<keyof typeof original>) console[k] = (...a: unknown[]) => { escrito.push(a); };
  try {
    await atenderProvision(dep, '/provision/claves', 'bueno', { concesion: C, uid: '04e10000000001', etapa: 'nuevas' });
    await atenderProvision({ ...dep, claves: async () => { throw new Error(CLAVES[0]); } }, '/provision/claves', 'bueno', { concesion: C, uid: '04e10000000001', etapa: 'nuevas' });
  } finally {
    Object.assign(console, original);
  }
  assert.deepEqual(escrito, [], 'ni consola ni errores');
});

test('B-9: sin la cabecera x-forwarded-proto la petición se rechaza antes de mirar la sesión', async () => {
  const { dep, llamadas } = dobles();
  const a = await atenderProvision(dep, '/provision/claves', 'bueno', { concesion: C, uid: '04e10000000001', etapa: 'nuevas' }, null);
  assert.equal(a.status, 400);
  assert.deepEqual(a.cuerpo, { estado: 'rechazado', motivo: 'tls_requerido' });
  assert.equal(llamadas.length, 0);
});

test('B-9: si la verificación del token falla, la respuesta es la genérica y no una excepción sin controlar', async () => {
  const { dep } = dobles();
  dep.usuario = async () => { throw new Error('auth caído: secreto interno'); };
  const r = await atenderProvision(dep, '/provision/solicitar', 'bueno', { uid: '04e10000000001', tipo: 'placa', sede_id: SEDE });
  assert.ok(r.status >= 400, 'es un error');
  assert.ok(!JSON.stringify(r.cuerpo).includes('secreto interno'), 'sin detalle del error interno');
  for (const [k, v] of Object.entries(CABECERAS_PROVISION)) assert.equal(r.cabeceras[k], v);
});

test('A-1: los motivos nuevos de la base que no son de ritmo no devuelven 429', () => {
  for (const m of ['reprovision_solo_administrador', 'sustituye_solo_administrador', 'segundo_factor_sin_fecha']) {
    assert.equal(estadoDeRespuesta({ estado: 'rechazado', motivo: m }).status, 200, m);
  }
  assert.deepEqual(estadoDeRespuesta({ estado: 'rechazado', motivo: 'exceso_de_ritmo', espera_s: 2290 }), { status: 429, cabeceras: { 'retry-after': '2290' } },
    'el Retry-After es el que da la base (B-7)');
});
