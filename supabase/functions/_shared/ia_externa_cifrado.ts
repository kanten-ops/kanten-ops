// Cifrado de la clave de proveedor de cada empresa (D-IA-6). AES-256-GCM con WebCrypto en la función de
// borde. La clave de envoltura (KEK) vive solo en los secretos de la función (IA_EXTERNA_KEK, 32 bytes en
// hexadecimal o base64), nunca en la base; la base guarda únicamente texto cifrado, ligado a la empresa
// mediante los datos asociados (AAD), de modo que copiarlo a otra empresa no lo descifra. La clave en claro
// no se devuelve al cliente ni se escribe en registros.

export interface Llavero {
  actual: { version: number; clave: Uint8Array };
  anteriores: Map<number, Uint8Array>;
}

export function leerKek(valor: string | undefined | null): Uint8Array | null {
  const v = (valor ?? '').trim();
  if (/^[0-9a-fA-F]{64}$/.test(v)) return Uint8Array.from(v.match(/../g)!.map((h) => parseInt(h, 16)));
  if (/^[A-Za-z0-9+/]{43}=?$/.test(v)) {
    const b = Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
    return b.length === 32 ? b : null;
  }
  return null;
}

/** IA_EXTERNA_KEK (+ IA_EXTERNA_KEK_VERSION) y, para rotar, IA_EXTERNA_KEK_ANTERIORES = "1:hex,2:hex". */
export function crearLlavero(env: { kek?: string; version?: string; anteriores?: string }): Llavero | null {
  const k = leerKek(env.kek);
  if (!k) return null;
  const version = Math.max(1, Number.parseInt(env.version ?? '1', 10) || 1);
  const anteriores = new Map<number, Uint8Array>();
  for (const par of (env.anteriores ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const [v, c] = par.split(':');
    const kk = leerKek(c);
    if (kk && Number.isInteger(Number(v))) anteriores.set(Number(v), kk);
  }
  return { actual: { version, clave: k }, anteriores };
}

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aad = (tenant: string) => new TextEncoder().encode(`kanten-ia-externa-clave-v1|${tenant}`);

async function importar(clave: Uint8Array, usos: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', clave as BufferSource, 'AES-GCM', false, usos);
}

export async function cifrarClave(l: Llavero, tenant: string, claveProveedor: string): Promise<{ cifrada: string; kek_version: number }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(tenant) as BufferSource },
    await importar(l.actual.clave, ['encrypt']), new TextEncoder().encode(claveProveedor)));
  const sal = new Uint8Array(iv.length + ct.length);
  sal.set(iv, 0);
  sal.set(ct, iv.length);
  return { cifrada: b64(sal), kek_version: l.actual.version };
}

export async function descifrarClave(l: Llavero, tenant: string, cifrada: string, kekVersion: number): Promise<string | null> {
  const k = kekVersion === l.actual.version ? l.actual.clave : l.anteriores.get(kekVersion);
  if (!k) return null;
  try {
    const todo = deB64(cifrada);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: todo.slice(0, 12), additionalData: aad(tenant) as BufferSource },
      await importar(k, ['decrypt']), todo.slice(12));
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

/** Quita de un mensaje de error cualquier clave conocida o con forma de clave antes de registrarlo o devolverlo. */
export function limpiarSecretos(mensaje: string, claves: (string | null | undefined)[] = []): string {
  let m = mensaje;
  for (const c of claves) if (c && c.length >= 6) m = m.split(c).join('[clave]');
  return m.replace(/\b(?:sk-[A-Za-z0-9_-]{8,}|AIza[0-9A-Za-z_-]{20,}|[A-Za-z0-9_-]{32,})\b/g, '[clave]').slice(0, 300);
}
