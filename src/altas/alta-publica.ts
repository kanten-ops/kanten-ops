// Alta pública autoservicio (D-093): lo que el navegador hace antes y después de la función de borde «alta-publica».
// El navegador solo crea su acceso con Supabase Auth y envía los datos de la empresa con su token: no fija ningún
// identificador de empresa ni de cuenta, y la versión de las condiciones la pone el servidor.
import { problemaDeClave } from "./codigos.ts";

export const TIPOS_CUENTA = [
  { id: "autonomo", nombre: "Autónomo o profesional", ayuda: "Trabajas por tu cuenta, con o sin personas a tu cargo." },
  { id: "equipo", nombre: "Equipo pequeño", ayuda: "Un negocio o una cuadrilla de unas pocas personas." },
  { id: "empresa", nombre: "Empresa u organización", ayuda: "Una sociedad, una cooperativa, una asociación o un servicio público." },
] as const;
export type TipoCuenta = (typeof TIPOS_CUENTA)[number]["id"];

/** Países del mercado con tarifas publicadas primero; el resto abre su cuenta Gratis y contrata cuando haya tarifas. */
export const PAISES = [
  { id: "ES", nombre: "España" }, { id: "PT", nombre: "Portugal" }, { id: "FR", nombre: "Francia" }, { id: "IT", nombre: "Italia" },
  { id: "DE", nombre: "Alemania" }, { id: "IE", nombre: "Irlanda" }, { id: "NL", nombre: "Países Bajos" }, { id: "BE", nombre: "Bélgica" },
  { id: "MX", nombre: "México" }, { id: "CO", nombre: "Colombia" }, { id: "AR", nombre: "Argentina" }, { id: "CL", nombre: "Chile" },
  { id: "PE", nombre: "Perú" }, { id: "US", nombre: "Estados Unidos" },
] as const;

export const ETIQUETA_IDENTIFICADOR: Record<TipoCuenta, string> = {
  autonomo: "NIF o documento fiscal", equipo: "NIF, CIF o documento fiscal", empresa: "CIF o identificador fiscal de la empresa",
};

const RE_CORREO = /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
export const correoValido = (t: string): boolean => t.length <= 254 && RE_CORREO.test(t.trim().toLowerCase());

/** Mismo criterio que el alta por código: la cuenta de quien administra no puede ser más débil. */
export const problemaDeClaveAlta = problemaDeClave;

export const codigoDeSeisCifras = (t: string): string => t.replace(/\D/g, "").slice(0, 6);

export interface DatosEmpresa {
  nombre: string;
  tipo_cuenta: TipoCuenta;
  identificador_fiscal: string;
  pais: string;
  acepta_tos: boolean;
  /** Contrato de encargo del tratamiento: se acepta aparte de las condiciones, porque la empresa es la responsable y OpskrOn su encargada. */
  acepta_encargo: boolean;
}

export type ProblemaEmpresa = "nombre" | "identificador" | "tos" | "encargo" | null;

export function problemaDeEmpresa(d: DatosEmpresa): ProblemaEmpresa {
  const nombre = d.nombre.replace(/^ +| +$/g, "");
  if (nombre.length < 2 || nombre.length > 200 || /[\u0000-\u001F\u007F-\u00A0\u202A-\u202E]/.test(nombre)) return "nombre";
  const id = d.identificador_fiscal.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (id.length < 5 || id.length > 22) return "identificador";
  if (!d.acepta_tos) return "tos";
  if (!d.acepta_encargo) return "encargo";
  return null;
}

export interface RespuestaAltaPublica {
  ok: boolean;
  motivo?: string;
  empresa?: string;
  plan?: string;
  estado_gratis?: string | null;
  ya_creada?: boolean;
}

export async function llamarAltaPublica(token: string, datos: DatosEmpresa, config: { url: string; claveAnonima: string }, f: typeof fetch = fetch): Promise<RespuestaAltaPublica> {
  let r: Response;
  try {
    r = await f(`${config.url.replace(/\/+$/, "")}/functions/v1/alta-publica`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: config.claveAnonima, authorization: `Bearer ${token}` },
      body: JSON.stringify(datos),
    });
  } catch {
    return { ok: false, motivo: "sin_red" };
  }
  const j = (await r.json().catch(() => ({}))) as RespuestaAltaPublica;
  if (!r.ok && j.ok !== false) return { ok: false, motivo: "sin_servicio" };
  return j;
}

