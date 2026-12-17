import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codigoValido, formatear, manejar, problemaDeClave, type DependenciasAlta, type RespuestaRpc } from './alta.ts';

const CODIGO = 'K7QM-4TXP-9HRA';

function simulado(opts: { consulta?: unknown; canje?: unknown; reserva?: unknown; bloqueado?: boolean; crear?: 'ok' | 'uso' | 'otro'; errorCambio?: boolean; sinRpc?: boolean; sinCierre?: boolean } = {}) {
  const llamadas: { nombre: string; args: Record<string, unknown> }[] = [];
  const borrados: string[] = [];
  const dep: DependenciasAlta = {
    origen: '1.2.3.4',
    async rpc(nombre, args): Promise<RespuestaRpc> {
      llamadas.push({ nombre, args });
      if (opts.sinRpc) return { data: null, error: { message: 'caído' } };
      switch (nombre) {
        case 'altas_intento': return { data: args.p_ok === null ? (opts.bloqueado ?? false) : false, error: null };
        case 'invitacion_consultar': case 'recuperacion_consultar': return { data: opts.consulta ?? { valida: true, empresa: 'Empresa X', sede: 'Sede Y', nombre_pila: 'Ana', caduca_en: 'ya' }, error: null };
        case 'invitacion_canjear': return { data: opts.canje ?? { ok: true, empresa: 'Empresa X' }, error: null };
        case 'recuperacion_reservar': return { data: opts.reserva ?? { ok: true, user_id: 'u-1' }, error: null };
        case 'cerrar_sesiones_cuenta': return opts.sinCierre ? { data: null, error: { message: 'x' } } : { data: 3, error: null };
        default: return { data: true, error: null };
      }
    },
    async crearUsuario() { return opts.crear === 'uso' ? { error: 'correo_en_uso' } : opts.crear === 'otro' ? { error: 'otro' } : { id: 'u-nuevo' }; },
    async borrarUsuario(id) { borrados.push(id); },
    async cambiarClave() { return opts.errorCambio ? { error: 'x' } : {}; },
  };
  return { dep, llamadas, borrados };
}

const CLAVE = 'Una-clave-larga-1';

test('códigos y contraseñas siguen las mismas reglas que la consola', () => {
  assert.equal(codigoValido('k7qm 4txp 9hra'), true);
  assert.equal(codigoValido('K7QM-4TXP-9HR0'), false);
  assert.equal(formatear('k7qm4txp9hra'), CODIGO);
  assert.equal(problemaDeClave('corta', 'a@b.es'), 'clave_corta');
  assert.equal(problemaDeClave('a@b.es', 'a@b.es'), 'clave_corta');
  assert.equal(problemaDeClave('aaaaaaaaaaaa', 'a@b.es'), 'clave_comun');
  assert.equal(problemaDeClave(CLAVE, 'a@b.es'), null);
});

test('consultar una invitación válida solo devuelve empresa, sede y nombre de pila', async () => {
  const { dep } = simulado();
  const r = await manejar({ accion: 'consultar_invitacion', codigo: 'k7qm-4txp-9hra' }, dep);
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.cuerpo).sort(), ['caduca_en', 'empresa', 'nombre_pila', 'ok', 'sede']);
});

test('un código mal formado ni siquiera llega a la base y cuenta como fallo', async () => {
  const { dep, llamadas } = simulado();
  const r = await manejar({ accion: 'consultar_invitacion', codigo: 'ABC' }, dep);
  assert.equal(r.status, 400);
  assert.ok(!llamadas.some((l) => l.nombre === 'invitacion_consultar'));
  assert.ok(llamadas.some((l) => l.nombre === 'altas_intento' && l.args.p_ok === false));
});

test('un origen bloqueado recibe 429 antes de tocar nada', async () => {
  const { dep, llamadas } = simulado({ bloqueado: true });
  const r = await manejar({ accion: 'canjear', codigo: CODIGO, correo: 'a@b.es', clave: CLAVE }, dep);
  assert.equal(r.status, 429);
  assert.equal(llamadas.length, 1);
});

