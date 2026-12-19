// Provisión remota de etiquetas NFC por la función de borde «fichaje-nfc» (rutas /provision/*). La lógica de validación y de respuesta vive aquí,
// sin dependencias de Deno, para probarla con node --test; supabase/functions/fichaje-nfc/index.ts solo conecta la verificación del token con
// Supabase Auth y las llamadas a dispositivos.borde_provision_* con el rol ops_borde y la clave de envoltura de las maestras en la transacción.
//
// Qué hace y qué no: esta capa NO deriva claves ni decide nada de seguridad. Valida la forma de la petición, exige TLS y sesión, llama a la puerta
// de la base que corresponde y devuelve su respuesta tal cual, con cabeceras que prohíben guardarla en cualquier caché. Las claves de las
// etiquetas existen solo en la respuesta de /provision/claves: aquí no se guardan, no se escriben en ningún registro y no salen en ningún error.
// La clave maestra del cliente no pasa por este archivo: la deriva la base con la clave de envoltura que fija el servicio de confianza.
//
// Rutas (POST, JSON), todas con sesión de un administrador o de un instalador habilitado y segundo factor:
//   /provision/solicitar  {uid, tipo, nombre?, sede_id?, zona_id?, worker_ref?, sustituye?, estado_final?, reprovisionar?}   concesión de una etiqueta
//   /provision/claves     {concesion, uid, etapa}      las cinco claves de una etapa («anteriores» o «nuevas»), una sola vez
//   /provision/verificar  {concesion, uid, sdm}        comprueba el mensaje de la etiqueta sin activarla
//   /provision/cerrar     {concesion, uid, sdm}        activa la etiqueta si el mensaje verifica con las claves nuevas
//   /provision/anular     {concesion, motivo?}         da por abandonada una concesión abierta
//   /provision/comprobar  {sdm}                        comprueba el mensaje de una etiqueta cualquiera de la empresa

import { respuestaDeError, validarRegistro, type PeticionRegistro, type Respuesta, type Usuario } from './fichaje_nfc.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX14 = /^[0-9a-f]{14}$/;
const SDM = /^[0-9a-f]{32}:[0-9a-f]{16}$/;

/** Una petición de provisión cabe en unos cientos de bytes: 4 KB es de sobra y corta cualquier intento de pasar otra cosa. */
export const MAX_BYTES_PROVISION = 4096;
export const ETAPAS = ['anteriores', 'nuevas'] as const;
export type Etapa = (typeof ETAPAS)[number];
export const MOTIVOS_ANULAR = ['abandono', 'error_herramienta', 'etiqueta_equivocada', 'otro'] as const;

export interface PeticionSolicitud extends PeticionRegistro {
  estado_final: 'activa' | 'reserva';
  reprovisionar: boolean;
}
export interface PeticionClaves {
  concesion: string;
  uid: string;
  etapa: Etapa;
}
export interface PeticionMensaje {
  concesion: string;
  uid: string;
  sdm: string;
}
export interface PeticionAnular {
  concesion: string;
  motivo: string;
}
export interface DependenciasProvision {
  usuario: (token: string | null) => Promise<Usuario | null>;
  solicitar: (u: Usuario, p: PeticionSolicitud) => Promise<unknown>;
  claves: (u: Usuario, p: PeticionClaves) => Promise<unknown>;
  verificar: (u: Usuario, p: PeticionMensaje) => Promise<unknown>;
  cerrar: (u: Usuario, p: PeticionMensaje) => Promise<unknown>;
  anular: (u: Usuario, p: PeticionAnular) => Promise<unknown>;
  comprobar: (u: Usuario, p: { sdm: string }) => Promise<unknown>;
}

type Validada<T> = { ok: true; peticion: T } | { ok: false; motivo: string };
const uidNormalizado = (v: unknown): string => (typeof v === 'string' ? v.replace(/[:\s-]/g, '').toLowerCase() : '');

