// Contenido de un evento de aparato según el contrato cerrado de ledger.extraer en su última
// definición (supabase/migrations/20261201000100_dispositivos.sql, que añade sdm a la de
// 20261127000100_libro_inmutable.sql). La cola lo valida al encolar para que
// un evento mal formado falle en el momento, delante de la persona, y no días después en el
// servidor. La validación del servidor sigue siendo la que manda; esta es una copia para avisar
// antes. Si la migración cambia, hay que cambiar esto (lo vigila la prueba del contrato).
import { UUID_MINUSCULAS } from "./identificadores.ts";

/** Claves que admite la última ledger.extraer, en el mismo orden que la migración. */
export const CLAVES_PERMITIDAS = [
  "event_id", "origen", "device_id", "device_seq", "device_prev_hash", "boot_id", "t_mono",
  "worker_ref", "zona_id", "event_type", "schema_version", "t_wall", "declared_time_quality",
  "declared_metodo", "declared_g_level", "declared_attestation_level", "corrige_event_id", "anchor_type", "anchor_proof",
  "time_anchor_id", "pos_commit", "geocerca", "precision_m", "edad_s", "trust_score",
  "trust_reasons", "rules_version", "sdm",
] as const;

export const MAX_BYTES_CONTENIDO = 8192;
export const HASH_CERO = "0".repeat(64);

/** Lo que aporta quien registra el evento. La cola añade el resto (identidad, cadena y horas). */
export interface DatosEvento {
  worker_ref: string;
  event_type: string;
  declared_metodo: string;
  declared_g_level: number;
  declared_time_quality?: "anclada" | "no_anclada" | "sospechosa";
  schema_version?: number;
  zona_id?: string;
  declared_attestation_level?: "ninguna" | "plataforma" | "hardware";
  corrige_event_id?: string;
  anchor_type?: string;
  anchor_proof?: string;
  time_anchor_id?: string;
  pos_commit?: string;
  geocerca?: "dentro" | "fuera" | "desconocida";
  precision_m?: number;
  edad_s?: number;
  trust_score?: number;
  trust_reasons?: string[];
  rules_version?: number;
  /**
   * Mensaje SUN de una placa NTAG 424 DNA: PICCData cifrado y MAC truncado, en hexadecimal minúsculo
   * (32 y 16 caracteres separados por «:»). Va siempre con declared_metodo «nfc_sdm» (placa de la sede leída por el teléfono) o
   * «tarjeta_terminal» (tarjeta personal leída por la tableta de la sede), como exigen dispositivos.borde_ingerir y fich.fichar_interno;
   * el teléfono no lo descifra, solo lo transporta dentro del evento. Lo verifica el servidor al sincronizar.
   */
  sdm?: string;
}

/** Campos que pone la cola. */
export interface CamposAparato {
  event_id: string;
  device_id: string;
  device_seq: number;
  device_prev_hash: string;
  boot_id: string;
  t_mono: number;
  t_wall: string;
}

export class ErrorEventoInvalido extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorEventoInvalido";
  }
}

const CODIGO = /^[A-Za-z0-9_.:+/=-]{1,255}$/;
const NOMBRE = /^[a-z][a-z0-9_.]{1,63}$/;
const T_WALL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

function exigir(condicion: boolean, mensaje: string): asserts condicion {
  if (!condicion) throw new ErrorEventoInvalido(mensaje);
}
const entero = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/**
 * Compone el texto JSON que se guarda, se cifra y se envía tal cual. El orden de las claves es fijo
 * (el de CLAVES_PERMITIDAS) para que el mismo evento produzca siempre los mismos bytes: el servidor
 * reconoce un reintento por el hash de esos bytes, y la cadena del dispositivo los enlaza.
 */
