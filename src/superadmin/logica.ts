// Lógica pura de la consola del superadministrador: lista de empresas con su estado, validación del alta, estado de una sesión de
// soporte y rótulos de la auditoría. Sin DOM ni React, para probarla con node:test. Nada de esto da acceso a datos de una empresa:
// la lista solo lleva nombre, sedes y plan, y los datos de soporte solo se piden si hay una sesión abierta (y el servidor lo vuelve a
// comprobar en cada llamada).
import type { BusquedaCuenta, DatosAlta, EmpresaLista, EstadoEmpresa, EstadoSesion, FilaEmpresaPlan, SesionSoporte } from "./tipos.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const esUuid = (s: string): boolean => UUID.test(s.trim());

export const ROTULO_ESTADO_EMPRESA: Record<EstadoEmpresa, string> = {
  activa: "Activa", prueba: "En prueba", durmiente: "Durmiente", lista_espera: "En lista de espera", de_pago: "De pago", sin_datos: "Sin datos de plan",
};
export const ROTULO_MOTIVO: Record<string, string> = {
  identificador_duplicado: "Identificador fiscal repetido", inactividad: "Sin actividad", limite: "Límite de empresas Gratis", conversion: "Pasó a un plan de pago",
};

const ESTADOS: readonly EstadoEmpresa[] = ["activa", "prueba", "durmiente", "lista_espera", "de_pago", "sin_datos"];

/**
 * Pasa la respuesta de api.plataforma_empresas_plan a la lista de la pantalla, por nombre. Un estado que esta pantalla no conoce no se hace
 * pasar por uno conocido: se muestra como «Sin datos de plan».
 */
export function listaDePlan(filas: readonly FilaEmpresaPlan[]): EmpresaLista[] {
  return filas.map((f): EmpresaLista => ({
    id: f.tenant_id, nombre: f.nombre, sedes: f.sedes, plan: f.plan, modalidad: f.modalidad,
    estado: ESTADOS.includes(f.estado) ? f.estado : "sin_datos", motivo: f.motivo, estadoSuscripcion: f.estado_suscripcion,
    ultimaActividad: f.ultima_actividad, trabajadores: f.trabajadores, pais: f.pais,
  })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || a.id.localeCompare(b.id));
}