test('canjear crea la cuenta y la liga; los fallos no dejan cuentas sueltas', async () => {
  const bien = simulado();
  const r = await manejar({ accion: 'canjear', codigo: CODIGO, correo: 'Ana@Prueba.INVALID', clave: CLAVE }, bien.dep);
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.empresa, 'Empresa X');
  assert.deepEqual(bien.llamadas.find((l) => l.nombre === 'invitacion_canjear')?.args, { p_codigo: CODIGO, p_user: 'u-nuevo' });
  assert.deepEqual(bien.borrados, []);

  const perdida = simulado({ canje: { ok: false, motivo: 'usada' } });
  const r2 = await manejar({ accion: 'canjear', codigo: CODIGO, correo: 'a@b.es', clave: CLAVE }, perdida.dep);
  assert.equal(r2.status, 409);
  assert.equal(r2.cuerpo.motivo, 'usada');
  assert.deepEqual(perdida.borrados, ['u-nuevo'], 'la cuenta creada se borra si el canje falla');

  const uso = simulado({ crear: 'uso' });
  const r3 = await manejar({ accion: 'canjear', codigo: CODIGO, correo: 'a@b.es', clave: CLAVE }, uso.dep);
  assert.equal(r3.cuerpo.motivo, 'correo_en_uso');
  assert.ok(!uso.llamadas.some((l) => l.nombre === 'invitacion_canjear'));

  const caducada = simulado({ consulta: { valida: false, motivo: 'caducada' } });
  const r4 = await manejar({ accion: 'canjear', codigo: CODIGO, correo: 'a@b.es', clave: CLAVE }, caducada.dep);
  assert.equal(r4.cuerpo.motivo, 'caducada');
  assert.equal(r4.status, 404);
});

test('canjear valida el correo y la contraseña antes de crear nada', async () => {
  const { dep, llamadas } = simulado();
  assert.equal((await manejar({ accion: 'canjear', codigo: CODIGO, correo: 'sin-arroba', clave: CLAVE }, dep)).cuerpo.motivo, 'correo_no_valido');
  assert.equal((await manejar({ accion: 'canjear', codigo: CODIGO, correo: 'a@b.es', clave: 'corta' }, dep)).cuerpo.motivo, 'clave_corta');
  assert.ok(!llamadas.some((l) => l.nombre === 'invitacion_consultar'));
});

test('recuperar reserva el código, cambia la contraseña y lo libera si el cambio falla', async () => {
  const bien = simulado();
  const r = await manejar({ accion: 'recuperar', codigo: CODIGO, clave: CLAVE }, bien.dep);
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.sesiones_cerradas, 3, 'dice cuántas sesiones cerró');
  const cierre = bien.llamadas.find((l) => l.nombre === 'cerrar_sesiones_cuenta');
  assert.deepEqual(cierre?.args, { p_user: 'u-1' });
  assert.ok(bien.llamadas.findIndex((l) => l.nombre === 'cerrar_sesiones_cuenta') > bien.llamadas.findIndex((l) => l.nombre === 'recuperacion_reservar'));
  const sinCierre = simulado({ sinCierre: true });
  const r3 = await manejar({ accion: 'recuperar', codigo: CODIGO, clave: CLAVE }, sinCierre.dep);
  assert.equal(r3.status, 200, 'si no se pueden cerrar las sesiones, la contraseña ya cambió y la recuperación vale');
  assert.equal(r3.cuerpo.sesiones_cerradas, 0);
  const mal = simulado({ errorCambio: true });
  const r2 = await manejar({ accion: 'recuperar', codigo: CODIGO, clave: CLAVE }, mal.dep);
  assert.equal(r2.status, 503);
  assert.ok(mal.llamadas.some((l) => l.nombre === 'recuperacion_liberar'));
  assert.ok(!mal.llamadas.some((l) => l.nombre === 'cerrar_sesiones_cuenta'), 'si la contraseña no cambió no se cierra nada');
  const usada = simulado({ reserva: { ok: false, motivo: 'usada' } });
  assert.equal((await manejar({ accion: 'recuperar', codigo: CODIGO, clave: CLAVE }, usada.dep)).cuerpo.motivo, 'usada');
});

test('si la base no responde, 503 sin crear cuentas; una acción desconocida, 400', async () => {
  const caido = simulado({ sinRpc: true });
  assert.equal((await manejar({ accion: 'canjear', codigo: CODIGO, correo: 'a@b.es', clave: CLAVE }, caido.dep)).status, 503);
  assert.equal((await manejar({ accion: 'borrar_todo' }, simulado().dep)).status, 400);
  assert.equal((await manejar(null, simulado().dep)).status, 400);
});
