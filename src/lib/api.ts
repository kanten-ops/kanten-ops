// Llamadas a la API con errores en castellano. Las funciones de la base ya devuelven sus mensajes
// en castellano; aquí solo se unifican la forma del error y los casos de red y de sesión.

import type { ClienteOps } from "./supabase.ts";

export class ErrorApi extends Error {
  readonly codigo: string | null;
  readonly detalle: string | null;
  readonly sinRed: boolean;
  constructor(mensaje: string, codigo: string | null = null, detalle: string | null = null, sinRed = false) {
    super(mensaje);
    this.name = "ErrorApi";
    this.codigo = codigo;
    this.detalle = detalle;
    this.sinRed = sinRed;
  }
}

interface ErrorPostgrest { message?: string; code?: string; details?: string | null; hint?: string | null }

export function aErrorApi(e: unknown): ErrorApi {
  if (e instanceof ErrorApi) return e;
  const x = (e ?? {}) as ErrorPostgrest;
  const mensaje = typeof x.message === "string" ? x.message : "Error desconocido";
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(mensaje)) {
    return new ErrorApi("Sin conexión con el servidor", null, null, true);
  }
  if (x.code === "KA001") return new ErrorApi("Esta operación pide confirmar de nuevo con tu segundo factor.", x.code, x.details ?? null);
  if (x.code === "KA002") return new ErrorApi(mensaje, x.code, x.details ?? null);
  if (x.code === "42501" && x.details === "modulo_no_contratado") {
    return new ErrorApi("Esta función no está contratada. La plataforma la activa para tu empresa.", x.code, x.details);
  }
  if (x.code === "42501" && x.details === "gracia_vencida") {
    return new ErrorApi("El periodo de gracia ha vencido. El administrador debe confirmar el acta de aceptación de la instalación para dar de alta personas o dispositivos o cambiar la configuración. El fichaje y la evidencia siguen funcionando.", x.code, x.details);
  }
  if (x.code === "42501") return new ErrorApi(mensaje.startsWith("Solo") || mensaje.length > 20 ? mensaje : "No tienes permiso para hacer esto", x.code, x.details ?? null);
  if (x.code === "23505") return new ErrorApi("Ya existe algo con ese nombre", x.code, x.details ?? null);
  if (x.code === "PGRST301" || x.code === "PGRST303") return new ErrorApi("La sesión ha caducado. Vuelve a entrar.", x.code);
  return new ErrorApi(mensaje, x.code ?? null, x.details ?? null);
}

// Autenticación escalonada (D-ACC-5): una operación sensible puede pedir un segundo factor reciente (KA001). La
// sesión registra aquí quién lo pide a la persona; si lo confirma, la llamada se repite una vez.
type Reautenticador = (operacion: string) => Promise<boolean>;
let reautenticador: Reautenticador | null = null;
let alNivelInsuficiente: (() => void) | null = null;
export function registrarReautenticador(f: Reautenticador | null): void { reautenticador = f; }
/** KA002: la sesión ya no cumple lo que su perfil exige (revocación, cambio de política); la sesión vuelve a la pantalla de acceso. */
export function registrarNivelInsuficiente(f: (() => void) | null): void { alNivelInsuficiente = f; }

/** Ejecuta una función del esquema api. */
export async function llamar<T>(c: ClienteOps, nombre: string, args: Record<string, unknown> = {}): Promise<T> {
  for (let intento = 0; ; intento++) {
    let r;
    try {
      r = await c.rpc(nombre, args);
    } catch (e) {
      throw aErrorApi(e);
    }
    if (!r.error) return r.data as T;
    const err = aErrorApi(r.error);
    if (err.codigo === "KA001" && intento === 0 && reautenticador && (await reautenticador(err.detalle ?? ""))) continue;
    if (err.codigo === "KA002") alNivelInsuficiente?.();
    throw err;
  }
}

/** Lee una vista del esquema api. */
export async function leer<T>(consulta: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  let r;
  try {
    r = await consulta;
  } catch (e) {
    throw aErrorApi(e);
  }
  if (r.error) throw aErrorApi(r.error);
  return (r.data ?? []) as T[];
}
