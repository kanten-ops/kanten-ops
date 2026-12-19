// Gestión de los secretos de webhook desde la consola: alta de un webhook y rotación de su secreto. Estas dos operaciones generan el secreto de firma y
// la base lo guarda cifrado con una clave de envoltura que no está en la base: la pone esta función desde OPS_WEBHOOK_KEK. El resto de la gestión
// (claves de API, editar, probar, reintentar) sigue yendo directo a PostgREST. La lógica vive aquí, sin Deno, para probarla con node --test
// (webhooks_gestion.test.ts); supabase/functions/webhooks-gestion/index.ts solo conecta con la base y con la red.
//
// Rutas (POST, JSON), con la sesión del administrador (la base comprueba rol, segundo factor y módulo):
//   /webhook/guardar  {id?, nombre, url, eventos, activo?}   crea un webhook (devuelve su secreto UNA vez) o edita uno existente
//   /webhook/rotar    {id, solape_horas?}                    rota el secreto (devuelve el nuevo UNA vez)
// La respuesta lleva el secreto en claro: ninguna caché puede guardarla y nada de esto se escribe en un registro.

import { kekWebhookValida } from './secreto_entrega.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const MAX_BYTES_GESTION = 4096;

export interface RespuestaGestion {
  status: number;
  cuerpo: Record<string, unknown>;
  cabeceras: Record<string, string>;
}

export interface DependenciasGestion {
  /** Llama a api.<nombre> con la sesión de la persona (su JWT) y devuelve el estado HTTP y el cuerpo de PostgREST. */
  rpc(nombre: string, token: string, args: Record<string, unknown>): Promise<{ status: number; cuerpo: unknown }>;
}

export const CABECERAS_GESTION: Readonly<Record<string, string>> = Object.freeze({
  'cache-control': 'no-store, no-cache, max-age=0',
  pragma: 'no-cache',
  'x-content-type-options': 'nosniff',
});

const r = (status: number, cuerpo: Record<string, unknown>): RespuestaGestion => ({ status, cuerpo, cabeceras: { ...CABECERAS_GESTION } });
const rechazo = (status: number, motivo: string, mensaje?: string): RespuestaGestion => r(status, { estado: 'rechazado', motivo, ...(mensaje ? { mensaje } : {}) });

/** Traduce el error de PostgREST a una respuesta sin detalle interno: código SQLSTATE, mensaje en castellano de la base y, si lo hay, el detalle corto. */
function deError(status: number, cuerpo: unknown): RespuestaGestion {
  const e = (typeof cuerpo === 'object' && cuerpo !== null ? cuerpo : {}) as { code?: unknown; message?: unknown; details?: unknown };
  const codigo = typeof e.code === 'string' ? e.code.slice(0, 10) : null;
  const detalle = typeof e.details === 'string' ? e.details.slice(0, 60) : null;
  // Un fallo del servidor no cuenta lo que pasó por dentro.
  if (status >= 500 && codigo !== '55000') return rechazo(502, 'servicio_no_disponible', 'No se pudo completar la operación. Inténtalo de nuevo.');
  const mensaje = typeof e.message === 'string' ? e.message.slice(0, 300) : 'No se pudo completar la operación.';
  return r(status >= 400 && status < 600 ? status : 400, { estado: 'rechazado', motivo: detalle ?? 'rechazado_por_la_base', codigo, mensaje });
}

export function validarGuardar(c: Record<string, unknown>): { ok: true; p: Record<string, unknown> } | { ok: false; motivo: string } {
  if (c.id !== undefined && c.id !== null && (typeof c.id !== 'string' || !UUID.test(c.id))) return { ok: false, motivo: 'id_no_valido' };
  if (typeof c.nombre !== 'string' || c.nombre.length > 200) return { ok: false, motivo: 'nombre_no_valido' };
  if (typeof c.url !== 'string' || c.url.length > 600) return { ok: false, motivo: 'url_no_valida' };
  if (!Array.isArray(c.eventos) || c.eventos.length > 8 || c.eventos.some((x) => typeof x !== 'string' || x.length > 40)) return { ok: false, motivo: 'eventos_no_validos' };
  if (c.activo !== undefined && c.activo !== null && typeof c.activo !== 'boolean') return { ok: false, motivo: 'activo_no_valido' };
  const p: Record<string, unknown> = { nombre: c.nombre, url: c.url, eventos: c.eventos };
  if (c.id) p.id = c.id;
  if (typeof c.activo === 'boolean') p.activo = c.activo;
  return { ok: true, p };
}

export function validarRotar(c: Record<string, unknown>): { ok: true; id: string; solape: number } | { ok: false; motivo: string } {
  if (typeof c.id !== 'string' || !UUID.test(c.id)) return { ok: false, motivo: 'id_no_valido' };
  const solape = c.solape_horas === undefined || c.solape_horas === null ? 24 : c.solape_horas;
  if (typeof solape !== 'number' || !Number.isInteger(solape) || solape < 0 || solape > 168) return { ok: false, motivo: 'solape_no_valido' };
  return { ok: true, id: c.id, solape };
}

/**
 * Atiende una ruta de gestión. Falla cerrada: sin una clave de envoltura válida no se llama a la base. `forwardedProto` es la cabecera de la pasarela:
 * el secreto en claro de la respuesta solo viaja por https.
 */
export async function atenderGestion(dep: DependenciasGestion, kek: string | undefined, ruta: string, token: string | null, cuerpo: Record<string, unknown>,
  forwardedProto: string | null): Promise<RespuestaGestion> {
  if (!kekWebhookValida(kek)) return rechazo(503, 'servicio_sin_clave_de_envoltura', 'El servicio de webhooks no está configurado.');
  if ((forwardedProto ?? '').split(',')[0]?.trim().toLowerCase() !== 'https') return rechazo(400, 'tls_requerido');
  if (!token) return rechazo(401, 'sin_sesion');
  try {
    if (ruta === '/webhook/guardar') {
      const v = validarGuardar(cuerpo);
      if (!v.ok) return rechazo(400, v.motivo);
      const x = await dep.rpc('integ_webhook_guardar', token, { p: v.p, p_kek: kek });
      return x.status >= 200 && x.status < 300 ? r(200, (x.cuerpo ?? {}) as Record<string, unknown>) : deError(x.status, x.cuerpo);
    }
    if (ruta === '/webhook/rotar') {
      const v = validarRotar(cuerpo);
      if (!v.ok) return rechazo(400, v.motivo);
      const x = await dep.rpc('integ_webhook_rotar_secreto', token, { p_id: v.id, p_solape_horas: v.solape, p_kek: kek });
      return x.status >= 200 && x.status < 300 ? r(200, (x.cuerpo ?? {}) as Record<string, unknown>) : deError(x.status, x.cuerpo);
    }
    return rechazo(404, 'ruta_desconocida');
  } catch {
    return rechazo(502, 'servicio_no_disponible', 'No se pudo completar la operación. Inténtalo de nuevo.');
  }
}