export function validarSolicitud(c: Record<string, unknown>): Validada<PeticionSolicitud> {
  const base = validarRegistro(c);
  if (!base.ok) return base;
  const estado = c.estado_final === undefined || c.estado_final === null ? 'activa' : c.estado_final;
  if (estado !== 'activa' && estado !== 'reserva') return { ok: false, motivo: 'estado_final_no_valido' };
  const rep = c.reprovisionar === undefined || c.reprovisionar === null ? false : c.reprovisionar;
  if (typeof rep !== 'boolean') return { ok: false, motivo: 'reprovisionar_no_valido' };
  return { ok: true, peticion: { ...base.peticion, estado_final: estado, reprovisionar: rep } };
}

export function validarClaves(c: Record<string, unknown>): Validada<PeticionClaves> {
  if (typeof c.concesion !== 'string' || !UUID.test(c.concesion)) return { ok: false, motivo: 'concesion_no_valida' };
  const uid = uidNormalizado(c.uid);
  if (!HEX14.test(uid)) return { ok: false, motivo: 'uid_no_valido' };
  if (c.etapa !== 'anteriores' && c.etapa !== 'nuevas') return { ok: false, motivo: 'etapa_no_valida' };
  return { ok: true, peticion: { concesion: c.concesion, uid, etapa: c.etapa } };
}

export function validarMensaje(c: Record<string, unknown>): Validada<PeticionMensaje> {
  if (typeof c.concesion !== 'string' || !UUID.test(c.concesion)) return { ok: false, motivo: 'concesion_no_valida' };
  const uid = uidNormalizado(c.uid);
  if (!HEX14.test(uid)) return { ok: false, motivo: 'uid_no_valido' };
  if (typeof c.sdm !== 'string' || !SDM.test(c.sdm)) return { ok: false, motivo: 'mensaje_no_valido' };
  return { ok: true, peticion: { concesion: c.concesion, uid, sdm: c.sdm } };
}

export function validarAnular(c: Record<string, unknown>): Validada<PeticionAnular> {
  if (typeof c.concesion !== 'string' || !UUID.test(c.concesion)) return { ok: false, motivo: 'concesion_no_valida' };
  const motivo = c.motivo === undefined || c.motivo === null ? 'abandono' : c.motivo;
  if (typeof motivo !== 'string' || !(MOTIVOS_ANULAR as readonly string[]).includes(motivo)) return { ok: false, motivo: 'motivo_no_valido' };
  return { ok: true, peticion: { concesion: c.concesion, motivo } };
}

export function validarComprobar(c: Record<string, unknown>): Validada<{ sdm: string }> {
  if (typeof c.sdm !== 'string' || !SDM.test(c.sdm)) return { ok: false, motivo: 'mensaje_no_valido' };
  return { ok: true, peticion: { sdm: c.sdm } };
}

/**
 * Las claves solo viajan por TLS. Supabase termina el TLS en su pasarela y avisa del protocolo original en x-forwarded-proto: solo se acepta si llega
 * y es https. Sin la cabecera la petición se rechaza (antes se dejaba pasar, de modo que una petición que llegara por otro camino sin pasarela se
 * habría atendido en claro; revisión de seguridad 19-12-2026, B-9). Una ejecución local de desarrollo la pone ella misma.
 */
export function tlsAceptable(forwardedProto: string | null): boolean {
  const p = (forwardedProto ?? '').split(',')[0]?.trim().toLowerCase() ?? '';
  return p === 'https';
}

/** Cabeceras de toda respuesta de provisión: ninguna caché, de ningún nivel, puede guardar una respuesta con claves. */
export const CABECERAS_PROVISION: Readonly<Record<string, string>> = Object.freeze({
  'cache-control': 'no-store, no-cache, max-age=0',
  pragma: 'no-cache',
  'x-content-type-options': 'nosniff',
});

