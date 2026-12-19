import { test } from 'node:test';
import assert from 'node:assert/strict';
import { manejarAltaPublica, identificadorValido, nombreValido, separarVersionAceptada, versionAceptada, type DependenciasAltaPublica, type UsuarioVerificado } from './alta_publica.ts';

interface Llamada { nombre: string; args: Record<string, unknown> }

function dep(opts: { usuario?: UsuarioVerificado | null; respuesta?: unknown; error?: boolean; lanza?: boolean } = {}) {
  const llamadas: Llamada[] = [];
  const d: DependenciasAltaPublica = {
    origen: '203.0.113.7',
    versionTos: 'borrador-test',
    versionEncargo: 'encargo-test',
    usuario: async () => (opts.usuario === undefined ? { id: 'u-1', correo_verificado: true } : opts.usuario),
    rpc: async (nombre, args) => {
      llamadas.push({ nombre, args });
      if (opts.lanza) throw new Error('caído');
      if (opts.error) return { data: null, error: { message: 'x' } };
      return { data: opts.respuesta ?? { ok: true, ya_creada: false, empresa: 'Mi Empresa', plan: 'gratis', estado_gratis: 'activa' }, error: null };
    },
  };
  return { d, llamadas };
}
const cuerpoBueno = { nombre: 'Mi Empresa', tipo_cuenta: 'empresa', identificador_fiscal: 'B12345674', pais: 'es', acepta_tos: true, acepta_encargo: true };

test('sin token no se hace nada', async () => {
  const { d, llamadas } = dep();
  const r = await manejarAltaPublica(null, cuerpoBueno, d);
  assert.equal(r.status, 401);
  assert.equal(llamadas.length, 0);
});

test('un token que Auth no reconoce se rechaza sin llamar a la base', async () => {
  const { d, llamadas } = dep({ usuario: null });
  const r = await manejarAltaPublica('malo', cuerpoBueno, d);
  assert.equal(r.status, 401);
  assert.equal(llamadas.length, 0);
});

test('con el correo sin verificar no se llama a la base', async () => {
  const { d, llamadas } = dep({ usuario: { id: 'u-1', correo_verificado: false } });
  const r = await manejarAltaPublica('t', cuerpoBueno, d);
  assert.equal(r.status, 403);
  assert.equal(r.cuerpo.motivo, 'correo_sin_verificar');
  assert.equal(llamadas.length, 0);
});

test('alta correcta: el usuario sale del token, la versión de las condiciones la pone el servidor y el origen es el de la petición', async () => {
  const { d, llamadas } = dep();
  const r = await manejarAltaPublica('t', { ...cuerpoBueno, user_id: 'otro-usuario', tenant_id: 'otra-empresa', p_user: 'x', version_tos: 'v-del-navegador' }, d);
  assert.equal(r.status, 200);
  assert.deepEqual(r.cuerpo, { ok: true, empresa: 'Mi Empresa', plan: 'gratis', estado_gratis: 'activa', ya_creada: false });
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0]!.nombre, 'alta_publica_crear');
  assert.deepEqual(llamadas[0]!.args, {
    p_user: 'u-1', p_nombre: 'Mi Empresa', p_tipo: 'empresa', p_identificador: 'B12345674', p_pais: 'ES', p_version_tos: 'borrador-test+encargo.encargo-test', p_origen: '203.0.113.7',
  });
  assert.ok(!JSON.stringify(llamadas[0]!.args).includes('otra-empresa'), 'el tenant_id del cuerpo no llega a la base');
});

test('hay que aceptar las condiciones', async () => {
  const { d, llamadas } = dep();
  for (const acepta of [false, 'true', undefined, 1]) {
    const r = await manejarAltaPublica('t', { ...cuerpoBueno, acepta_tos: acepta }, d);
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.motivo, 'tos_sin_aceptar');
  }
  assert.equal(llamadas.length, 0);
});

test('hay que aceptar también el contrato de encargo, aparte de las condiciones', async () => {
  const { d, llamadas } = dep();
  for (const acepta of [false, 'true', undefined, 1, null]) {
    const r = await manejarAltaPublica('t', { ...cuerpoBueno, acepta_encargo: acepta }, d);
    assert.equal(r.status, 400);
    assert.equal(r.cuerpo.motivo, 'encargo_sin_aceptar');
  }
  assert.equal(llamadas.length, 0);
});

