import assert from 'node:assert/strict';
import { test } from 'node:test';
import { manejar, mensajeVinculo, retoEsperado, type Deps } from './acceso.ts';
import { firmar, generarParNoExportable } from './firma.ts';

const SID = '11111111-2222-3333-4444-555555555555';
const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');
const nonce = 'abcdefghijklmnop1234';

function deps(sobre: Partial<Deps> = {}) {
  const llamadas: { n: string; a: Record<string, unknown> }[] = [];
  const d: Deps = {
    usuario: async (t) => (t === 'tok' ? { id: 'u1', sessionId: SID } : t === 'sin-sesion' ? { id: 'u1', sessionId: null } : null),
    rpc: async (n, a) => {
      llamadas.push({ n, a });
      if (n === 'acceso_vincular') return { estado: 'vinculada' };
      if (n === 'acceso_canjear_codigo') return { estado: 'vinculada' };
      if (n === 'acceso_llave_contexto') return { reto_id: 'r1', challenge: 'reto-guardado', usuario_ref: 'abcdef0123456789', credenciales: [{ id: 'c1', transportes: ['internal'] }] };
      if (n === 'acceso_llave_reto_consumir') return 'reto-guardado';
      if (n === 'acceso_llave_credencial') return { llave_id: 'l1', credential_id: 'c1', clave_publica: 'AQID', contador: 3, transportes: ['internal'] };
      if (n === 'acceso_llave_verificada') return { verificada: true, uv: true };
      if (n === 'acceso_llave_guardar') return 'id-llave';
      throw new Error('rpc inesperada ' + n);
    },
    generarRegistro: async (o) => ({ challenge: 'x', ...o }),
    verificarRegistro: async () => ({ verified: true, registrationInfo: { credential: { id: 'c9', publicKey: new Uint8Array([1, 2, 3]), counter: 0, transports: ['internal'] } } }),
    generarAutenticacion: async (o) => ({ challenge: 'x', ...o }),
    verificarAutenticacion: async () => ({ verified: true, authenticationInfo: { newCounter: 4, userVerified: true } }),
    ahora: () => new Date('2026-12-17T10:00:00Z'), rpID: 'localhost', rpName: 'OpskrOn', origenes: ['http://localhost:3700'], ...sobre,
  };
  return { d, llamadas };
}

async function cuerpoVinculo(instante = '2026-12-17T10:00:00Z', sid = SID) {
  const par = await generarParNoExportable();
  const firma = await firmar(par.privada, mensajeVinculo(sid, instante, nonce, par.spki));
  return { par, cuerpo: { spki: b64(par.spki), firma: b64(firma), instante, nonce, nombre: 'Mi móvil', plataforma: 'Android · Chrome' } };
}

test('vincular: con la firma de posesión válida llama a la base con la cuenta y la sesión del token', async () => {
  const { d, llamadas } = deps();
  const { cuerpo } = await cuerpoVinculo();
  const r = await manejar(d, 'tok', '/vincular', cuerpo);
  assert.equal(r.estado, 200);
  assert.equal(llamadas[0]!.n, 'acceso_vincular');
  assert.equal(llamadas[0]!.a.p_usuario, 'u1');
  assert.equal(llamadas[0]!.a.p_session, SID);
});

test('vincular: sin sesión, sin identificador de sesión, firma de otra sesión, instante viejo o clave ajena se rechazan sin llamar a la base', async () => {
  const { d, llamadas } = deps();
  const { cuerpo } = await cuerpoVinculo();
  assert.equal((await manejar(d, 'malo', '/vincular', cuerpo)).estado, 401);
  assert.equal((await manejar(d, 'sin-sesion', '/vincular', cuerpo)).cuerpo.motivo, 'sin_sesion');
  const otra = await cuerpoVinculo(undefined, '99999999-2222-3333-4444-555555555555');
  assert.equal((await manejar(d, 'tok', '/vincular', otra.cuerpo)).cuerpo.motivo, 'prueba_de_posesion_no_valida');
  const viejo = await cuerpoVinculo('2026-12-17T09:00:00Z');
  assert.equal((await manejar(d, 'tok', '/vincular', viejo.cuerpo)).cuerpo.motivo, 'instante_fuera_de_margen');
  const par2 = await generarParNoExportable();
  assert.equal((await manejar(d, 'tok', '/vincular', { ...cuerpo, spki: b64(par2.spki) })).cuerpo.motivo, 'prueba_de_posesion_no_valida');
  assert.equal((await manejar(d, 'tok', '/vincular', { ...cuerpo, spki: 'AAAA' })).cuerpo.motivo, 'clave_publica_no_valida');
  assert.equal((await manejar(d, 'tok', '/vincular', { ...cuerpo, nonce: 'corto' })).cuerpo.motivo, 'peticion_mal_formada');
  assert.equal(llamadas.length, 0);
});

test('canjear: además de la posesión exige el código', async () => {
  const { d, llamadas } = deps();
  const { cuerpo } = await cuerpoVinculo();
  assert.equal((await manejar(d, 'tok', '/canjear', cuerpo)).cuerpo.motivo, 'peticion_mal_formada');
  assert.equal((await manejar(d, 'tok', '/canjear', { ...cuerpo, codigo: 'ABCD-EFGH-JKMN-PQRS' })).estado, 200);
  assert.equal(llamadas[0]!.n, 'acceso_canjear_codigo');
});

test('llave: el registro exige verificación de usuario y el reto esperado es el guardado en base64url', async () => {
  const { d } = deps();
  assert.equal(retoEsperado('reto-guardado'), Buffer.from('reto-guardado').toString('base64url'));
  const o = await manejar(d, 'tok', '/llave/registro_opciones', {});
  assert.equal(((o.cuerpo.opciones as { authenticatorSelection: { userVerification: string } }).authenticatorSelection).userVerification, 'required');
  const v = await manejar(d, 'tok', '/llave/registro_verificar', { reto_id: 'r1', respuesta: {}, nombre: 'Mi teléfono' });
  assert.equal(v.estado, 200);
});

test('llave: la autenticación anota la verificación en la sesión del token solo si la firma pasa', async () => {
  const { d, llamadas } = deps();
  const ok = await manejar(d, 'tok', '/llave/autenticacion_verificar', { reto_id: 'r1', respuesta: { id: 'c1' } });
  assert.deepEqual(ok.cuerpo, { verificada: true, uv: true });
  const v = llamadas.find((l) => l.n === 'acceso_llave_verificada')!;
  assert.equal(v.a.p_session, SID);
  assert.equal(v.a.p_uv, true);
  const { d: d2, llamadas: l2 } = deps({ verificarAutenticacion: async () => ({ verified: false, authenticationInfo: { newCounter: 0, userVerified: false } }) });
  assert.equal((await manejar(d2, 'tok', '/llave/autenticacion_verificar', { reto_id: 'r1', respuesta: { id: 'c1' } })).estado, 400);
  assert.ok(!l2.some((l) => l.n === 'acceso_llave_verificada'));
  assert.equal((await manejar(d, 'sin-sesion', '/llave/autenticacion_verificar', { reto_id: 'r1', respuesta: { id: 'c1' } })).estado, 401);
});

test('llave: sin llaves dadas de alta no hay reto de autenticación, y una ruta desconocida es 404', async () => {
  const { d } = deps({ rpc: async () => ({ reto_id: 'r', challenge: 'c', usuario_ref: 'abcdef0123', credenciales: [] }) });
  assert.equal((await manejar(d, 'tok', '/llave/autenticacion_opciones', {})).estado, 409);
  assert.equal((await manejar(d, 'tok', '/otra', {})).estado, 404);
});
