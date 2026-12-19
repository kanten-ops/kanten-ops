// Fichaje con etiqueta NFC (placa de la sede o tarjeta de la persona) por la vía firmada. La lógica de validación y de respuesta vive aquí,
// sin dependencias de Deno, para probarla con node --test; supabase/functions/fichaje-nfc/index.ts solo conecta la verificación del token
// con Supabase Auth y la llamada a la base con el rol ops_borde y la clave de envoltura de las claves maestras en la transacción.
//
// Por qué una función de borde: el mensaje de la etiqueta (PICCData cifrado y MAC, NTAG 424 DNA con SDM) solo se verifica con la clave maestra
// del cliente, que la base guarda envuelta y cuya clave de envoltura no sale del servicio de confianza. El teléfono y la tableta transportan
// el mensaje dentro del evento firmado sin descifrarlo. El cuerpo de /fichar es el mismo que el de la RPC api.fichar, de modo que la cola
// del teléfono usa el mismo cuerpo con otra dirección.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX14 = /^[0-9a-f]{14}$/;
const SDM = /"sdm"\s*:\s*"[0-9a-f]{32}:[0-9a-f]{16}"/;

export interface Usuario {
  id: string;
  /** Claims del token ya verificado por Auth: solo las que usa la política de acceso (aal, amr, session_id). */
  claims: Record<string, unknown>;
}
export interface PeticionFichar {
  contenido: string;
  turno_ref: string | null;
  evidencia: Record<string, unknown>;
}
export interface PeticionRegistro {
  uid: string;
  tipo: 'placa' | 'tarjeta';
  nombre: string | null;
  sede_id: string | null;
  zona_id: string | null;
  worker_ref: string | null;
  sustituye: string | null;
}
export interface Dependencias {
  usuario: (token: string | null) => Promise<Usuario | null>;
  ficharNfc: (u: Usuario, p: PeticionFichar) => Promise<unknown>;
  registrarEtiqueta: (u: Usuario, p: PeticionRegistro) => Promise<unknown>;
}
export interface Respuesta {
  status: number;
  cuerpo: unknown;
}

export const MAX_BYTES_CUERPO = 65_536;
/** Evidencia que admite un fichaje con etiqueta. El PIN y el canje de QR son de otros métodos y no se aceptan aquí. */
const EVIDENCIA_ADMITIDA = ['posicion', 'foto', 'firma', 'pausa', 'passkey_prueba'] as const;

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function validarFichar(c: Record<string, unknown>): { ok: true; peticion: PeticionFichar } | { ok: false; motivo: string } {
  // Acepta las claves de la RPC (p_contenido...) y las cortas.
  const contenido = c.p_contenido ?? c.contenido;
  const turno = c.p_turno_ref ?? c.turno_ref ?? null;
  const evidencia = c.p_evidencia ?? c.evidencia ?? {};
  if (typeof contenido !== 'string' || contenido.length === 0 || contenido.length > 8192) return { ok: false, motivo: 'contenido_no_valido' };
  if (turno !== null && (typeof turno !== 'string' || !UUID.test(turno))) return { ok: false, motivo: 'turno_no_valido' };
  if (!esObjeto(evidencia)) return { ok: false, motivo: 'evidencia_no_valida' };
  for (const k of Object.keys(evidencia)) {
    if (!(EVIDENCIA_ADMITIDA as readonly string[]).includes(k)) return { ok: false, motivo: 'evidencia_no_valida' };
  }
  if (JSON.stringify(evidencia).length > 8192) return { ok: false, motivo: 'evidencia_no_valida' };
  // Comprobación barata antes de abrir la base: sin mensaje de etiqueta bien formado no hay nada que verificar aquí.
  if (!SDM.test(contenido)) return { ok: false, motivo: 'mensaje_de_placa_no_valido' };
  return { ok: true, peticion: { contenido, turno_ref: turno as string | null, evidencia } };
}

export async function fichar(dep: Dependencias, token: string | null, cuerpo: Record<string, unknown>): Promise<Respuesta> {
  const u = await dep.usuario(token);
  if (!u) return { status: 401, cuerpo: { estado: 'reintentar', motivo: 'sin_sesion' } };
  const v = validarFichar(cuerpo);
  if (!v.ok) return { status: 200, cuerpo: { estado: 'rechazado', motivo: v.motivo } };
  return { status: 200, cuerpo: await dep.ficharNfc(u, v.peticion) };
}

export function validarRegistro(c: Record<string, unknown>): { ok: true; peticion: PeticionRegistro } | { ok: false; motivo: string } {
  const uid = typeof c.uid === 'string' ? c.uid.replace(/[:\s-]/g, '').toLowerCase() : '';
  if (!HEX14.test(uid)) return { ok: false, motivo: 'uid_no_valido' };
  if (c.tipo !== 'placa' && c.tipo !== 'tarjeta') return { ok: false, motivo: 'tipo_no_valido' };
  const opc = (k: string): string | null | undefined => {
    const v = c[k];
    if (v === undefined || v === null || v === '') return null;
    return typeof v === 'string' && UUID.test(v) ? v : undefined;
  };
  const sede = opc('sede_id');
  const zona = opc('zona_id');
  const worker = opc('worker_ref');
  const sustituye = opc('sustituye');
  if (sede === undefined) return { ok: false, motivo: 'sede_no_valida' };
  if (zona === undefined) return { ok: false, motivo: 'zona_no_valida' };
  if (worker === undefined) return { ok: false, motivo: 'trabajador_desconocido' };
  if (sustituye === undefined) return { ok: false, motivo: 'etiqueta_a_sustituir_desconocida' };
  const nombre = c.nombre === undefined || c.nombre === null ? null : String(c.nombre).trim();
  if (nombre !== null && nombre.length > 80) return { ok: false, motivo: 'nombre_demasiado_largo' };
  return { ok: true, peticion: { uid, tipo: c.tipo, nombre: nombre === '' ? null : nombre, sede_id: sede, zona_id: zona, worker_ref: worker, sustituye } };
}

export async function registrar(dep: Dependencias, token: string | null, cuerpo: Record<string, unknown>): Promise<Respuesta> {
  const u = await dep.usuario(token);
  if (!u) return { status: 401, cuerpo: { estado: 'rechazado', motivo: 'sin_sesion' } };
  const v = validarRegistro(cuerpo);
  if (!v.ok) return { status: 200, cuerpo: { estado: 'rechazado', motivo: v.motivo } };
  return { status: 200, cuerpo: await dep.registrarEtiqueta(u, v.peticion) };
}

/**
 * Errores de la base. Los definitivos (datos, permiso) salen como rechazo para que la cola no los reintente sin fin; lo demás, incluida la
 * falta de la clave de envoltura (28000) o de conexión, es pasajero y se reintenta. Sin detalle hacia fuera.
 */
export function respuestaDeError(e: unknown): Respuesta {
  const codigo = (e as { code?: string }).code;
  if (codigo === '22023') return { status: 422, cuerpo: { estado: 'rechazado', motivo: 'datos_no_validos' } };
  if (codigo === '42501') return { status: 403, cuerpo: { estado: 'rechazado', motivo: 'sin_permiso' } };
  return { status: 503, cuerpo: { estado: 'reintentar', motivo: 'servicio_no_disponible' } };
}

/** Claims que se pasan a la base para evaluar la política de acceso: ninguna otra. */
export function reclamosUtiles(carga: Record<string, unknown>): Record<string, unknown> {
  const r: Record<string, unknown> = {};
  for (const k of ['aal', 'amr', 'session_id']) if (carga[k] !== undefined) r[k] = carga[k];
  return r;
}
