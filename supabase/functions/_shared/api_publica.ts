// API pública de lectura de OpskrOn: interpreta la petición HTTP, valida los parámetros y llama a la función de lectura de la base de datos
// (integ.api_*). Quien decide qué empresa es y qué ve es la base de datos, a partir de la clave: aquí no hay ningún dato de empresa.
// La función de borde «api-publica» solo conecta esto con Postgres (rol ops_integracion). Probada con node --test (api_publica.test.ts).
// Contrato completo en docs/integraciones/openapi.yaml.

export interface RespuestaDb {
  estado: number;
  cuerpo: unknown;
  ritmo?: { limite: number; restante: number; reinicio_s: number } | null;
}

export interface DependenciasApi {
  /** Ejecuta integ.<funcion>(...args) con los tipos de LLAMADAS y devuelve el jsonb. */
  llamar(funcion: string, args: (string | number | boolean | null)[]): Promise<RespuestaDb>;
}

export interface PeticionApi {
  metodo: string;
  ruta: string;
  consulta: URLSearchParams;
  autorizacion: string | null;
  /** SHA-256 (64 cifras hexadecimales) del origen de la llamada, que calcula la función de borde: la base cuenta con él los intentos con una clave
   *  que no existe y anota el origen de cada llamada. La dirección IP no entra en la base. */
  origen?: string | null;
}

export interface RespuestaHttp {
  status: number;
  cuerpo: unknown;
  cabeceras: Record<string, string>;
}

type Parametro = "desde" | "hasta" | "worker_ref" | "periodo" | "limite" | "cursor" | "todos" | "todas";

/** Función SQL, tipos de sus argumentos (el primero es siempre la clave) y parámetros de consulta que admite, en orden. */
export const LLAMADAS: Record<string, { funcion: string; tipos: string[]; params: Parametro[] }> = {
  "/v1/estado": { funcion: "api_estado", tipos: ["text"], params: [] },
  "/v1/periodos": { funcion: "api_periodos", tipos: ["text", "int", "text"], params: ["limite", "cursor"] },
  "/v1/horas": { funcion: "api_horas", tipos: ["text", "uuid", "date", "date", "uuid", "int", "text"], params: ["periodo", "desde", "hasta", "worker_ref", "limite", "cursor"] },
  "/v1/fichajes": { funcion: "api_fichajes", tipos: ["text", "date", "date", "uuid", "boolean", "int", "text"], params: ["desde", "hasta", "worker_ref", "todos", "limite", "cursor"] },
  "/v1/ausencias": { funcion: "api_ausencias", tipos: ["text", "date", "date", "boolean", "uuid", "int", "text"], params: ["desde", "hasta", "todas", "worker_ref", "limite", "cursor"] },
};

/** Tipos de los argumentos de una llamada: los de LLAMADAS y, si va el origen, un último «text» (p_origen). */
export function tiposDe(funcion: string, nArgs: number): string[] {
  const l = Object.values(LLAMADAS).find((x) => x.funcion === funcion);
  if (!l) throw new Error("función desconocida");
  return nArgs > l.tipos.length ? [...l.tipos, "text"] : l.tipos;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^opk_[0-9a-f]{8}_[0-9a-f]{64}$/;

function fechaValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function error(status: number, codigo: string, mensaje: string, extra: Record<string, string> = {}): RespuestaHttp {
  return { status, cuerpo: { error: { codigo, mensaje } }, cabeceras: { ...CABECERAS_BASE, ...extra } };
}

const CABECERAS_BASE: Record<string, string> = {
  "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff",
};

/** Convierte los parámetros de consulta en los argumentos de la función SQL, o devuelve el error 400. */
export function leerParametros(consulta: URLSearchParams, permitidos: Parametro[]): { args: (string | number | boolean | null)[] } | { fallo: string } {
  for (const k of new Set(consulta.keys())) {
    if (!(permitidos as string[]).includes(k)) return { fallo: `El parámetro «${k}» no existe en esta ruta.` };
    if (consulta.getAll(k).length > 1) return { fallo: `El parámetro «${k}» se repite.` };
  }
  const args: (string | number | boolean | null)[] = [];
  for (const k of permitidos) {
    const v = consulta.get(k);
    if (v === null || v === "") { args.push(null); continue; }
    if (k === "desde" || k === "hasta") { if (!fechaValida(v)) return { fallo: `«${k}» debe ser una fecha AAAA-MM-DD válida.` }; args.push(v); }
    else if (k === "worker_ref" || k === "periodo") { if (!UUID.test(v)) return { fallo: `«${k}» debe ser un identificador.` }; args.push(v.toLowerCase()); }
    else if (k === "limite") { if (!/^\d{1,3}$/.test(v)) return { fallo: "«limite» debe ser un número entero." }; args.push(Number(v)); }
    else if (k === "cursor") { if (!/^[A-Za-z0-9_-]{1,200}$/.test(v)) return { fallo: "«cursor» no es válido." }; args.push(v); }
    else { if (!["true", "false", "1", "0"].includes(v)) return { fallo: `«${k}» debe ser true o false.` }; args.push(v === "true" || v === "1"); }
  }
  // Las banderas ausentes valen false, no «sin dato».
  permitidos.forEach((k, i) => { if ((k === "todos" || k === "todas") && args[i] === null) args[i] = false; });
  return { args };
}

export async function manejar(dep: DependenciasApi, p: PeticionApi): Promise<RespuestaHttp> {
  const ruta = p.ruta.replace(/\/+$/, "") || "/";
  const llamada = LLAMADAS[ruta];
  if (!llamada) return error(404, "ruta_desconocida", "La ruta no existe. Consulta la documentación de la API.");
  if (p.metodo !== "GET") return error(405, "metodo_no_permitido", "La API de lectura solo admite GET.", { allow: "GET" });
  const m = /^Bearer\s+(\S+)$/i.exec((p.autorizacion ?? "").trim());
  if (!m || !TOKEN.test(m[1]!)) return error(401, "clave_invalida", "Falta la clave de API o no es válida. Envía «Authorization: Bearer <clave>».", { "www-authenticate": 'Bearer realm="OpskrOn"' });
  if (p.consulta.toString().length > 2000) return error(400, "parametro_invalido", "La consulta es demasiado larga.");
  const par = leerParametros(p.consulta, llamada.params);
  if ("fallo" in par) {
    // Parámetro mal formado: se responde sin gastar una llamada a la base ni del límite de ritmo de la clave.
    return error(400, "parametro_invalido", par.fallo);
  }
  let r: RespuestaDb;
  try {
    const origen = p.origen && /^[0-9a-f]{64}$/.test(p.origen) ? p.origen : null;
    r = await dep.llamar(llamada.funcion, [m[1]!, ...par.args, ...(origen ? [origen] : [])]);
  } catch {
    return error(500, "error_interno", "No se pudo atender la petición. Inténtalo de nuevo.");
  }
  const cab: Record<string, string> = { ...CABECERAS_BASE };
  if (r.ritmo) {
    cab["x-ratelimit-limit"] = String(r.ritmo.limite);
    cab["x-ratelimit-remaining"] = String(r.ritmo.restante);
    cab["x-ratelimit-reset"] = String(r.ritmo.reinicio_s);
    if (r.estado === 429) cab["retry-after"] = String(r.ritmo.reinicio_s);
  }
  if (r.estado === 401) cab["www-authenticate"] = 'Bearer realm="OpskrOn"';
  return { status: r.estado, cuerpo: r.cuerpo, cabeceras: cab };
}