export function contarPorEstado(filas: readonly EmpresaLista[]): Record<EstadoEmpresa, number> {
  const r: Record<EstadoEmpresa, number> = { activa: 0, prueba: 0, durmiente: 0, lista_espera: 0, de_pago: 0, sin_datos: 0 };
  for (const f of filas) r[f.estado] += 1;
  return r;
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function filtrarEmpresas(filas: readonly EmpresaLista[], texto: string, estado: EstadoEmpresa | ""): EmpresaLista[] {
  const t = sinTildes(texto);
  return filas.filter((f) => (!estado || f.estado === estado) && (!t || sinTildes(f.nombre).includes(t) || f.id.toLowerCase().includes(t)));
}

/** Problemas del formulario de alta, por campo. Refleja las comprobaciones del servidor para avisar antes; el servidor las repite. */
export function validarAlta(d: DatosAlta): Partial<Record<keyof DatosAlta, string>> {
  const e: Partial<Record<keyof DatosAlta, string>> = {};
  const n = d.nombre.trim();
  if (n.length < 1 || n.length > 200) e.nombre = "El nombre debe tener entre 1 y 200 caracteres.";
  if (!esUuid(d.admin)) e.admin = "Indica el identificador de la cuenta del administrador: 36 caracteres con guiones.";
  const t = d.versionTos.trim();
  if (t.length < 1 || t.length > 50) e.versionTos = "Indica la versión de las condiciones aceptadas (hasta 50 caracteres).";
  const r = d.referencia.trim();
  if (r.length < 3 || r.length > 200) e.referencia = "La referencia del contrato o pedido debe tener entre 3 y 200 caracteres.";
  if (!/^[A-Z0-9]{5,20}$/.test(d.identificadorFiscal.toUpperCase().replace(/[^A-Z0-9]/g, ""))) e.identificadorFiscal = "El identificador fiscal debe tener entre 5 y 20 letras o cifras.";
  if (!/^[A-Z]{2}$/.test(d.pais)) e.pais = "El país son dos letras en mayúsculas, por ejemplo ES.";
  return e;
}

const DETALLES: Record<string, string> = {
  referencia_de_alta_repetida: "Ya hay una empresa dada de alta con esa referencia. Una referencia sirve para una sola empresa.",
  cuenta_con_rol: "Esa cuenta ya tiene un rol en otra empresa. Cada administrador inicial necesita una cuenta libre.",
  identificador_fiscal_repetido: "Ya hay una empresa en el plan Gratis con ese identificador fiscal.",
  limite_busquedas: "Se hicieron demasiadas búsquedas de cuenta en la última hora. Prueba más tarde.",
  soporte_no_abierto: "La sesión de soporte no está abierta: caducó, la cerraron o no es tuya.",
  consentimiento_del_cliente: "La sesión de soporte la abre el administrador de la empresa, con segundo factor. La plataforma no se la abre a sí misma.",
  duracion_no_valida: "Una sesión de soporte dura de 1 a 8 horas.",
  agente_no_valido: "Ese agente ya no es un agente de soporte de la plataforma.",
  limite_sesiones: "La empresa ya abrió 20 sesiones de soporte en 24 horas. Espera antes de abrir otra.",
  limite_cambios_agente: "Se cambió demasiadas veces tu registro de agente en la última hora. Espera un poco antes de otro cambio.",
};
export function mensajePlataforma(codigo: string | null, detalle: string | null, mensaje: string): string {
  if (detalle && DETALLES[detalle]) return DETALLES[detalle]!;
  if (codigo === "42501") return "Esta acción es solo del superadministrador de plataforma, con segundo factor.";
  return mensaje;
}

/** Estado de una sesión de soporte en un instante. Una sesión cerrada antes de tiempo ya no da acceso aunque no haya caducado. */
/** La hora de la pantalla se refresca cada 30 s y va por detrás del reloj del servidor: una sesión recién abierta no es «futura». */
export const TOLERANCIA_RELOJ_MS = 30_000;
export function estadoSesion(s: Pick<SesionSoporte, "inicio" | "fin" | "cerrada_en">, ahora: number): EstadoSesion {
  if (s.cerrada_en) return "cerrada";
  if (ahora + TOLERANCIA_RELOJ_MS < Date.parse(s.inicio)) return "futura";
  if (ahora >= Date.parse(s.fin)) return "caducada";
  return "abierta";
}
export const ROTULO_SESION: Record<EstadoSesion, string> = { abierta: "Abierta", caducada: "Caducada", cerrada: "Cerrada", futura: "Aún no empieza" };

/** Solo con la sesión abierta y siendo el agente se piden datos de la empresa. Sin sesión no hay ni petición. */
export const puedePedirDatos = (s: SesionSoporte, ahora: number): boolean => s.agente_soy_yo && estadoSesion(s, ahora) === "abierta";

/** Minutos que le quedan a una sesión abierta (0 si no lo está). */
export function minutosRestantes(s: Pick<SesionSoporte, "inicio" | "fin" | "cerrada_en">, ahora: number): number {
  return estadoSesion(s, ahora) === "abierta" ? Math.max(0, Math.ceil((Date.parse(s.fin) - ahora) / 60_000)) : 0;
}

/** Sesiones abiertas primero, luego las más recientes. */
export function ordenarSesiones(filas: readonly SesionSoporte[], ahora: number): SesionSoporte[] {
  const peso = (s: SesionSoporte) => (estadoSesion(s, ahora) === "abierta" ? 0 : 1);
  return [...filas].sort((a, b) => peso(a) - peso(b) || b.inicio.localeCompare(a.inicio));
}

export const ROTULO_ACCION: Record<string, string> = {
  "plataforma.alta_cliente": "Alta de empresa", "plataforma.activar_modulo": "Módulo activado", "plataforma.desactivar_modulo": "Módulo desactivado",
  "plataforma.migrar_modulos": "Módulos migrados", "plataforma.fijar_modulo": "Módulo activado o desactivado", "plataforma.importar": "Importación de personas",
  "soporte.abrir": "Sesión de soporte abierta", "soporte.cerrar": "Sesión de soporte cerrada", "soporte.leer": "Lectura con sesión de soporte",
};
export const rotuloAccion = (a: string): string => ROTULO_ACCION[a] ?? a;

/** Fecha y hora cortas en la zona de Madrid. */
export const cuando = (iso: string): string => new Date(iso).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" });

/** Lo que dice la pantalla del alta tras buscar una cuenta por su correo. Nunca repite el correo ni da datos de la cuenta. */
export function textoBusquedaCuenta(b: BusquedaCuenta): { tipo: "ok" | "aviso" | "info"; texto: string } {
  if (!b.existe) return { tipo: "info", texto: "No hay ninguna cuenta con ese correo. La persona debe crear su cuenta antes del alta." };
  if (b.tiene_rol) return { tipo: "aviso", texto: "La cuenta existe pero ya tiene un rol en una empresa. Cada administrador inicial necesita una cuenta libre." };
  if (b.confirmada === false) return { tipo: "aviso", texto: "La cuenta existe y está libre, pero todavía no confirmó su correo. Su identificador se ha rellenado; conviene que lo confirme antes del alta." };
  return { tipo: "ok", texto: "La cuenta existe y está libre para el alta. Su identificador se ha rellenado en el formulario." };
}

/** Formato de un correo suficiente para no gastar una búsqueda con texto que no lo es. El servidor lo vuelve a validar. */
export const correoPlausible = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

/** Paginación de la auditoría de plataforma: el servidor devuelve filas sueltas, de modo que hay otra página si la última vino llena. */
export const hayMasFilas = (recibidas: number, tamano: number): boolean => recibidas >= tamano;

// ---- Registro del agente de soporte --------------------------------------------------------------------------------------------------
export const NOMBRE_AGENTE_MIN = 2;
export const NOMBRE_AGENTE_MAX = 60;
/** Los mismos caracteres que rechaza el servidor (plataforma.texto_limpio): controles, espacios raros y marcas invisibles. */
const RARO = /[\u0000-\u001F\u007F-\u00A0\u00AD\u061C\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u3000\uFEFF\uFFF9-\uFFFB]/;
/** Problema del nombre visible del agente, o null si vale. El servidor repite la comprobación. */
export function validarNombreAgente(nombre: string): string | null {
  const v = nombre.replace(/^ +| +$/g, "");
  if (v.length < NOMBRE_AGENTE_MIN || v.length > NOMBRE_AGENTE_MAX || RARO.test(v)) return `El nombre visible debe tener de ${NOMBRE_AGENTE_MIN} a ${NOMBRE_AGENTE_MAX} caracteres, en una sola línea.`;
  return null;
}
