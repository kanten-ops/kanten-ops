// Lógica de la función de borde «alta-invitacion»: canje de códigos de invitación (crea la cuenta y la
// liga a la ficha) y de recuperación de acceso (cambia la contraseña). Está separada del arranque en
// Deno (../alta-invitacion/index.ts) para probarla con node --test y dependencias simuladas.
//
// Seguridad:
//  - La clave de servicio (SUPABASE_SERVICE_ROLE_KEY) la lee index.ts de las variables del entorno de
//    la función. Nunca viaja al navegador ni está en el repositorio. Aquí solo se ven las dependencias.
//  - Las funciones de la base (api.invitacion_*, api.recuperacion_*) solo las ejecuta service_role.
//  - Un origen que falla 10 veces en 15 minutos recibe 429 (api.altas_intento). Los códigos tienen 58
//    bits de entropía y la base solo guarda su SHA-256.
//  - Ninguna respuesta incluye datos personales: de una invitación válida solo salen la empresa, la
//    sede y el nombre de pila de quien la recibe.

export interface RespuestaRpc { data: unknown; error: { message: string } | null }

export interface DependenciasAlta {
  /** Llama a una función del esquema api con la clave de servicio. */
  rpc(nombre: string, args: Record<string, unknown>): Promise<RespuestaRpc>;
  crearUsuario(correo: string, clave: string): Promise<{ id: string } | { error: 'correo_en_uso' | 'otro'; mensaje?: string }>;
  borrarUsuario(id: string): Promise<void>;
  cambiarClave(id: string, clave: string): Promise<{ error?: string }>;
  /** Origen de la petición (IP) para el limitador. */
  origen: string;
}

export interface Respuesta { status: number; cuerpo: Record<string, unknown> }

const ALFABETO = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const RE_CORREO = /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const COMUNES = new Set(['password12', 'contrasena1', '1234567890', 'qwertyuiop', '0123456789', 'kantenops12']);

