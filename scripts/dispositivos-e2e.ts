// Prueba de extremo a extremo de la subetapa 1.3 sin hardware y sin red: dispositivo con clave
// WebCrypto no exportable, lógica real de la función de borde (supabase/functions/_shared/firma.ts),
// herramienta de provisión con una placa simulada (provision.ts) y la base real con las migraciones,
// llamada como el rol kanten_borde. Lo lanza scripts/db-test-dispositivos-e2e.sh, que levanta un
// PostgreSQL temporal. Todo es sintético: un cliente, una sede y dos cuentas inventadas.
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {
  altaDispositivo, bytesABase64, consultarEstado, firmar, generarParNoExportable, importarClavePublica, mensajeAlta,
  mensajeEstado, mensajeEvento, registrarEvento, respuestaDeErrorBase, verificar, type Dependencias, type Respuesta,
} from '../supabase/functions/_shared/firma.ts';
import { crearAlmacenMemoria } from '../src/plataforma/almacen-memoria.ts';
import { crearClaveMemoria } from '../src/plataforma/clave-webcrypto.ts';
import { ColaEventos } from '../src/cola/cola-eventos.ts';
import { crearTransporteFetch } from '../src/cola/transporte.ts';
import { PlacaSimulada, provisionar, type ServidorProvision } from '../supabase/functions/_shared/provision.ts';
import { deHex, hex } from '../supabase/functions/_shared/sdm.ts';

const KEK = '00'.repeat(32); // ficticia
const T = '7a7a7a7a-0000-4000-8000-000000000001';
const SEDE = '7a7a7a7a-0000-4000-8000-000000000002';
const ZONA = '7a7a7a7a-0000-4000-8000-000000000003';
const ADMIN = '7a7a7a7a-0000-4000-8000-0000000000a1';
const OPER = '7a7a7a7a-0000-4000-8000-0000000000b1';
const TRAB = '7a7a7a7a-0000-4000-8000-0000000000c1';

// Un error de la base lleva su SQLSTATE en `code`, como los de postgres.js en la función de borde.
function psql(script: string, vars: Record<string, string> = {}): string[] {
  const args = ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-h', process.env.PGHOST ?? '', '-p', process.env.PGPORT ?? '', '-U', 'postgres', '-d', 'kanten_test'];
  for (const [k, v] of Object.entries(vars)) args.push('-v', `${k}=${v}`);
  const r = spawnSync(process.env.PSQL ?? 'psql', args, { input: script, encoding: 'utf8' });
  if (r.status !== 0) throw Object.assign(new Error(r.stderr), { code: /ERROR:\s+([0-9A-Z]{5}):/.exec(r.stderr)?.[1] });
  return r.stdout.split('\n').filter((l) => l.startsWith('R:')).map((l) => l.slice(2));
}

// Llamada como la haría la función de borde: rol kanten_borde y clave de envoltura en la transacción.
function borde(llamada: string, vars: Record<string, string>): unknown {
  const r = psql(`begin;
set local role kanten_borde;
select set_config('kanten.kek_sdm', :'kek', true) is null;
select 'R:' || (${llamada})::text;
commit;`, { kek: KEK, ...vars });
  return JSON.parse(r[0] ?? 'null');
}

function comoUsuario(user: string, rol: string, llamada: string, vars: Record<string, string> = {}): unknown {
  const claims = JSON.stringify({ sub: user, role: 'authenticated', aal: 'aal2', exp: Math.floor(Date.now() / 1000) + 600,
    kanten_tenant_id: T, kanten_rol: rol, kanten_sedes: [SEDE] });
  const r = psql(`begin;
select set_config('request.jwt.claims', :'claims', true) is null;
set local role authenticated;
select 'R:' || (${llamada})::text;
commit;`, { claims, ...vars });
  return JSON.parse(r[0] ?? 'null');
}

