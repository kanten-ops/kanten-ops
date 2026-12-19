// Lógica de la función de borde «alta-publica»: da de alta la empresa de una cuenta que ya creó su acceso en Supabase Auth y
// confirmó su correo. Está separada del arranque en Deno (../alta-publica/index.ts) para probarla con node --test y con
// dependencias simuladas.
//
// Seguridad:
//  - La persona se identifica con su token de Supabase Auth. El identificador de la cuenta sale del token (que el borde ha
//    verificado contra Auth), nunca del cuerpo: aunque el cuerpo traiga un user_id o un tenant_id, se ignoran.
//  - Nada se crea sin correo verificado: se comprueba aquí contra Auth y otra vez dentro de la base
//    (api.alta_publica_crear lee auth.users.email_confirmed_at), de modo que un fallo de esta capa no basta para saltarlo.
//  - La versión de las condiciones de servicio y la del contrato de encargo del tratamiento las fija el servidor (OPS_TOS_VERSION y
//    OPS_ENCARGO_VERSION), no el navegador: el cuerpo solo dice que acepta las dos, cada una por separado. Se registran juntas en la
//    misma fila de solo inserción de core.aceptacion_tos (tenant, versión y quién las aceptó): ver versionAceptada.
//  - Los límites de abuso (fallos por origen, altas por origen y día, altas por hora, interruptor) los aplica la base.
//  - Ninguna respuesta incluye datos de otras empresas ni identificadores internos.

export interface RespuestaRpc { data: unknown; error: { message: string } | null }

export interface UsuarioVerificado {
  id: string;
  /** Auth tiene confirmado el correo de la cuenta (email_confirmed_at). */
  correo_verificado: boolean;
}

export interface DependenciasAltaPublica {
  /** Llama a una función del esquema api con la clave de servicio. */
  rpc(nombre: string, args: Record<string, unknown>): Promise<RespuestaRpc>;
  /** Verifica el token contra Supabase Auth. Nulo si no es válido o ha caducado. */
  usuario(token: string): Promise<UsuarioVerificado | null>;
  /** Origen de la petición (IP) para el limitador. */
  origen: string;
  /** Versión vigente de las condiciones de servicio. */
  versionTos: string;
  /** Versión vigente del contrato de encargo del tratamiento (la empresa es la responsable y OpskrOn la encargada). */
  versionEncargo: string;
}

const PREFIJO_ENCARGO = '+encargo.';

/**
 * Lo que se anota en core.aceptacion_tos.version: «<condiciones>+encargo.<contrato>». Una sola fila inmutable dice qué texto de cada
 * documento aceptó la empresa, sin migración nueva. La columna admite hasta 50 caracteres: si no caben, se rechaza en lugar de recortar.
 */
export function versionAceptada(tos: string, encargo: string): string | null {
  const t = tos.trim();
  const e = encargo.trim();
  if (!t || !e || t.includes(PREFIJO_ENCARGO)) return null;
  const v = `${t}${PREFIJO_ENCARGO}${e}`;
  return v.length <= 50 ? v : null;
}

/** Inversa de versionAceptada. Una versión antigua, anotada solo con las condiciones, no trae contrato de encargo. */
export function separarVersionAceptada(v: string): { tos: string; encargo: string | null } {
  const i = v.indexOf(PREFIJO_ENCARGO);
  return i < 0 ? { tos: v, encargo: null } : { tos: v.slice(0, i), encargo: v.slice(i + PREFIJO_ENCARGO.length) };
}

export interface Respuesta { status: number; cuerpo: Record<string, unknown> }

export const TIPOS_CUENTA = ['autonomo', 'equipo', 'empresa'] as const;
export type TipoCuenta = (typeof TIPOS_CUENTA)[number];