export function componerContenido(datos: DatosEvento, aparato: CamposAparato): string {
  const todo: Record<string, unknown> = {
    declared_time_quality: "no_anclada",
    schema_version: 1,
    ...datos,
    ...aparato,
    origen: "aparato",
  };
  for (const k of Object.keys(todo)) {
    exigir((CLAVES_PERMITIDAS as readonly string[]).includes(k), `Clave no permitida en el contenido: ${k}`);
  }
  for (const k of ["event_id", "worker_ref", "device_id", "boot_id"]) {
    exigir(typeof todo[k] === "string" && UUID_MINUSCULAS.test(todo[k] as string), `Campo ${k} ausente o no es un identificador en minúsculas`);
  }
  for (const k of ["zona_id", "corrige_event_id"]) {
    if (todo[k] !== undefined) exigir(typeof todo[k] === "string" && UUID_MINUSCULAS.test(todo[k] as string), `Campo ${k} no es un identificador en minúsculas`);
  }
  exigir(typeof todo.event_type === "string" && NOMBRE.test(todo.event_type), "event_type no es válido");
  exigir(typeof todo.declared_metodo === "string" && NOMBRE.test(todo.declared_metodo), "declared_metodo no es válido");
  exigir(entero(todo.declared_g_level, 0, 5), "declared_g_level debe ser un entero de 0 a 5");
  exigir(entero(todo.schema_version, 1, 9999), "schema_version debe ser un entero positivo");
  exigir(typeof todo.t_wall === "string" && T_WALL.test(todo.t_wall), "t_wall debe ser una fecha ISO 8601 con zona");
  exigir(["anclada", "no_anclada", "sospechosa"].includes(todo.declared_time_quality as string), "declared_time_quality no es válido");
  exigir(entero(todo.device_seq, 1, Number.MAX_SAFE_INTEGER), "device_seq debe ser un entero positivo");
  exigir(entero(todo.t_mono, 0, Number.MAX_SAFE_INTEGER), "t_mono debe ser un entero no negativo");
  exigir(typeof todo.device_prev_hash === "string" && /^[0-9a-f]{64}$/.test(todo.device_prev_hash), "device_prev_hash no es válido");
  if (todo.declared_attestation_level !== undefined) {
    exigir(["ninguna", "plataforma", "hardware"].includes(todo.declared_attestation_level as string), "declared_attestation_level no es válido");
  }
  for (const k of ["anchor_type", "anchor_proof", "time_anchor_id"]) {
    if (todo[k] !== undefined) exigir(typeof todo[k] === "string" && CODIGO.test(todo[k] as string), `Campo ${k} no es un código válido`);
  }
  if (todo.pos_commit !== undefined) exigir(typeof todo.pos_commit === "string" && /^[0-9a-f]{64}$/.test(todo.pos_commit), "pos_commit no es válido");
  if (todo.geocerca !== undefined) exigir(["dentro", "fuera", "desconocida"].includes(todo.geocerca as string), "geocerca no es válida");
  for (const k of ["precision_m", "edad_s", "trust_score", "rules_version"]) {
    if (todo[k] !== undefined) exigir(entero(todo[k], 0, 999_999_999), `Campo ${k} debe ser un entero no negativo`);
  }
  if (todo.sdm !== undefined) {
    exigir(typeof todo.sdm === "string" && /^[0-9a-f]{32}:[0-9a-f]{16}$/.test(todo.sdm), "sdm debe ser PICCData y MAC en hexadecimal (32:16)");
  }
  exigir((todo.declared_metodo === "nfc_sdm" || todo.declared_metodo === "tarjeta_terminal") === (todo.sdm !== undefined), "Los métodos nfc_sdm y tarjeta_terminal y el mensaje de etiqueta van siempre juntos");
  if (todo.trust_reasons !== undefined) {
    const r = todo.trust_reasons;
    exigir(Array.isArray(r) && r.length <= 20 && r.every((x) => typeof x === "string" && /^[a-z0-9_.]{1,64}$/.test(x)), "trust_reasons no es válido");
  }

  const ordenado: Record<string, unknown> = {};
  for (const k of CLAVES_PERMITIDAS) if (todo[k] !== undefined) ordenado[k] = todo[k];
  const texto = JSON.stringify(ordenado);
  exigir(new TextEncoder().encode(texto).length <= MAX_BYTES_CONTENIDO, `El contenido supera los ${MAX_BYTES_CONTENIDO} bytes`);
  return texto;
}