psql(`
insert into core.tenant (id, nombre) values ('${T}', 'Empresa simulada E2E');
insert into core.sede (id, tenant_id, nombre) values ('${SEDE}', '${T}', 'Sede simulada');
insert into core.zona (id, tenant_id, sede_id, nombre) values ('${ZONA}', '${T}', '${SEDE}', 'Zona simulada');
insert into auth.users (id, email) values ('${ADMIN}', 'admin@e2e.invalid'), ('${OPER}', 'operario@e2e.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes) values ('${ADMIN}', '${T}', 'admin_tenant', '{}'), ('${OPER}', '${T}', 'operario', '{${SEDE}}');
insert into core.trabajador (id, tenant_id, user_id, sede_id) values ('${TRAB}', '${T}', '${OPER}', '${SEDE}');
-- La provisión de placas es un módulo contratado (core.modulo_catalogo, D-081 y D-082).
insert into core.modulo_tenant (tenant_id, modulo, activo) values ('${T}', 'placas_nfc', true);
`);
const workerRef = psql(`select 'R:' || worker_ref from core.trabajador where id = '${TRAB}'`)[0] as string;

// Dependencias de la función de borde contra la base real.
const dep: Dependencias = {
  usuario: async (token) => (token === 'token-operario' ? { id: OPER, mfa: false } : null),
  claveDe: async (id) => {
    const r = borde(`(select row_to_json(x) from dispositivos.borde_clave(:'id'::uuid) x)`, { id }) as { tenant_id: string; clave_publica: string; estado: string } | null;
    return r ? { tenant_id: r.tenant_id, clave_publica: deHex(r.clave_publica.replace(/^\\x/, '')), estado: r.estado } : null;
  },
  canjearAlta: async (codigo, spki, usuario) =>
    borde(`dispositivos.borde_canjear_alta(:'codigo', decode(:'spki', 'hex'), nullif(:'u', '')::uuid)`, { codigo, spki: hex(spki), u: usuario ?? '' }),
  ingerir: async (usuario, id, huella, contenido, firma) =>
    borde(`dispositivos.borde_ingerir(:'u'::uuid, :'id'::uuid, decode(:'h', 'hex'), :'c', decode(:'f', 'hex'))`,
      { u: usuario, id, h: hex(huella), c: contenido, f: hex(firma) }),
  estado: async (id, huella, nonce) => borde(`dispositivos.borde_estado(:'id'::uuid, decode(:'h', 'hex'), :'n')`, { id, h: hex(huella), n: nonce }),
  confirmarBorrado: async (id, huella, nonce) =>
    borde(`dispositivos.borde_confirmar_borrado(:'id'::uuid, decode(:'h', 'hex'), :'n')`, { id, h: hex(huella), n: nonce }),
  ahora: () => new Date(),
};

const servidorProvision: ServidorProvision = {
  pedirClaves: async (uid) => borde(`dispositivos.borde_provision_claves(:'u'::uuid, true, decode(:'uid', 'hex'), :'s'::uuid, :'z'::uuid)`,
    { u: ADMIN, uid: hex(uid), s: SEDE, z: ZONA }) as never,
  confirmar: async (placaId, sdm) => borde(`dispositivos.borde_provision_confirmar(:'u'::uuid, true, :'p'::uuid, :'sdm')`,
    { u: ADMIN, p: placaId, sdm }) as never,
};

let n = 0;
const paso = (s: string) => console.log(`ok ${++n} - ${s}`);

// 1. Alta del móvil personal del operario.
const codigo = (comoUsuario(ADMIN, 'admin_tenant', `dispositivos.emitir_codigo_alta('movil_personal', null, :'op'::uuid)`, { op: OPER }) as { codigo: string }).codigo;
const { privada, spki } = await generarParNoExportable();
assert.equal(privada.extractable, false);
const alta = await altaDispositivo(dep, 'token-operario', { codigo, spki: bytesABase64(spki), prueba: bytesABase64(await firmar(privada, mensajeAlta(codigo, spki))) });
const dev = (alta.cuerpo as { estado: string; dispositivo_id: string });
assert.equal(dev.estado, 'registrado');
paso('alta con código de un solo uso y prueba de posesión de una clave no exportable');
const repetida = await altaDispositivo(dep, 'token-operario', { codigo, spki: bytesABase64(spki), prueba: bytesABase64(await firmar(privada, mensajeAlta(codigo, spki))) });
assert.equal((repetida.cuerpo as { motivo: string }).motivo, 'codigo_no_valido');
paso('el segundo uso del código se rechaza');

