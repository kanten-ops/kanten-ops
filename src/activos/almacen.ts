// Fotos y firmas en Storage (cubo privado act-archivos, política por empresa). La fila de la base guarda la ruta, el
// tamaño y la huella SHA-256; los bytes viven en el cubo. El identificador del archivo sale de la huella y de la
// empresa, de modo que reintentar una subida (cola sin red, respuesta perdida) cae en el mismo objeto y no deja
// basura. Al leer se recalcula la huella: si no coincide con la de la fila, el archivo se da por alterado.
import { desdeBase64 } from "../cola/identificadores.ts";

export interface ContextoAlmacen {
  urlBase: string;
  claveApi: string;
  tenantId: string;
  token: () => Promise<string>;
}

export interface ObjetoSubido { id: string; ruta: string; sha256: string; bytes: number; mime: string }

export const CUBO = "act-archivos";
const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource)));
}

/** UUID (versión 4, variante RFC) construido con los 128 primeros bits de SHA-256(empresa + huella + sal). La sal distingue usos (quién firma, con qué nombre). */
export async function idDeContenido(tenantId: string, huella: string, sal = ""): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${tenantId}:${huella}:${sal}`));
  const b = new Uint8Array(h).slice(0, 16);
  b[6] = 0x40 | ((b[6] ?? 0) & 0x0f);
  b[8] = 0x80 | ((b[8] ?? 0) & 0x3f);
  const x = hex(b);
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

export const rutaDe = (tenantId: string, id: string, mime: string) => `${tenantId}/${id}.${EXTENSION[mime] ?? "bin"}`;

/** Error cuando Storage no está en el proyecto: se trabaja con los bytes en la fila. */
export class AlmacenNoDisponible extends Error {}

export async function subirObjeto(ctx: ContextoAlmacen, bytes: Uint8Array, mime: string, sal = ""): Promise<ObjetoSubido> {
  const sha = await sha256Hex(bytes);
  const id = await idDeContenido(ctx.tenantId, sha, sal);
  const ruta = rutaDe(ctx.tenantId, id, mime);
  const r = await fetch(`${ctx.urlBase}/storage/v1/object/${CUBO}/${ruta}`, {
    method: "POST",
    headers: { apikey: ctx.claveApi, authorization: `Bearer ${await ctx.token()}`, "content-type": mime, "x-upsert": "false" },
    body: bytes as BodyInit,
  });
  if (r.ok) return { id, ruta, sha256: sha, bytes: bytes.length, mime };
  const texto = await r.clone().text().catch(() => "");
  // «Ya existe» tras un reintento: el nombre sale del contenido, así que es el mismo archivo.
  if (r.status === 409 || (r.status === 400 && /exists|Duplicate/i.test(texto))) return { id, ruta, sha256: sha, bytes: bytes.length, mime };
  if (r.status === 404 || /bucket not found|not found/i.test(texto)) throw new AlmacenNoDisponible("El proyecto no tiene Storage.");
  throw new Error(`No se pudo subir el archivo (${r.status})`);
}

/**
 * Cambia, en los argumentos de una operación, las fotos ({b64}) y las firmas ({png}) por objetos ya subidos a Storage.
 * Si Storage no existe devuelve los argumentos tal cual (los bytes viajan en la fila). Un fallo de red lanza el error
 * tal cual: la operación se queda en la bandeja y se reintenta.
 */
export async function prepararArgumentos(ctx: ContextoAlmacen | null, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!ctx) return args;
  const salida: Record<string, unknown> = { ...args };
  for (const [k, v] of Object.entries(args)) {
    if (!v || typeof v !== "object" || Array.isArray(v)) continue;
    const o = v as Record<string, unknown>;
    const foto = typeof o.b64 === "string";
    const firma = typeof o.png === "string";
    if (!foto && !firma) continue;
    const bytes = desdeBase64((foto ? o.b64 : o.png) as string);
    try {
      const sub = await subirObjeto(ctx, bytes, foto ? mimeDe(bytes) : "image/png", `${k}:${typeof o.nombre === "string" ? o.nombre : ""}`);
      const { b64: _b, png: _p, ...resto } = o;
      void _b; void _p;
      salida[k] = { ...resto, ...sub };
    } catch (e) {
      if (e instanceof AlmacenNoDisponible) return args;
      throw e;
    }
  }
  return salida;
}

/**
 * Funciones cuyos archivos viajan siempre en la fila (b64 o png en línea) aunque exista el cubo: las de rondas. ron.archivo_guardar
 * valida los bytes y fija su huella en el servidor, y la lectura, su foto y su huella forman una sola unidad (D-RON-13); una referencia
 * a Storage haría fallar la validación («El archivo debe ser una imagen JPEG, PNG o WebP de hasta 700 kB»).
 */
export const guardaArchivosEnFila = (fn: string): boolean => fn.startsWith("ron_");

/** Como prepararArgumentos, pero respeta las funciones que guardan los archivos en la fila. */
export function prepararArgumentosDe(ctx: ContextoAlmacen | null, fn: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  return guardaArchivosEnFila(fn) ? Promise.resolve(args) : prepararArgumentos(ctx, args);
}

/** Tipo de imagen por sus primeros bytes (JPEG, PNG o WebP). */
export function mimeDe(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return "image/jpeg";
}

export interface MetaArchivo { id: string; almacen: "fila" | "storage"; ruta: string | null; mime: string; huella: string; bytes: number; datos: string | null }
export interface ArchivoLeido { src: string; integro: boolean }

export function aDataUrl(bytes: Uint8Array, mime: string): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${mime};base64,${btoa(s)}`;
}

/** Descarga de Storage con la sesión de la persona y comprobación de la huella contra la de la fila. */
export async function leerObjeto(ctx: ContextoAlmacen, m: MetaArchivo): Promise<ArchivoLeido | null> {
  if (m.almacen === "fila") return m.datos ? { src: m.datos, integro: true } : null;
  if (!m.ruta) return null;
  const r = await fetch(`${ctx.urlBase}/storage/v1/object/authenticated/${CUBO}/${m.ruta}`, {
    headers: { apikey: ctx.claveApi, authorization: `Bearer ${await ctx.token()}` },
  });
  if (!r.ok) return null;
  const bytes = new Uint8Array(await r.arrayBuffer());
  return { src: aDataUrl(bytes, m.mime), integro: (await sha256Hex(bytes)) === m.huella };
}
