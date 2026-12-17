// Lectura de una placa NFC de un punto de ronda por la vía firmada. La lógica de validación y de respuesta vive aquí, sin
// dependencias de Deno, para probarla con node --test; el archivo supabase/functions/ronda-lectura/index.ts solo conecta
// la verificación del token y la llamada a la base (ron.borde_leer_punto, con el rol kanten_borde y la clave de envoltura).
// Un mensaje de placa solo se verifica con la clave de envoltura de las maestras, que no sale del servicio de confianza.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SDM = /^[0-9a-f]{32}:[0-9a-f]{16}$/;

export interface Usuario { id: string; mfa: boolean }
export interface LecturaNfc {
  id: string; ronda: string; punto: string | null; sdm: string; declarada: string | null;
  lat: number | null; lon: number | null; precision: number | null; nota: string | null;
  respuestas: unknown[]; foto: Record<string, unknown> | null; firma: Record<string, unknown> | null; dispositivo: string | null;
}
export interface Dependencias {
  usuario: (token: string | null) => Promise<Usuario | null>;
  leer: (u: Usuario, l: LecturaNfc) => Promise<unknown>;
}
export interface Respuesta { status: number; cuerpo: unknown }

const num = (v: unknown, min: number, max: number): number | null | undefined => {
  if (v === undefined || v === null) return null;
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined;
};
const obj = (v: unknown, maxLen: number): Record<string, unknown> | null | undefined => {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'object' || Array.isArray(v)) return undefined;
  return JSON.stringify(v).length <= maxLen ? (v as Record<string, unknown>) : undefined;
};

export function validar(c: Record<string, unknown>): { ok: true; lectura: LecturaNfc } | { ok: false; motivo: string } {
  const id = String(c.id ?? '');
  const ronda = String(c.ronda ?? '');
  const punto = c.punto == null ? null : String(c.punto);
  const dispositivo = c.dispositivo == null ? null : String(c.dispositivo);
  if (!UUID.test(id) || !UUID.test(ronda) || (punto !== null && !UUID.test(punto)) || (dispositivo !== null && !UUID.test(dispositivo))) return { ok: false, motivo: 'identificador_no_valido' };
  if (typeof c.sdm !== 'string' || !SDM.test(c.sdm)) return { ok: false, motivo: 'mensaje_de_placa_no_valido' };
  const lat = num(c.lat, -90, 90);
  const lon = num(c.lon, -180, 180);
  const precision = num(c.precision, 0, 100000);
  if (lat === undefined || lon === undefined || precision === undefined) return { ok: false, motivo: 'posicion_no_valida' };
  const foto = obj(c.foto, 1_100_000);
  const firma = obj(c.firma, 200_000);
  if (foto === undefined || firma === undefined) return { ok: false, motivo: 'archivo_no_valido' };
  const respuestas = c.respuestas === undefined || c.respuestas === null ? [] : c.respuestas;
  if (!Array.isArray(respuestas) || respuestas.length > 40) return { ok: false, motivo: 'respuestas_no_validas' };
  let declarada: string | null = null;
  if (c.declarada != null) {
    if (typeof c.declarada !== 'string' || Number.isNaN(Date.parse(c.declarada))) return { ok: false, motivo: 'hora_no_valida' };
    declarada = new Date(c.declarada).toISOString();
  }
  const nota = c.nota == null ? null : String(c.nota).slice(0, 1000);
  return { ok: true, lectura: { id, ronda, punto, sdm: c.sdm, declarada, lat, lon, precision, nota, respuestas, foto, firma, dispositivo } };
}

export async function leerPunto(dep: Dependencias, token: string | null, cuerpo: Record<string, unknown>): Promise<Respuesta> {
  const u = await dep.usuario(token);
  if (!u) return { status: 401, cuerpo: { estado: 'rechazada', motivo: 'sin_sesion' } };
  const v = validar(cuerpo);
  if (!v.ok) return { status: 400, cuerpo: { estado: 'rechazada', motivo: v.motivo } };
  return { status: 200, cuerpo: await dep.leer(u, v.lectura) };
}

/** Errores definitivos de la base (permiso, datos) salen como 4xx para que el teléfono no los reintente sin fin. */
export function respuestaDeError(e: unknown): Respuesta {
  const codigo = (e as { code?: string }).code;
  if (codigo === '22023') return { status: 422, cuerpo: { estado: 'rechazada', motivo: 'datos_no_validos' } };
  if (codigo === '42501') return { status: 403, cuerpo: { estado: 'rechazada', motivo: 'sin_permiso' } };
  return { status: 503, cuerpo: { estado: 'reintentar', motivo: 'servicio_no_disponible' } };
}