test('la versión que se anota junta las dos aceptaciones, la fija el servidor y cabe en la columna', async () => {
  assert.equal(versionAceptada('borrador-1', 'borrador-1'), 'borrador-1+encargo.borrador-1');
  assert.deepEqual(separarVersionAceptada('borrador-1+encargo.0.1'), { tos: 'borrador-1', encargo: '0.1' });
  assert.deepEqual(separarVersionAceptada('borrador-1'), { tos: 'borrador-1', encargo: null }, 'una anotación antigua no trae encargo');
  assert.equal(versionAceptada('a'.repeat(40), 'b'.repeat(40)), null, 'no se recorta: si no cabe, no se anota');
  assert.equal(versionAceptada('', 'x'), null);
  const { d, llamadas } = dep();
  d.versionEncargo = 'e'.repeat(60);
  const r = await manejarAltaPublica('t', cuerpoBueno, d);
  assert.equal(r.status, 503, 'con una versión que no cabe el alta no sigue con una anotación recortada');
  assert.equal(llamadas.length, 0);
});

test('los datos no válidos se rechazan antes de la base', async () => {
  const { d, llamadas } = dep();
  const casos: [Record<string, unknown>, string][] = [
    [{ nombre: 'X' }, 'nombre_no_valido'],
    [{ nombre: 'Con\ttab' }, 'nombre_no_valido'],
    [{ nombre: 'Invertido\u202Eabc' }, 'nombre_no_valido'],
    [{ nombre: 'a'.repeat(201) }, 'nombre_no_valido'],
    [{ nombre: 5 }, 'nombre_no_valido'],
    [{ identificador_fiscal: 'ab' }, 'identificador_no_valido'],
    [{ identificador_fiscal: undefined }, 'identificador_no_valido'],
    [{ tipo_cuenta: 'multinacional' }, 'datos_no_validos'],
    [{ tipo_cuenta: undefined }, 'datos_no_validos'],
    [{ pais: 'ESP' }, 'pais_no_valido'],
    [{ pais: '1A' }, 'pais_no_valido'],
  ];
  for (const [cambio, motivo] of casos) {
    const r = await manejarAltaPublica('t', { ...cuerpoBueno, ...cambio }, d);
    assert.equal(r.status, 400, JSON.stringify(cambio));
    assert.equal(r.cuerpo.motivo, motivo, JSON.stringify(cambio));
  }
  assert.equal(llamadas.length, 0);
});

test('el país por defecto es España y el cuerpo vacío o raro no rompe nada', async () => {
  const { d, llamadas } = dep();
  const r = await manejarAltaPublica('t', { ...cuerpoBueno, pais: undefined }, d);
  assert.equal(r.status, 200);
  assert.equal(llamadas[0]!.args.p_pais, 'ES');
  for (const raro of [null, 'texto', 42, [], undefined]) {
    const x = await manejarAltaPublica('t', raro, d);
    assert.equal(x.status, 400);
  }
});

test('cada motivo de rechazo de la base tiene su estado HTTP', async () => {
  const esperados: Record<string, number> = {
    correo_sin_verificar: 403, cuenta_con_rol: 409, identificador_repetido: 409, demasiados_intentos: 429, demasiadas_altas: 429,
    servicio_saturado: 503, alta_cerrada: 503, nombre_no_valido: 400, cuenta_inexistente: 401, inventado: 400,
  };
  for (const [motivo, estado] of Object.entries(esperados)) {
    const { d } = dep({ respuesta: { ok: false, motivo } });
    const r = await manejarAltaPublica('t', cuerpoBueno, d);
    assert.equal(r.status, estado, motivo);
    assert.equal(r.cuerpo.ok, false);
    assert.equal(r.cuerpo.motivo, motivo);
  }
});

test('repetir el alta devuelve la empresa ya creada', async () => {
  const { d } = dep({ respuesta: { ok: true, ya_creada: true, empresa: 'Mi Empresa', plan: 'gratis', estado_gratis: 'activa' } });
  const r = await manejarAltaPublica('t', cuerpoBueno, d);
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.ya_creada, true);
});

test('un fallo del servicio de datos da 503 y no filtra el motivo interno', async () => {
  for (const o of [{ error: true }, { lanza: true }, { respuesta: 'texto' }]) {
    const { d } = dep(o as never);
    const r = await manejarAltaPublica('t', cuerpoBueno, d);
    assert.equal(r.status, 503);
    assert.equal(r.cuerpo.motivo, 'sin_servicio');
  }
});

test('nombre e identificador: casos límite', () => {
  assert.equal(nombreValido('  Ab  '), true);
  assert.equal(nombreValido(' A '), false);
  assert.equal(nombreValido('Ñandú Ltda.'), true);
  assert.equal(identificadorValido('B-12.345.674'), true);
  assert.equal(identificadorValido('ES B12345674'), true);
  assert.equal(identificadorValido('1234'), false);
  assert.equal(identificadorValido('x'.repeat(41)), false);
});
