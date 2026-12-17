// Utilidades puras del asistente externo: normalización, clave de caché, comprobación de direcciones
// (contra SSRF), enlaces de fuentes y vídeos. Sin dependencias.

const PARADAS = new Set((
  'a al algo algun alguna algunas alguno algunos ante antes aqui asi aun aunque bien cada casi como con contra cual cuales cuando cuanto de del desde donde dos '
  + 'el ella ellas ellos en entre era eran es esa esas ese eso esos esta estan estar este esto estos fue ha hace hacer han hasta hay la las le les lo los '
  + 'mas me mi mis mucho muy ni no nos nuestro o os otra otro para pero poco por porque que quien se si sin sobre su sus tambien te tengo ti todo tu tus '
  + 'un una uno unos unas ya yo cual cuales necesito quiero puedo puede pueden debo deber saber como cual donde cuando'
).split(/\s+/));

/** Minúsculas, sin acentos, solo letras y números separados por un espacio. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function palabrasClave(texto: string): string[] {
  const salida: string[] = [];
  for (const p of normalizar(texto).split(' ')) {
    if (p.length < 3 || PARADAS.has(p) || /^\d+$/.test(p) && p.length < 2) continue;
    if (!salida.includes(p)) salida.push(p);
  }
  return salida;
}

export async function sha256Hex(texto: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Clave de caché: las palabras clave ordenadas de la pregunta ya sin datos personales. */
export async function claveCache(preguntaLimpia: string): Promise<string> {
  const k = palabrasClave(preguntaLimpia.replace(/\[[^\]]*\]/g, ' ')).sort();
  return sha256Hex(`kanten-ia-externa-cache-v1|${k.join(' ')}`);
}

export function estimarTokens(texto: string): number {
  return Math.ceil(texto.length / 4);
}

// ---------------------------------------------------------------------------------------------
// Direcciones permitidas para el servicio propio de la empresa (anti SSRF)
// ---------------------------------------------------------------------------------------------

export function esIpPrivada(ip: string): boolean {
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19))
      || a >= 224;
  }
  const v6 = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (v6.includes(':')) {
    if (v6 === '::' || v6 === '::1') return true;
    if (/^f[cd]/.test(v6) || /^fe[89ab]/.test(v6)) return true;
    const mapeada = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapeada) return esIpPrivada(mapeada[1] as string);
    const hex = v6.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const x = parseInt(hex[1] as string, 16);
      const y = parseInt(hex[2] as string, 16);
      return esIpPrivada(`${x >> 8}.${x & 255}.${y >> 8}.${y & 255}`);
    }
    return false;
  }
  return false;
}

export type ResultadoUrl = { ok: true; url: string; host: string } | { ok: false; motivo: string };

/**
 * Valida la dirección del servicio propio de una empresa. Solo https, sin credenciales en la URL, sin
 * nombres internos ni IP privadas. `permitirLocal` (solo pruebas, variable de la función) admite http y
 * bucle local. La resolución de nombres a IP privadas la repite la función de borde antes de llamar.
 */
export function validarUrlServicio(entrada: string, opciones: { permitirLocal?: boolean } = {}): ResultadoUrl {
  let u: URL;
  try { u = new URL(entrada.trim()); } catch { return { ok: false, motivo: 'La dirección no es válida.' }; }
  if (u.username || u.password) return { ok: false, motivo: 'La dirección no puede llevar usuario ni contraseña.' };
  if (u.search || u.hash) return { ok: false, motivo: 'La dirección no puede llevar parámetros: escribe solo la base.' };
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const local = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (opciones.permitirLocal && local && (u.protocol === 'http:' || u.protocol === 'https:')) {
    return { ok: true, url: u.origin + u.pathname.replace(/\/+$/, ''), host };
  }
  if (u.protocol !== 'https:') return { ok: false, motivo: 'La dirección debe empezar por https://.' };
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')
      || host.endsWith('.lan') || host.endsWith('.home.arpa') || !host.includes('.') && !host.includes(':')) {
    return { ok: false, motivo: 'La dirección apunta a una red interna.' };
  }
  if (/^[0-9.]+$/.test(host) && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) return { ok: false, motivo: 'Dirección numérica no admitida.' };
  if (/^0x/i.test(host)) return { ok: false, motivo: 'Dirección numérica no admitida.' };
  if (esIpPrivada(host)) return { ok: false, motivo: 'La dirección apunta a una red interna.' };
  return { ok: true, url: u.origin + u.pathname.replace(/\/+$/, ''), host };
}

// ---------------------------------------------------------------------------------------------
// Fuentes y vídeos: solo enlaces
// ---------------------------------------------------------------------------------------------

const HOSTS_VIDEO = ['youtube.com', 'youtu.be', 'youtube-nocookie.com', 'vimeo.com', 'dailymotion.com'];
const hostEsVideo = (host: string): boolean => HOSTS_VIDEO.some((h) => host === h || host.endsWith(`.${h}`));

export interface EnlaceLimpio { url: string; host: string; titulo: string }

/** http(s) sin credenciales, sin rastreadores, acotado. Devuelve null si no es un enlace aceptable. */
export function limpiarEnlace(url: unknown, titulo?: unknown): EnlaceLimpio | null {
  if (typeof url !== 'string' || url.length > 1500) return null;
  let u: URL;
  try { u = new URL(url.trim()); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|mc_|ref$|si$)/i.test(k)) u.searchParams.delete(k);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const t = (typeof titulo === 'string' ? titulo : '').replace(/\s+/g, ' ').trim().slice(0, 160);
  return { url: u.toString().slice(0, 600), host, titulo: t || host };
}

/** Un vídeo es un enlace a una plataforma de vídeo (también cuando el buscador la oculta tras una redirección y la nombra en el título). */
export function esVideo(e: EnlaceLimpio): boolean {
  if (hostEsVideo(e.host)) return true;
  const t = e.titulo.toLowerCase();
  return /^(www\.)?(youtube\.com|youtu\.be|vimeo\.com)$/.test(t) || /\b(youtube|vimeo)\b/.test(t) && e.host.includes('grounding-api-redirect');
}

export function plataformaDeVideo(e: EnlaceLimpio): string {
  const s = `${e.host} ${e.titulo}`.toLowerCase();
  return s.includes('vimeo') ? 'Vimeo' : s.includes('dailymotion') ? 'Dailymotion' : 'YouTube';
}

/** Búsqueda en YouTube construida por nosotros con la consulta técnica ya limpia; nunca un enlace inventado por un modelo. */
export function enlaceBusquedaVideos(consultaLimpia: string): string {
  const q = consultaLimpia.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}