export function normalizarCodigo(t: unknown): string {
  return String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function codigoValido(t: unknown): boolean {
  const n = normalizarCodigo(t);
  return n.length === 12 && [...n].every((c) => ALFABETO.includes(c));
}

export function formatear(t: unknown): string {
  const n = normalizarCodigo(t);
  return `${n.slice(0, 4)}-${n.slice(4, 8)}-${n.slice(8, 12)}`;
}

export function problemaDeClave(clave: string, correo: string): string | null {
  if (typeof clave !== 'string' || clave.length < 10) return 'clave_corta';
  if (clave.length > 128) return 'clave_comun';
  if (clave.toLowerCase() === correo.trim().toLowerCase()) return 'clave_igual_correo';
  if (COMUNES.has(clave.toLowerCase()) || /^(.)\1+$/.test(clave)) return 'clave_comun';
  return null;
}

const ok = (cuerpo: Record<string, unknown> = {}): Respuesta => ({ status: 200, cuerpo: { ok: true, ...cuerpo } });
const fallo = (status: number, motivo: string): Respuesta => ({ status, cuerpo: { ok: false, motivo } });

type Tipo = 'invitacion' | 'recuperacion';

async function llamar(dep: DependenciasAlta, nombre: string, args: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  const r = await dep.rpc(nombre, args);
  if (r.error || r.data === null || typeof r.data !== 'object') return null;
  return r.data as Record<string, unknown>;
}

export async function manejar(cuerpo: unknown, dep: DependenciasAlta): Promise<Respuesta> {
  const c = (cuerpo && typeof cuerpo === 'object' ? cuerpo : {}) as Record<string, unknown>;
  const accion = String(c.accion ?? '');
  const tipo: Tipo | null = accion.endsWith('invitacion') || accion === 'canjear' ? 'invitacion' : accion === 'recuperar' || accion.endsWith('recuperacion') ? 'recuperacion' : null;
  if (!tipo || !['consultar_invitacion', 'canjear', 'consultar_recuperacion', 'recuperar'].includes(accion)) return fallo(400, 'accion_desconocida');

  // El servicio de datos no responde: no se intenta nada más.
  const bloqueo = await dep.rpc('altas_intento', { p_origen: dep.origen, p_tipo: tipo, p_ok: null });
  if (bloqueo.error) return fallo(503, 'sin_servicio');
  if (bloqueo.data === true) return fallo(429, 'demasiados_intentos');
  const anotar = (bien: boolean) => dep.rpc('altas_intento', { p_origen: dep.origen, p_tipo: tipo, p_ok: bien }).catch(() => null);

  if (!codigoValido(c.codigo)) {
    await anotar(false);
    return fallo(400, 'codigo_desconocido');
  }
  const codigo = formatear(c.codigo);

  if (accion === 'consultar_invitacion') {
    const r = await llamar(dep, 'invitacion_consultar', { p_codigo: codigo });
    if (!r) return fallo(503, 'sin_servicio');
    if (r.valida !== true) { await anotar(false); return fallo(404, String(r.motivo ?? 'codigo_desconocido')); }
    await anotar(true);
    return ok({ empresa: r.empresa, sede: r.sede, nombre_pila: r.nombre_pila ?? null, caduca_en: r.caduca_en });
  }

  if (accion === 'consultar_recuperacion') {
    const r = await llamar(dep, 'recuperacion_consultar', { p_codigo: codigo });
    if (!r) return fallo(503, 'sin_servicio');
    if (r.valida !== true) { await anotar(false); return fallo(404, String(r.motivo ?? 'codigo_desconocido')); }
    await anotar(true);
    return ok({ empresa: r.empresa });
  }

  if (accion === 'canjear') {
    const correo = String(c.correo ?? '').trim().toLowerCase();
    const clave = String(c.clave ?? '');
    if (!RE_CORREO.test(correo) || correo.length > 254) return fallo(400, 'correo_no_valido');
    const pc = problemaDeClave(clave, correo);
    if (pc) return fallo(400, pc);
    // Comprueba el código antes de crear nada.
    const previo = await llamar(dep, 'invitacion_consultar', { p_codigo: codigo });
    if (!previo) return fallo(503, 'sin_servicio');
    if (previo.valida !== true) { await anotar(false); return fallo(404, String(previo.motivo ?? 'codigo_desconocido')); }
    const u = await dep.crearUsuario(correo, clave);
    if ('error' in u) return fallo(u.error === 'correo_en_uso' ? 409 : 503, u.error === 'correo_en_uso' ? 'correo_en_uso' : 'sin_servicio');
    const r = await llamar(dep, 'invitacion_canjear', { p_codigo: codigo, p_user: u.id });
    if (!r || r.ok !== true) {
      // Sin ligar la cuenta no se deja viva: una cuenta sin rol no sirve y ocuparía el correo.
      await dep.borrarUsuario(u.id).catch(() => undefined);
      if (!r) return fallo(503, 'sin_servicio');
      await anotar(false);
      return fallo(409, String(r.motivo ?? 'codigo_desconocido'));
    }
    await anotar(true);
    return ok({ empresa: r.empresa });
  }

  // recuperar
  const clave = String(c.clave ?? '');
  const pc = problemaDeClave(clave, String(c.correo ?? ''));
  if (pc) return fallo(400, pc);
  const res = await llamar(dep, 'recuperacion_reservar', { p_codigo: codigo });
  if (!res) return fallo(503, 'sin_servicio');
  if (res.ok !== true) { await anotar(false); return fallo(404, String(res.motivo ?? 'codigo_desconocido')); }
  const cambio = await dep.cambiarClave(String(res.user_id), clave);
  if (cambio.error) {
    await dep.rpc('recuperacion_liberar', { p_codigo: codigo }).catch(() => null);
    return fallo(503, 'sin_servicio');
  }
  // Quien recupera el acceso suele haberlo perdido porque otra persona tiene su contraseña o su
  // dispositivo: se cierran las sesiones que tuviera abiertas (se invalidan sus tokens de renovación).
  // Los tokens de acceso ya emitidos siguen valiendo hasta que caducan (1 hora como máximo).
  let cerradas = 0;
  try {
    const cs = await dep.rpc('cerrar_sesiones_cuenta', { p_user: String(res.user_id) });
    if (!cs.error && typeof cs.data === 'number') cerradas = cs.data;
  } catch { /* la contraseña ya cambió: no se estropea la recuperación por esto */ }
  await anotar(true);
  return ok({ sesiones_cerradas: cerradas });
}

export const CABECERAS_CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};