// 2. Provisión de una placa con la maestra generada al azar dentro de la base.
const placa = new PlacaSimulada(deHex('04e2e000000001'));
const prov = await provisionar(placa, servidorProvision);
assert.equal(prov.estado, 'activa');
paso(`provisión: cinco claves derivadas del servidor escritas en la placa simulada, época ${prov.epoca}`);

// 3. Fichajes firmados con lectura de placa.
let seq = 0;
async function fichar(lectura: string, extra: Record<string, unknown> = {}) {
  seq++;
  const contenido = JSON.stringify({
    event_id: crypto.randomUUID(), origen: 'aparato', device_id: dev.dispositivo_id, device_seq: seq, device_prev_hash: '0'.repeat(64),
    worker_ref: workerRef, event_type: 'entrada', schema_version: 1, t_wall: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    t_mono: 1000 * seq, boot_id: '7a7a7a7a-0000-4000-8000-0000000000d1', declared_time_quality: 'anclada',
    declared_metodo: 'nfc_sdm', declared_g_level: 3, sdm: lectura, ...extra,
  });
  const firma = await firmar(privada, mensajeEvento(contenido));
  const r = await registrarEvento(dep, 'token-operario', { dispositivo_id: dev.dispositivo_id, contenido, firma: bytesABase64(firma) });
  return { r: r.cuerpo as { estado: string; motivo?: string; seq?: number }, contenido, firma };
}
const primero = await fichar(await placa.leer());
assert.equal(primero.r.estado, 'creado');
paso('fichaje firmado con placa: creado en el libro');

const fila = psql(`select 'R:' || json_build_object('firma', encode(firma, 'hex'), 'verificada', firma_verificada, 'contenido', contenido,
  'hd', encode(hash_dispositivo, 'hex'))::text from ledger.evento where tenant_id = '${T}' and seq = ${primero.r.seq}`)[0] as string;
const guardado = JSON.parse(fila) as { firma: string; verificada: boolean; contenido: string; hd: string };
assert.equal(guardado.verificada, true);
assert.equal(guardado.contenido, primero.contenido);
assert.equal(guardado.firma, hex(primero.firma));
const hd = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(guardado.contenido)));
assert.equal(hex(hd), guardado.hd);
assert.equal(await verificar(await importarClavePublica(spki), mensajeEvento(guardado.contenido), deHex(guardado.firma)), true);
paso('un verificador externo vuelve a comprobar la firma con lo que guarda el libro: contenido exacto, firma y hash de dispositivo');

const lecturas: string[] = [];
for (let i = 0; i < 30; i++) lecturas.push(await placa.leer());
for (const l of lecturas) assert.equal((await fichar(l)).r.estado, 'creado');
paso('30 lecturas nuevas generadas en TypeScript con relleno aleatorio: el verificador SQL acepta todas');

const repeticion = await fichar(lecturas[29] as string);
assert.equal(repeticion.r.motivo, 'contador_repetido');
paso('repetir una lectura con otro evento se rechaza por contador');
const alterada = lecturas[29]!.slice(0, 40) + (lecturas[29]!.charAt(40) === '0' ? '1' : '0') + lecturas[29]!.slice(41);
assert.equal((await fichar(alterada)).r.motivo, 'placa_no_valida');
paso('una lectura con el MAC alterado se rechaza');

