// Firma ECDSA P-256 de los dispositivos registrados (subetapa 1.3, paso 5).
//
// El dispositivo genera su par con WebCrypto y la clave privada no exportable (en la app nativa,
// en el almacén de claves del sistema). Al darse de alta entrega la pública en SPKI (91 bytes) y
// firma con ella el mensaje de alta, lo que prueba que posee la privada. Después firma los bytes
// UTF-8 exactos de cada contenido de evento: la misma secuencia de bytes que el libro guarda y
// resume en hash_dispositivo, sin reserializar. La firma es la de WebCrypto: r || s, 64 bytes.
//
// La verificación se hace aquí, en la función de borde, porque la base no tiene ECDSA. Si verifica,
// la función llama a dispositivos.borde_ingerir como rol kanten_borde con la huella de la clave
// usada, y la base marca la firma como verificada dentro del hash del evento. La base vuelve a
// comprobar que el dispositivo existe, que sigue activo y que la huella es la suya, de modo que una
// revocación tiene efecto en la petición siguiente aunque esta función tenga la clave en memoria.

const PREFIJO_SPKI_P256 = new Uint8Array([
  0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a,
  0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00, 0x04,
]);
const UTF8 = new TextEncoder();

function ab(u: Uint8Array): ArrayBuffer {
  return u.slice().buffer as ArrayBuffer;
}