export const ERRORES_ALTA: Record<string, string> = {
  sin_red: "Sin conexión. Conéctate para crear tu empresa.",
  sin_sesion: "Tu sesión ha caducado. Vuelve a entrar con el código que te enviamos.",
  sin_servicio: "El alta no está disponible ahora mismo. Inténtalo en unos minutos.",
  correo_sin_verificar: "Falta confirmar tu correo. Escribe el código de seis cifras que te enviamos o abre el enlace del mensaje.",
  nombre_no_valido: "Escribe el nombre de tu empresa o el tuyo (entre 2 y 200 letras, sin caracteres raros).",
  identificador_no_valido: "El identificador fiscal no parece válido: lleva entre 5 y 20 letras o cifras.",
  identificador_obligatorio: "Falta el identificador fiscal.",
  pais_no_valido: "Elige un país de la lista.",
  datos_no_validos: "Revisa los datos: alguno no es válido.",
  tos_sin_aceptar: "Para crear la empresa hay que aceptar las condiciones del servicio.",
  encargo_sin_aceptar: "Para crear la empresa hay que aceptar también el contrato de encargo del tratamiento de datos.",
  cuenta_con_rol: "Esta cuenta ya pertenece a una empresa. Entra desde la pantalla de acceso.",
  identificador_repetido: "Ya hay una empresa con el plan Gratis que usa ese identificador fiscal. Si es la tuya, entra con su cuenta; si no, escríbenos y lo revisamos.",
  demasiados_intentos: "Demasiados intentos desde esta conexión. Espera unos minutos y vuelve a probar.",
  demasiadas_altas: "Se han creado ya varias empresas desde esta conexión hoy. Prueba mañana o escríbenos.",
  servicio_saturado: "Hay muchas altas ahora mismo. Inténtalo dentro de una hora.",
  alta_cerrada: "El alta de empresas nuevas está cerrada temporalmente. Escríbenos y te ayudamos.",
  cuenta_inexistente: "No encontramos tu cuenta. Vuelve a empezar el alta.",
};
export const textoErrorAlta = (motivo?: string): string => ERRORES_ALTA[motivo ?? ""] ?? "No se pudo completar el alta. Inténtalo de nuevo.";

// --- Intención de compra: lo que la persona eligió en el configurador del sitio, para no perderlo entre el alta y el pago --------

export interface IntencionCompra { plan: string; modalidad: string; complementos: string[] }
const CLAVE_INTENCION = "ops:intencion-compra";
const CLAVE_PRIMER_DIA = "ops:primer-dia";
const RE_ID = /^[a-z][a-z0-9_]{1,40}$/;

/** Lee ?plan=&modalidad=&c=a,b de una dirección. Solo acepta identificadores con forma de identificador; el servidor valida los que existen. */
export function leerIntencion(busqueda: string): IntencionCompra | null {
  const p = new URLSearchParams(busqueda);
  const plan = p.get("plan") ?? "";
  if (!RE_ID.test(plan)) return null;
  const modalidad = p.get("modalidad") ?? "";
  const complementos = (p.get("c") ?? "").split(",").map((x) => x.trim()).filter((x) => RE_ID.test(x)).slice(0, 10);
  return { plan, modalidad: RE_ID.test(modalidad) ? modalidad : "", complementos };
}

export function consultaIntencion(i: IntencionCompra): string {
  const p = new URLSearchParams({ plan: i.plan });
  if (i.modalidad) p.set("modalidad", i.modalidad);
  if (i.complementos.length > 0) p.set("c", i.complementos.join(","));
  return p.toString();
}

export function guardarIntencion(i: IntencionCompra | null, almacen: Pick<Storage, "setItem" | "removeItem"> | null = typeof localStorage === "undefined" ? null : localStorage): void {
  try {
    if (!almacen) return;
    if (i) almacen.setItem(CLAVE_INTENCION, consultaIntencion(i));
    else almacen.removeItem(CLAVE_INTENCION);
  } catch { /* sin almacenamiento: se elige de nuevo en Facturación */ }
}

export function leerIntencionGuardada(almacen: Pick<Storage, "getItem"> | null = typeof localStorage === "undefined" ? null : localStorage): IntencionCompra | null {
  try {
    return almacen ? leerIntencion(almacen.getItem(CLAVE_INTENCION) ?? "") : null;
  } catch { return null; }
}

/** Marca que la próxima entrada del administrador recién dado de alta va a la guía del primer día. */
export function marcarPrimerDia(almacen: Pick<Storage, "setItem"> | null = typeof localStorage === "undefined" ? null : localStorage): void {
  try { almacen?.setItem(CLAVE_PRIMER_DIA, "1"); } catch { /* sin almacenamiento */ }
}
export function tomarPrimerDia(almacen: Pick<Storage, "getItem" | "removeItem"> | null = typeof localStorage === "undefined" ? null : localStorage): boolean {
  try {
    if (!almacen || almacen.getItem(CLAVE_PRIMER_DIA) !== "1") return false;
    almacen.removeItem(CLAVE_PRIMER_DIA);
    return true;
  } catch { return false; }
}

// --- Primer día ----------------------------------------------------------------------------------------------------------------

export type IdPaso = "segundo_factor" | "sede" | "personas" | "invitar" | "fichar";
export interface PasoPrimerDia { id: IdPaso; hecho: boolean; cantidad?: number; con_cuenta?: number }
export interface PrimerDia { empresa: string; plan: string; cerrado: boolean; pasos: PasoPrimerDia[] }

export function progreso(p: PrimerDia): { hechos: number; total: number } {
  return { hechos: p.pasos.filter((x) => x.hecho).length, total: p.pasos.length };
}
/** Primer paso pendiente en el orden de la guía, o null si todos están hechos. */
export function siguientePaso(p: PrimerDia): PasoPrimerDia | null {
  return p.pasos.find((x) => !x.hecho) ?? null;
}