// 4. Kill switch.
comoUsuario(ADMIN, 'admin_tenant', `dispositivos.revocar_dispositivo(:'d'::uuid, 'revocar_y_borrar', 'robo')`, { d: dev.dispositivo_id });
const t0 = performance.now();
const tras = await fichar(await placa.leer());
const ms = Math.round(performance.now() - t0);
assert.equal(tras.r.motivo, 'dispositivo_revocado');
paso(`la primera petición tras la revocación se rechaza (${ms} ms en local, sin red)`);
const instante = new Date().toISOString();
const nonce = 'e2e' + crypto.randomUUID().replace(/-/g, '');
const fEstado = bytesABase64(await firmar(privada, mensajeEstado(dev.dispositivo_id, instante, nonce)));
const est = await consultarEstado(dep, { dispositivo_id: dev.dispositivo_id, instante, nonce, firma: fEstado });
assert.deepEqual(est.cuerpo, { estado: 'revocado', orden: 'borrar_datos_app', alcance: 'solo_datos_de_la_aplicacion' });
paso('al reconectar recibe la orden de borrar solo los datos de la aplicación');
const repeticionEstado = await consultarEstado(dep, { dispositivo_id: dev.dispositivo_id, instante, nonce, firma: fEstado });
assert.deepEqual(repeticionEstado.cuerpo, { estado: 'rechazado', motivo: 'nonce_repetido' });
paso('D-071, M1: la misma consulta de estado, grabada y repetida dentro del margen, se rechaza');
const robada = await consultarEstado(dep, { dispositivo_id: dev.dispositivo_id, instante, nonce, firma: fEstado }, true);
assert.deepEqual(robada.cuerpo, { estado: 'rechazado', motivo: 'firma_no_valida' });
paso('D-071, M1: la firma de una consulta de estado no confirma un borrado');
const nonceB = 'e2eb' + crypto.randomUUID().replace(/-/g, '');
const fBorrado = bytesABase64(await firmar(privada, mensajeEstado(dev.dispositivo_id, instante, nonceB, 'borrado')));
const conf = await consultarEstado(dep, { dispositivo_id: dev.dispositivo_id, instante, nonce: nonceB, firma: fBorrado }, true);
assert.deepEqual(conf.cuerpo, { estado: 'confirmado' });
paso('y confirma el borrado con su propia firma');
const conf2 = await consultarEstado(dep, { dispositivo_id: dev.dispositivo_id, instante, nonce: nonceB, firma: fBorrado }, true);
assert.deepEqual(conf2.cuerpo, { estado: 'rechazado', motivo: 'nonce_repetido' });
paso('D-071, M1: una confirmación de borrado grabada no se puede repetir');

// 5. El libro verifica.
const v = JSON.parse(psql(`select 'R:' || ledger.verificar_cadena('${T}')::text`)[0] as string);
assert.equal(v.ok, true);
assert.equal(v.n_eventos, 31);
paso('la cadena del cliente verifica con sus 31 eventos firmados');

// 6. D-071: la cola del teléfono (src/cola) contra el contrato real. Un fetch falso entra por la
// lógica de la función de borde (registrarEvento) y responde como index.ts, con su estado HTTP, sus
// cabeceras y la traducción de errores de la base. Segundo móvil personal del mismo operario.
const codigo2 = (comoUsuario(ADMIN, 'admin_tenant', `dispositivos.emitir_codigo_alta('movil_personal', null, :'op'::uuid)`, { op: OPER }) as { codigo: string }).codigo;
const par2 = await generarParNoExportable();
const alta2 = await altaDispositivo(dep, 'token-operario', { codigo: codigo2, spki: bytesABase64(par2.spki), prueba: bytesABase64(await firmar(par2.privada, mensajeAlta(codigo2, par2.spki))) });
const dev2 = (alta2.cuerpo as { dispositivo_id: string }).dispositivo_id;
let peticiones = 0;
const vistos: string[] = [];
const fetchBorde = (async (_url: string, init: RequestInit) => {
  peticiones++;
  const cuerpo = JSON.parse(String(init.body)) as { contenido: string };
  vistos.push((JSON.parse(cuerpo.contenido) as { event_id: string }).event_id);
  let r: Respuesta;
  try {
    r = await registrarEvento(dep, 'token-operario', cuerpo);
  } catch (e) {
    r = respuestaDeErrorBase(e);
  }
  return new Response(JSON.stringify(r.cuerpo), { status: r.status, headers: { 'content-type': 'application/json', ...r.cabeceras } });
}) as unknown as typeof fetch;
const cola = await ColaEventos.abrir({
  almacen: crearAlmacenMemoria(),
  clave: crearClaveMemoria(),
  deviceId: dev2,
  transporte: crearTransporteFetch({
    url: 'https://borde.invalid/dispositivos/evento', perfil: null, fetch: fetchBorde,
    componerCuerpo: async (ev) => ({ dispositivo_id: dev2, contenido: ev.contenido, firma: bytesABase64(await firmar(par2.privada, mensajeEvento(ev.contenido))) }),
  }),
});
const dato = (extra: Record<string, unknown> = {}) => ({ worker_ref: workerRef, event_type: 'entrada', declared_metodo: 'qr_dinamico', declared_g_level: 1, ...extra });