/** Estado HTTP de cada motivo de rechazo que devuelve la base. */
const ESTADO: Record<string, number> = {
  nombre_no_valido: 400, identificador_no_valido: 400, identificador_obligatorio: 400, pais_no_valido: 400, datos_no_validos: 400,
  cuenta_inexistente: 401, correo_sin_verificar: 403,
  cuenta_con_rol: 409, identificador_repetido: 409,
  demasiados_intentos: 429, demasiadas_altas: 429,
  servicio_saturado: 503, alta_cerrada: 503,
};

const ok = (cuerpo: Record<string, unknown> = {}): Respuesta => ({ status: 200, cuerpo: { ok: true, ...cuerpo } });
const fallo = (status: number, motivo: string): Respuesta => ({ status, cuerpo: { ok: false, motivo } });

// Caracteres de control, de formato y de dirección que no entran en un nombre (mismo criterio que plataforma.texto_limpio).
const PROHIBIDOS = /[\u0001-\u001F\u007F-\u00A0\u00AD\u061C\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u3000\uFEFF\uFFF9-\uFFFB]/;

export function nombreValido(t: unknown): t is string {
  if (typeof t !== 'string') return false;
  const v = t.replace(/^ +| +$/g, '');
  return v.length >= 2 && v.length <= 200 && !PROHIBIDOS.test(v);
}

export function identificadorValido(t: unknown): t is string {
  if (typeof t !== 'string' || t.length > 40) return false;
  const limpio = t.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return limpio.length >= 5 && limpio.length <= 22;
}

export async function manejarAltaPublica(token: string | null, cuerpo: unknown, dep: DependenciasAltaPublica): Promise<Respuesta> {
  if (!token) return fallo(401, 'sin_sesion');
  const u = await dep.usuario(token);
  if (!u) return fallo(401, 'sin_sesion');
  // Sin correo confirmado no se sigue: ni siquiera se llama a la base.
  if (!u.correo_verificado) return fallo(403, 'correo_sin_verificar');

  const c = (cuerpo && typeof cuerpo === 'object' ? cuerpo : {}) as Record<string, unknown>;
  if (c.acepta_tos !== true) return fallo(400, 'tos_sin_aceptar');
  // El contrato de encargo se acepta aparte de las condiciones: no se da por aceptado con ellas.
  if (c.acepta_encargo !== true) return fallo(400, 'encargo_sin_aceptar');
  const version = versionAceptada(dep.versionTos, dep.versionEncargo);
  if (version === null) return fallo(503, 'sin_servicio');
  if (!nombreValido(c.nombre)) return fallo(400, 'nombre_no_valido');
  if (!identificadorValido(c.identificador_fiscal)) return fallo(400, 'identificador_no_valido');
  const tipo = String(c.tipo_cuenta ?? '');
  if (!(TIPOS_CUENTA as readonly string[]).includes(tipo)) return fallo(400, 'datos_no_validos');
  const pais = String(c.pais ?? 'ES').toUpperCase();
  if (!/^[A-Z]{2}$/.test(pais)) return fallo(400, 'pais_no_valido');

  let r: RespuestaRpc;
  try {
    r = await dep.rpc('alta_publica_crear', {
      p_user: u.id,
      p_nombre: String(c.nombre),
      p_tipo: tipo,
      p_identificador: String(c.identificador_fiscal),
      p_pais: pais,
      p_version_tos: version,
      p_origen: dep.origen,
    });
  } catch {
    return fallo(503, 'sin_servicio');
  }
  if (r.error || r.data === null || typeof r.data !== 'object') return fallo(503, 'sin_servicio');
  const d = r.data as Record<string, unknown>;
  if (d.ok !== true) {
    const motivo = String(d.motivo ?? 'datos_no_validos');
    return fallo(ESTADO[motivo] ?? 400, motivo);
  }
  return ok({ empresa: d.empresa, plan: d.plan ?? 'gratis', estado_gratis: d.estado_gratis ?? null, ya_creada: d.ya_creada === true });
}

export const CABECERAS_CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};
