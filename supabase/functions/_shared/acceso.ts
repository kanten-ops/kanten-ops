// Lógica de la función de borde «acceso»: vinculación del dispositivo a la sesión y llave del teléfono
// (WebAuthn) como segundo factor. Separada del arranque en Deno (../acceso/index.ts) para probarla con
// node --test con dependencias simuladas. Usa @simplewebauthn/server (MIT) para generar y verificar y
// las primitivas ECDSA de firma.ts (Web Crypto) para la prueba de posesión de la clave del dispositivo.
//
// Qué recibe Kanten: la clave pública del dispositivo (SPKI), una firma suya sobre la sesión y un
// instante, y de la llave del teléfono solo el reto firmado, la clave pública y el bit de verificación
// de usuario. Nada biométrico, ninguna posición, ninguna dirección IP.
//
// Las funciones api.acceso_* de la base solo las ejecuta el rol de servicio de esta función.

import { base64aBytes, esSpkiP256, importarClavePublica, verificar } from './firma.ts';

export interface UsuarioAuth { id: string; sessionId: string | null; aal2?: boolean }

export interface Deps {
  /** Verifica el token con Supabase Auth y devuelve la cuenta y la sesión (claim session_id). */
  usuario(token: string | null): Promise<UsuarioAuth | null>;
  /** Llama a una función de api con el rol de servicio. */
  rpc(nombre: string, args: Record<string, unknown>): Promise<unknown>;
  generarRegistro(o: Record<string, unknown>): Promise<{ challenge: string } & Record<string, unknown>>;
  verificarRegistro(o: Record<string, unknown>): Promise<{ verified: boolean; registrationInfo?: { credential: { id: string; publicKey: Uint8Array; counter: number; transports?: string[] } } }>;
  generarAutenticacion(o: Record<string, unknown>): Promise<{ challenge: string } & Record<string, unknown>>;
  verificarAutenticacion(o: Record<string, unknown>): Promise<{ verified: boolean; authenticationInfo: { newCounter: number; userVerified: boolean } }>;
  ahora(): Date;
  rpID: string;
  rpName: string;
  origenes: string[];
}

export interface Respuesta { estado: number; cuerpo: Record<string, unknown> }

const UTF8 = new TextEncoder();
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64u = (s: string) => base64aBytes(s);
/** Lo que el navegador devuelve como challenge: el texto guardado en la base, en UTF-8 y base64url. */
export const retoEsperado = (guardado: string) => b64u(UTF8.encode(guardado));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const rechazo = (estado: number, motivo: string): Respuesta => ({ estado, cuerpo: { estado: 'rechazado', motivo } });

/** Mensaje que firma el dispositivo para presentarse en una sesión. El prefijo distingue esta firma de las de eventos y de alta. */
export function mensajeVinculo(sessionId: string, instante: string, nonce: string, spki: Uint8Array): Uint8Array {
  const cab = UTF8.encode(`KANTEN-ACCESO-V1\n${sessionId}\n${instante}\n${nonce}\n`);
  const out = new Uint8Array(cab.length + spki.length);
  out.set(cab);
  out.set(spki, cab.length);
  return out;
}

interface CuerpoVinculo { spki?: unknown; firma?: unknown; instante?: unknown; nonce?: unknown; nombre?: unknown; plataforma?: unknown; regenerar?: unknown; codigo?: unknown }

// Prueba de posesión: la firma cubre la sesión, un instante (margen de cinco minutos) y un valor aleatorio.
async function comprobarPosesion(dep: Deps, u: UsuarioAuth, c: CuerpoVinculo): Promise<{ spki: Uint8Array } | Respuesta> {
  if (typeof c.spki !== 'string' || typeof c.firma !== 'string' || typeof c.instante !== 'string' || typeof c.nonce !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(c.nonce)) {
    return rechazo(400, 'peticion_mal_formada');
  }
  if (!u.sessionId || !UUID.test(u.sessionId)) return rechazo(401, 'sin_sesion');
  const t = Date.parse(c.instante);
  if (!Number.isFinite(t) || Math.abs(dep.ahora().getTime() - t) > 5 * 60 * 1000) return rechazo(400, 'instante_fuera_de_margen');
  let spki: Uint8Array;
  let firma: Uint8Array;
  try {
    spki = base64aBytes(c.spki);
    firma = base64aBytes(c.firma);
  } catch {
    return rechazo(400, 'peticion_mal_formada');
  }
  if (!esSpkiP256(spki)) return rechazo(400, 'clave_publica_no_valida');
  let clave: CryptoKey;
  try {
    clave = await importarClavePublica(spki);
  } catch {
    return rechazo(400, 'clave_publica_no_valida');
  }
  if (!(await verificar(clave, mensajeVinculo(u.sessionId, c.instante, c.nonce, spki), firma))) return rechazo(400, 'prueba_de_posesion_no_valida');
  return { spki };
}

const texto = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