// A1: retenido por contador menor, sin bloquear.
const l1 = await placa.leer();
const l2 = await placa.leer();
const evA = await cola.encolar(dato({ declared_metodo: 'nfc_sdm', sdm: l2 }));
const evB = await cola.encolar(dato({ declared_metodo: 'nfc_sdm', sdm: l1 }));
const evC = await cola.encolar(dato({ event_type: 'salida' }));
const s1 = await cola.sincronizar();
assert.deepEqual([s1.enviados, s1.retenidos, s1.rechazados, s1.error], [2, 1, 0, null]);
const [ret] = await cola.retenidos();
assert.deepEqual([ret?.event_id, ret?.motivo], [evB.event_id, 'contador_menor']);
assert.ok(vistos.includes(evA.event_id) && vistos.includes(evC.event_id));
paso('A1: borde_ingerir retiene un contador menor; la cola lo marca retenido con su motivo y sigue con el siguiente');
const antes = peticiones;
await cola.sincronizar({ forzar: true });
assert.equal(peticiones, antes, 'sin reintento automático del retenido');
comoUsuario(ADMIN, 'admin_tenant', `dispositivos.revisar_retenido((select id from dispositivos.evento_retenido where event_id = :'e'::uuid), 'admitir')`, { e: evB.event_id });
assert.equal(await cola.reconsultarRetenido(evB.event_id), true);
await cola.sincronizar({ forzar: true });
assert.deepEqual(await cola.contadores(), { pendientes: 0, enviando: 0, enviados: 3, rechazados: 0, retenidos: 0 });
paso('A1: no se reenvía solo; tras la admisión de un administrador, la reconsulta contesta duplicado y queda enviado');

// A2: ritmo excedido como pasajero, con la espera de Retry-After.
psql(`update dispositivos.dispositivo set ventana_inicio = clock_timestamp(), ventana_n = 60 where id = '${dev2}'`);
const evD = await cola.encolar(dato());
const s2 = await cola.sincronizar({ forzar: true });
assert.deepEqual([s2.enviados, s2.rechazados, s2.reintentar], [0, 0, 1]);
assert.ok(cola.esperaRestanteMs() >= 1_000, `espera ${cola.esperaRestanteMs()} ms`);
psql(`update dispositivos.dispositivo set ventana_inicio = clock_timestamp() - interval '2 minutes' where id = '${dev2}'`);
const s3 = await cola.sincronizar({ forzar: true });
assert.equal(s3.enviados, 1);
assert.ok(vistos.filter((x) => x === evD.event_id).length === 2);
paso('A2: el exceso de ritmo llega como 429 con Retry-After, la cola espera sin rechazar y después lo sube');

// A3: errores definitivos con motivo, sin bloquear ni reintentar sin fin.
const evE = await cola.encolar(dato({ worker_ref: crypto.randomUUID() }));
const evF = await cola.encolar(dato({ corrige_event_id: crypto.randomUUID() }));
const evG = await cola.encolar(dato({ event_type: 'salida' }));
const s4 = await cola.sincronizar({ forzar: true });
assert.deepEqual([s4.enviados, s4.rechazados, s4.error], [1, 2, null]);
const motivos = Object.fromEntries((await cola.rechazados()).map((r) => [r.event_id, r.motivo]));
assert.deepEqual([motivos[evE.event_id], motivos[evF.event_id]], ['trabajador_desconocido', 'contenido_no_valido']);
assert.ok(vistos.includes(evG.event_id));
const antes2 = peticiones;
await cola.sincronizar({ forzar: true });
assert.equal(peticiones, antes2, 'los rechazados no se reintentan');
paso('A3: worker_ref inexistente y corrección de un evento inexistente vuelven rechazados con motivo, y el siguiente se sube');

const v2 = JSON.parse(psql(`select 'R:' || ledger.verificar_cadena('${T}')::text`)[0] as string);
assert.equal(v2.ok, true);
assert.equal(v2.n_eventos, 36);
paso('la cadena del cliente sigue verificando con los 5 eventos que subió la cola');
console.log(`1..${n}`);
