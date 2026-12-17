// Llamadas del bloque de altas: funciones del esquema api (administrador) y función de borde pública
// alta-invitacion (canje de códigos, sin sesión). La clave de servicio vive solo en esa función.
import { llamar, ErrorApi } from "../lib/api.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import type { ResultadoFila } from "./validar.ts";
import { filasParaEnviar } from "./validar.ts";

export interface ResultadoImportacion {
  importacion: string;
  total: number;
  creadas: number;
  rechazadas: number;
  duplicadas: number;
  con_avisos: number;
  repetida?: boolean;
  filas: { fila: number; resultado: "creada" | "rechazada" | "duplicada"; id?: string; motivo?: string; avisos?: string[] }[];
}

export interface OpcionesImportacion {
  sede_defecto: string | null;
  crear_sedes: boolean;
  crear_equipos: boolean;
}

export async function sha256Hex(datos: ArrayBuffer | Uint8Array): Promise<string> {
  const buf = datos instanceof Uint8Array ? new Uint8Array(datos) : new Uint8Array(datos);
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
  return [...h].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function comprobarExistentes(c: ClienteKanten, resultados: readonly ResultadoFila[]): Promise<Map<number, { correo: boolean; telefono: boolean; nombre: boolean }>> {
  const filas = resultados.filter((r) => r.estado !== "rechazada").map((r) => ({
    fila: r.fila, correo: r.datos.correo, telefonos: r.datos.telefonos, nombre_completo: `${r.datos.nombre} ${r.datos.apellido}`.trim(),
  }));
  const out = new Map<number, { correo: boolean; telefono: boolean; nombre: boolean }>();
  if (filas.length === 0) return out;
  const r = await llamar<{ fila: number; correo: boolean; telefono: boolean; nombre: boolean }[]>(c, "altas_comprobar", { p_filas: filas });
  for (const x of r) out.set(x.fila, { correo: x.correo, telefono: x.telefono, nombre: x.nombre });
  return out;
}

export function importar(c: ClienteKanten, p: { clave: string; archivo: string; sha256: string | null; resultados: readonly ResultadoFila[]; opciones: OpcionesImportacion }) {
  return llamar<ResultadoImportacion>(c, "importar_trabajadores", {
    p_clave: p.clave, p_archivo: p.archivo, p_sha256: p.sha256, p_filas: filasParaEnviar(p.resultados), p_opciones: p.opciones,
  });
}

export interface InvitacionCreada { trabajador_id: string; codigo?: string; caduca_en?: string; error?: string }

export async function crearInvitaciones(c: ClienteKanten, trabajadores: string[], dias: number, rol: string): Promise<{ lote: string; invitaciones: InvitacionCreada[] }> {
  return llamar(c, "crear_invitaciones", { p_trabajadores: trabajadores, p_dias: dias, p_rol: rol });
}

export const crearRecuperacion = (c: ClienteKanten, trabajador: string, horas: number) =>
  llamar<{ trabajador_id: string; codigo: string; caduca_en: string }>(c, "crear_recuperacion", { p_trabajador: trabajador, p_horas: horas });

export interface FilaInvitacion { id: string; trabajador_id: string; sede_id: string; rol: string; pista: string; lote: string; creada_en: string; caduca_en: string; usada_en: string | null; revocada_en: string | null; estado: "pendiente" | "usada" | "caducada" | "revocada" }

// ---- Función de borde pública -------------------------------------------------------------------

export type AccionAlta = "consultar_invitacion" | "canjear" | "consultar_recuperacion" | "recuperar";
export interface RespuestaAlta { ok: boolean; motivo?: string; empresa?: string; sede?: string; nombre_pila?: string | null; caduca_en?: string }

export async function llamarAlta(accion: AccionAlta, cuerpo: Record<string, unknown>, config: { url: string; claveAnonima: string }, f: typeof fetch = fetch): Promise<RespuestaAlta> {
  let r: Response;
  try {
    r = await f(`${config.url}/functions/v1/alta-invitacion`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: config.claveAnonima },
      body: JSON.stringify({ accion, ...cuerpo }),
    });
  } catch {
    throw new ErrorApi("Sin conexión con el servidor", null, null, true);
  }
  let j: RespuestaAlta;
  try {
    j = (await r.json()) as RespuestaAlta;
  } catch {
    return { ok: false, motivo: "sin_servicio" };
  }
  if (r.status === 429) return { ok: false, motivo: "demasiados_intentos" };
  return j;
}