export async function manejar(dep: Deps, token: string | null, ruta: string, cuerpo: Record<string, unknown>): Promise<Respuesta> {
  const u = await dep.usuario(token);
  if (!u) return rechazo(401, 'sin_sesion');
  try {
    switch (ruta) {
      case '/vincular': {
        const p = await comprobarPosesion(dep, u, cuerpo as CuerpoVinculo);
        if ('estado' in p) return p;
        const r = await dep.rpc('acceso_vincular', {
          p_usuario: u.id, p_session: u.sessionId, p_spki: (cuerpo as CuerpoVinculo).spki, p_nombre: texto(cuerpo.nombre, 60),
          p_plataforma: texto(cuerpo.plataforma, 60), p_regenerar: cuerpo.regenerar === true,
        });
        return { estado: 200, cuerpo: r as Record<string, unknown> };
      }
      case '/canjear': {
        const p = await comprobarPosesion(dep, u, cuerpo as CuerpoVinculo);
        if ('estado' in p) return p;
        if (typeof cuerpo.codigo !== 'string' || cuerpo.codigo.length > 40) return rechazo(400, 'peticion_mal_formada');
        const r = await dep.rpc('acceso_canjear_codigo', {
          p_usuario: u.id, p_session: u.sessionId, p_codigo: cuerpo.codigo, p_spki: (cuerpo as CuerpoVinculo).spki,
          p_nombre: texto(cuerpo.nombre, 60), p_plataforma: texto(cuerpo.plataforma, 60),
        });
        return { estado: 200, cuerpo: r as Record<string, unknown> };
      }
      case '/llave/registro_opciones': {
        const c = (await dep.rpc('acceso_llave_contexto', { p_usuario: u.id, p_tipo: 'registro', p_session: u.sessionId, p_aal2: u.aal2 === true })) as Contexto;
        const opciones = await dep.generarRegistro({
          rpName: dep.rpName, rpID: dep.rpID, userName: `cuenta-${c.usuario_ref.slice(0, 8)}`, userDisplayName: 'Cuenta de Kanten Ops',
          userID: UTF8.encode(c.usuario_ref), challenge: c.challenge, attestationType: 'none',
          excludeCredentials: c.credenciales.map((x) => ({ id: x.id, transports: x.transportes })),
          // Siempre con huella o rostro del teléfono: sin verificación de usuario la llave no cuenta como segundo factor.
          authenticatorSelection: { residentKey: 'preferred', userVerification: 'required', authenticatorAttachment: 'platform' },
        });
        return { estado: 200, cuerpo: { reto_id: c.reto_id, opciones } };
      }
      case '/llave/registro_verificar': {
        const guardado = (await dep.rpc('acceso_llave_reto_consumir', { p_reto: String(cuerpo.reto_id ?? ''), p_usuario: u.id, p_tipo: 'registro' })) as string;
        const v = await dep.verificarRegistro({
          response: cuerpo.respuesta, expectedChallenge: retoEsperado(guardado), expectedOrigin: dep.origenes, expectedRPID: dep.rpID,
          requireUserVerification: true,
        });
        if (!v.verified || !v.registrationInfo) return { estado: 400, cuerpo: { error: 'No se pudo verificar la llave' } };
        const k = v.registrationInfo.credential;
        const id = await dep.rpc('acceso_llave_guardar', {
          p_usuario: u.id, p_credential_id: k.id, p_clave_publica: b64u(k.publicKey), p_contador: k.counter,
          p_transportes: k.transports ?? [], p_nombre: texto(cuerpo.nombre, 60) ?? 'Mi teléfono',
        });
        return { estado: 200, cuerpo: { estado: 'guardada', id } };
      }
      case '/llave/autenticacion_opciones': {
        const c = (await dep.rpc('acceso_llave_contexto', { p_usuario: u.id, p_tipo: 'autenticacion' })) as Contexto;
        if (c.credenciales.length === 0) return { estado: 409, cuerpo: { error: 'Todavía no has dado de alta una llave en este teléfono' } };
        const opciones = await dep.generarAutenticacion({
          rpID: dep.rpID, challenge: c.challenge, userVerification: 'required',
          allowCredentials: c.credenciales.map((x) => ({ id: x.id, transports: x.transportes })),
        });
        return { estado: 200, cuerpo: { reto_id: c.reto_id, opciones } };
      }
      case '/llave/autenticacion_verificar': {
        const respuesta = cuerpo.respuesta as { id?: string } | undefined;
        if (!respuesta?.id) return { estado: 400, cuerpo: { error: 'Falta la respuesta de la llave' } };
        if (!u.sessionId || !UUID.test(u.sessionId)) return rechazo(401, 'sin_sesion');
        const guardado = (await dep.rpc('acceso_llave_reto_consumir', { p_reto: String(cuerpo.reto_id ?? ''), p_usuario: u.id, p_tipo: 'autenticacion' })) as string;
        const cred = (await dep.rpc('acceso_llave_credencial', { p_usuario: u.id, p_credential_id: respuesta.id })) as
          { llave_id: string; credential_id: string; clave_publica: string; contador: number; transportes: string[] };
        const v = await dep.verificarAutenticacion({
          response: respuesta, expectedChallenge: retoEsperado(guardado), expectedOrigin: dep.origenes, expectedRPID: dep.rpID,
          credential: { id: cred.credential_id, publicKey: deB64u(cred.clave_publica), counter: Number(cred.contador), transports: cred.transportes },
          requireUserVerification: true,
        });
        if (!v.verified) return { estado: 400, cuerpo: { error: 'La llave no se pudo verificar' } };
        const r = await dep.rpc('acceso_llave_verificada', {
          p_usuario: u.id, p_session: u.sessionId, p_llave: cred.llave_id, p_contador: v.authenticationInfo.newCounter, p_uv: v.authenticationInfo.userVerified,
        });
        return { estado: 200, cuerpo: r as Record<string, unknown> };
      }
      default:
        return rechazo(404, 'ruta_desconocida');
    }
  } catch (e) {
    // Los errores definitivos de la base (22023, 42501, 23505) no se reintentan: salen como 4xx sin detalle interno.
    const code = typeof e === 'object' && e !== null ? (e as { code?: unknown }).code : undefined;
    if (code === '23505') return { estado: 409, cuerpo: { error: 'Esa llave ya está dada de alta' } };
    return { estado: 400, cuerpo: { error: e instanceof Error ? e.message : 'Error' } };
  }
}

interface Contexto { reto_id: string; challenge: string; usuario_ref: string; credenciales: { id: string; transportes: string[] }[] }
