// Sirve, por enlace no adivinable, los archivos de un informe de visita (fotos, firma del cliente, logotipo) y el
// logotipo del portal del cliente final. El cubo act-archivos es privado: esta es la única vía anónima a sus bytes.
// Lógica pura, sin Deno ni SDK, para probarla con node --test; el envoltorio de borde está en
// ../publico-visita-archivo/index.ts.
//
// 1. Pregunta a la base (esquema pub_visitas, con la clave de servicio y la dirección del visitante) si ese enlace
//    cubre ese archivo. La base limita la frecuencia por dirección y responde 429 al exceso.
// 2. Si la fila guarda los bytes, los devuelve. Si están en Storage, los descarga con la clave de servicio.
// 3. Recalcula el SHA-256 y lo compara con la huella de la fila: un archivo alterado en el cubo no se sirve.

export interface RespuestaRpc { datos: unknown; error: { code?: string; message: string } | null }
export interface DepsArchivoPublico {
  rpc(nombre: string, args: Record<string, unknown>, ip: string | null): Promise<RespuestaRpc>;
  descargar(ruta: string): Promise<Uint8Array | null>;
}
export interface RespuestaHttp { estado: number; cabeceras: Record<string, string>; cuerpo: Uint8Array | string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TOKEN = /^[A-Za-z0-9_-]{24,64}$/;
const MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const json = (estado: number, cuerpo: unknown, extra: Record<string, string> = {}): RespuestaHttp => ({
  estado, cabeceras: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra }, cuerpo: JSON.stringify(cuerpo),
});

async function sha256Hex(b: Uint8Array): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource)), (x) => x.toString(16).padStart(2, '0')).join('');
}

function bytesDeDataUrl(d: string): Uint8Array | null {
  const m = /^data:[^;,]+;base64,(.*)$/s.exec(d);
  if (!m) return null;
  const bin = atob(m[1]!);
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}

/** Dirección del visitante: cf-connecting-ip, x-real-ip o la última de x-forwarded-for (la que vio el primer proxy de confianza). */
export function ipDe(cab: { get(n: string): string | null }): string | null {
  const directa = cab.get('cf-connecting-ip') ?? cab.get('x-real-ip');
  if (directa && directa.trim()) return directa.trim().slice(0, 80);
  const xff = (cab.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return xff.length ? xff[xff.length - 1]!.slice(0, 80) : null;
}

function esLimite(e: { code?: string; message?: string }): boolean {
  return e.code === 'PT429' || /demasiados intentos/i.test(e.message ?? '');
}

/** Cabeceras CORS de la función: el cliente de Supabase y el navegador mandan authorization, apikey y x-client-info. */
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, x-client-info, content-type, x-supabase-api-version',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-max-age': '86400',
} as const;

/** Respuesta al preflight OPTIONS. */
export function preflight(): { estado: number; cabeceras: Record<string, string> } {
  return { estado: 204, cabeceras: { ...CORS } };
}

export async function servirArchivo(deps: DepsArchivoPublico, q: URLSearchParams, ip: string | null): Promise<RespuestaHttp> {
  const informe = q.get('t');
  const portal = q.get('p');
  const id = q.get('a');
  if (!id || !UUID.test(id) || (!informe && !portal) || (informe && portal)) return json(400, { error: 'Petición no válida' });
  const token = (informe ?? portal) as string;
  if (!TOKEN.test(token)) return json(404, { error: 'No encontrado' });
  const nombre = informe ? 'archivo_info' : 'archivo_portal_info';
  let r = await deps.rpc(nombre, { p_token: token, p_id: id }, ip);
  // Si la llamada REST falla por algo que no es la limitación de frecuencia y llevaba la cabecera de IP, se repite una vez
  // sin ella: la base tolera su ausencia (act.ip_cliente devuelve 'sin-ip'), y un fallo de la cabecera no debe tirar el informe.
  if (r.error && ip && !esLimite(r.error)) r = await deps.rpc(nombre, { p_token: token, p_id: id }, null);
  if (r.error) {
    if (esLimite(r.error)) return json(429, { error: 'Demasiados intentos. Espera unos minutos.' }, { 'retry-after': '600' });
    return json(502, { error: 'No se pudo comprobar el enlace', codigo: r.error.code ?? null });
  }
  const m = r.datos as { almacen?: string; mime?: string; ruta?: string | null; huella?: string; datos?: string | null } | null;
  if (!m || !m.mime || !MIMES.has(m.mime)) return json(404, { error: 'No encontrado' });
  let bytes: Uint8Array | null;
  if (m.almacen === 'storage') {
    if (!m.ruta) return json(404, { error: 'No encontrado' });
    bytes = await deps.descargar(m.ruta);
    if (!bytes) return json(404, { error: 'No encontrado' });
    if (!m.huella || (await sha256Hex(bytes)) !== m.huella) return json(422, { error: 'El archivo no coincide con su huella: se ha alterado' });
  } else {
    bytes = m.datos ? bytesDeDataUrl(m.datos) : null;
    if (!bytes) return json(404, { error: 'No encontrado' });
  }
  return {
    estado: 200,
    cabeceras: { 'content-type': m.mime, 'cache-control': 'private, max-age=300', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline', 'x-huella-sha256': m.huella ?? '' },
    cuerpo: bytes,
  };
}