const MOTIVOS_DE_RITMO = new Set(['exceso_de_ritmo', 'exceso_de_ritmo_etiqueta', 'demasiadas_concesiones_abiertas', 'demasiados_intentos_sin_cerrar']);

/** Estado HTTP de una respuesta de la base: 429 con el tiempo de espera si es un límite de ritmo, 200 en el resto (el cuerpo trae el desenlace). */
export function estadoDeRespuesta(cuerpo: unknown): { status: number; cabeceras: Record<string, string> } {
  const c = (typeof cuerpo === 'object' && cuerpo !== null ? cuerpo : {}) as Record<string, unknown>;
  if (c.estado === 'rechazado' && typeof c.motivo === 'string' && MOTIVOS_DE_RITMO.has(c.motivo)) {
    const espera = typeof c.espera_s === 'number' && Number.isFinite(c.espera_s) && c.espera_s > 0 ? Math.ceil(c.espera_s) : 300;
    return { status: 429, cabeceras: { 'retry-after': String(espera) } };
  }
  return { status: 200, cabeceras: {} };
}

export interface RespuestaProvision extends Respuesta {
  cabeceras: Record<string, string>;
}

const con = (r: Respuesta, extra: Record<string, string> = {}): RespuestaProvision => ({ ...r, cabeceras: { ...CABECERAS_PROVISION, ...extra } });
const rechazo = (status: number, motivo: string): RespuestaProvision => con({ status, cuerpo: { estado: 'rechazado', motivo } });

/**
 * Atiende una ruta de provisión. `ruta` viene sin el prefijo de la función («/provision/solicitar»). Devuelve siempre estado, cuerpo y cabeceras;
 * lo que lance la base se convierte en una respuesta sin detalle (respuestaDeError).
 */
export async function atenderProvision(dep: DependenciasProvision, ruta: string, token: string | null, cuerpo: Record<string, unknown>, forwardedProto: string | null = null): Promise<RespuestaProvision> {
  if (!tlsAceptable(forwardedProto)) return rechazo(400, 'tls_requerido');
  try {
    // La verificación del token también está dentro del try: si Supabase Auth falla, la respuesta es la genérica y no un error sin controlar.
    const u = await dep.usuario(token);
    if (!u) return rechazo(401, 'sin_sesion');
    switch (ruta) {
      case '/provision/solicitar': {
        const v = validarSolicitud(cuerpo);
        if (!v.ok) return rechazo(200, v.motivo);
        return respuestaDe(await dep.solicitar(u, v.peticion));
      }
      case '/provision/claves': {
        const v = validarClaves(cuerpo);
        if (!v.ok) return rechazo(200, v.motivo);
        return respuestaDe(await dep.claves(u, v.peticion));
      }
      case '/provision/verificar': {
        const v = validarMensaje(cuerpo);
        if (!v.ok) return rechazo(200, v.motivo);
        return respuestaDe(await dep.verificar(u, v.peticion));
      }
      case '/provision/cerrar': {
        const v = validarMensaje(cuerpo);
        if (!v.ok) return rechazo(200, v.motivo);
        return respuestaDe(await dep.cerrar(u, v.peticion));
      }
      case '/provision/anular': {
        const v = validarAnular(cuerpo);
        if (!v.ok) return rechazo(200, v.motivo);
        return respuestaDe(await dep.anular(u, v.peticion));
      }
      case '/provision/comprobar': {
        const v = validarComprobar(cuerpo);
        if (!v.ok) return rechazo(200, v.motivo);
        return respuestaDe(await dep.comprobar(u, v.peticion));
      }
      default:
        return rechazo(404, 'ruta_desconocida');
    }
  } catch (e) {
    return con(respuestaDeError(e));
  }
}

function respuestaDe(cuerpo: unknown): RespuestaProvision {
  const { status, cabeceras } = estadoDeRespuesta(cuerpo);
  return con({ status, cuerpo }, cabeceras);
}