export function base64aBytes(s: string): Uint8Array {
  if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(s)) throw new Error('base64 no válido');
  const normal = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(normal + '='.repeat((4 - (normal.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function bytesABase64(u: Uint8Array): string {
  return btoa(String.fromCharCode(...u));
}

export function esSpkiP256(spki: Uint8Array): boolean {
  return spki.length === 91 && PREFIJO_SPKI_P256.every((b, i) => spki[i] === b);
}

// Importa la clave pública. Rechaza otra curva, otro formato y un punto que no esté en la curva.
export async function importarClavePublica(spki: Uint8Array): Promise<CryptoKey> {
  if (!esSpkiP256(spki)) throw new Error('La clave pública no es SPKI de P-256 sin comprimir');
  return crypto.subtle.importKey('spki', ab(spki), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
}

export async function huella(spki: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', ab(spki)));
}

// Verifica una firma r || s de 64 bytes. Cualquier otra longitud (DER incluido) es inválida.
export async function verificar(clave: CryptoKey, mensaje: Uint8Array, firma: Uint8Array): Promise<boolean> {
  if (firma.length !== 64) return false;
  try {
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, clave, ab(firma), ab(mensaje));
  } catch {
    return false;
  }
}

// Mensajes que firma el dispositivo. Cada uno lleva un prefijo distinto para que una firma de un
// tipo no sirva como firma de otro.
export function mensajeAlta(codigo: string, spki: Uint8Array): Uint8Array {
  const norm = codigo.toUpperCase().replace(/[-\s]/g, '');
  const cab = UTF8.encode(`KANTEN-ALTA-V1\n${norm}\n`);
  const out = new Uint8Array(cab.length + spki.length);
  out.set(cab);
  out.set(spki, cab.length);
  return out;
}

// La consulta de estado y la confirmación de borrado llevan prefijos distintos: la firma de una
// consulta no sirve para confirmar un borrado que no se hizo (D-071, M1).
export function mensajeEstado(dispositivoId: string, instante: string, nonce: string, accion: 'estado' | 'borrado' = 'estado'): Uint8Array {
  const prefijo = accion === 'borrado' ? 'KANTEN-BORRADO-V1' : 'KANTEN-ESTADO-V1';
  return UTF8.encode(`${prefijo}\n${dispositivoId}\n${instante}\n${nonce}`);
}

export function mensajeEvento(contenido: string): Uint8Array {
  // Un evento empieza por "{", de modo que nunca coincide con los prefijos de alta y de estado.
  return UTF8.encode(contenido);
}

// Lado del dispositivo (PWA o pruebas): par no exportable y firma.
export async function generarParNoExportable(): Promise<{ privada: CryptoKey; spki: Uint8Array }> {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', par.publicKey));
  return { privada: par.privateKey, spki };
}

export async function firmar(privada: CryptoKey, mensaje: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privada, ab(mensaje)));
}

// ---------------------------------------------------------------------------------------------
// Lógica de la función de borde, con las dependencias inyectadas para poder probarla sin Deno ni
// red. La función real (supabase/functions/dispositivos/index.ts) solo conecta estas piezas.
// ---------------------------------------------------------------------------------------------

export interface Usuario {
  id: string;
  mfa: boolean;
}

export interface ClaveRegistrada {
  tenant_id: string;
  clave_publica: Uint8Array;
  estado: string;
}

export interface Dependencias {
  // Verifica el token de Supabase Auth y devuelve la cuenta, o null.
  usuario(token: string | null): Promise<Usuario | null>;
  // dispositivos.borde_clave
  claveDe(dispositivoId: string): Promise<ClaveRegistrada | null>;
  // dispositivos.borde_canjear_alta, borde_ingerir, borde_estado, borde_confirmar_borrado
  canjearAlta(codigo: string, spki: Uint8Array, usuario: string | null): Promise<unknown>;
  ingerir(usuario: string, dispositivoId: string, huella: Uint8Array, contenido: string, firma: Uint8Array): Promise<unknown>;
  // El valor aleatorio va a la base, que lo anota y rechaza su repetición (D-071, M1).
  estado(dispositivoId: string, huella: Uint8Array, nonce: string): Promise<unknown>;
  confirmarBorrado(dispositivoId: string, huella: Uint8Array, nonce: string): Promise<unknown>;
  ahora(): Date;
}

export type Respuesta = { status: number; cuerpo: unknown; cabeceras?: Record<string, string> };

const rechazo = (status: number, motivo: string): Respuesta => ({ status, cuerpo: { estado: 'rechazado', motivo } });

// Traduce un error lanzado por la base (postgres.js pone el SQLSTATE en `code`). 22023 (contenido
// inválido) y 42501 (sin permiso) son definitivos: reintentarlos no cambia nada, así que salen como
// 4xx y el teléfono los marca rechazados sin bloquear la cola. Lo demás (conexión, clave de
// envoltura ausente, fallos internos) es del servidor: 500 sin detalle, que el teléfono reintenta.
// borde_ingerir ya devuelve esos casos como rechazo con motivo (D-071, A3); esto cubre el resto
// de rutas y cualquier caso que se escape.
export function respuestaDeErrorBase(e: unknown): Respuesta {
  const code = typeof e === 'object' && e !== null ? (e as { code?: unknown }).code : undefined;
  if (code === '22023') return rechazo(422, 'contenido_no_valido');
  if (code === '42501') return rechazo(403, 'sin_permiso');
  return { status: 500, cuerpo: { estado: 'error' } };
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Comprueba la firma con la clave registrada del dispositivo. Un dispositivo revocado conserva su
// clave para poder recibir, firmada su petición, la orden de borrado.
async function firmaDelDispositivo(dep: Dependencias, dispositivoId: string, mensaje: Uint8Array, firmaB64: string) {
  if (!UUID.test(dispositivoId)) return { ok: false as const, motivo: 'dispositivo_no_registrado' };
  const reg = await dep.claveDe(dispositivoId);
  if (!reg) return { ok: false as const, motivo: 'dispositivo_no_registrado' };
  let firma: Uint8Array;
  try {
    firma = base64aBytes(firmaB64);
  } catch {
    return { ok: false as const, motivo: 'firma_no_valida' };
  }
  const clave = await importarClavePublica(reg.clave_publica);
  if (!(await verificar(clave, mensaje, firma))) return { ok: false as const, motivo: 'firma_no_valida' };
  return { ok: true as const, firma, huella: await huella(reg.clave_publica) };
}

export async function altaDispositivo(dep: Dependencias, token: string | null, cuerpo: { codigo?: unknown; spki?: unknown; prueba?: unknown }): Promise<Respuesta> {
  if (typeof cuerpo.codigo !== 'string' || typeof cuerpo.spki !== 'string' || typeof cuerpo.prueba !== 'string') {
    return rechazo(400, 'peticion_mal_formada');
  }
  const usuario = await dep.usuario(token);
  let spki: Uint8Array;
  let prueba: Uint8Array;
  try {
    spki = base64aBytes(cuerpo.spki);
    prueba = base64aBytes(cuerpo.prueba);
  } catch {
    return rechazo(400, 'peticion_mal_formada');
  }
  let clave: CryptoKey;
  try {
    clave = await importarClavePublica(spki);
  } catch {
    return rechazo(400, 'clave_publica_no_valida');
  }
  // Prueba de posesión: el dispositivo firma el código y su propia clave pública.
  if (!(await verificar(clave, mensajeAlta(cuerpo.codigo, spki), prueba))) return rechazo(400, 'prueba_de_posesion_no_valida');
  return { status: 200, cuerpo: await dep.canjearAlta(cuerpo.codigo, spki, usuario?.id ?? null) };
}

export async function registrarEvento(dep: Dependencias, token: string | null, cuerpo: { dispositivo_id?: unknown; contenido?: unknown; firma?: unknown }): Promise<Respuesta> {
  if (typeof cuerpo.dispositivo_id !== 'string' || typeof cuerpo.contenido !== 'string' || typeof cuerpo.firma !== 'string') {
    return rechazo(400, 'peticion_mal_formada');
  }
  if (cuerpo.contenido.length > 8192) return rechazo(413, 'contenido_demasiado_grande');
  const usuario = await dep.usuario(token);
  if (!usuario) return rechazo(401, 'sin_sesion');
  const f = await firmaDelDispositivo(dep, cuerpo.dispositivo_id, mensajeEvento(cuerpo.contenido), cuerpo.firma);
  if (!f.ok) return rechazo(f.motivo === 'dispositivo_no_registrado' ? 403 : 400, f.motivo);
  const r = await dep.ingerir(usuario.id, cuerpo.dispositivo_id, f.huella, cuerpo.contenido, f.firma);
  // Pasajero (hoy, ritmo por dispositivo): 429 con Retry-After, para que el teléfono espere y
  // reintente en lugar de dar el evento por rechazado (D-071, A2). Creado, duplicado, rechazado y
  // retenido son respuestas de la aplicación y van con 200.
  const c = (r ?? {}) as { estado?: unknown; espera_s?: unknown };
  if (c.estado === 'reintentar') {
    const espera = typeof c.espera_s === 'number' && Number.isFinite(c.espera_s) ? Math.max(1, Math.ceil(c.espera_s)) : 60;
    return { status: 429, cuerpo: r, cabeceras: { 'retry-after': String(espera) } };
  }
  return { status: 200, cuerpo: r };
}

// Consulta de estado al reconectar. La firma cubre la acción, un instante y un valor aleatorio, y
// se admite un desfase de cinco minutos; dentro de ese margen la base rechaza el valor repetido,
// de modo que una petición grabada no se puede volver a presentar (D-071, M1).
export async function consultarEstado(dep: Dependencias, cuerpo: { dispositivo_id?: unknown; instante?: unknown; nonce?: unknown; firma?: unknown }, confirmar = false): Promise<Respuesta> {
  const { dispositivo_id: id, instante, nonce, firma } = cuerpo;
  if (typeof id !== 'string' || typeof instante !== 'string' || typeof nonce !== 'string' || typeof firma !== 'string'
      || !/^[A-Za-z0-9_-]{16,64}$/.test(nonce)) {
    return rechazo(400, 'peticion_mal_formada');
  }
  const t = Date.parse(instante);
  if (!Number.isFinite(t) || Math.abs(dep.ahora().getTime() - t) > 5 * 60 * 1000) return rechazo(400, 'instante_fuera_de_margen');
  const f = await firmaDelDispositivo(dep, id, mensajeEstado(id, instante, nonce, confirmar ? 'borrado' : 'estado'), firma);
  if (!f.ok) return rechazo(f.motivo === 'dispositivo_no_registrado' ? 403 : 400, f.motivo);
  return { status: 200, cuerpo: confirmar ? await dep.confirmarBorrado(id, f.huella, nonce) : await dep.estado(id, f.huella, nonce) };
}
