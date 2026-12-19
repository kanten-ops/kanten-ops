// Lógica pura de la interfaz del nivel de grupo: validación del periodo, totales de la vista agregada, importes, rótulos y mensajes de
// error. Sin DOM ni React, para probarla con node:test. Las reglas de privacidad (umbral de tres personas, nada de datos de personas) las
// impone la base; aquí solo se evita pintarlas mal: un dato suprimido nunca se suma ni se muestra como cero.
import { sumarDias } from "../lib/tiempo.ts";
import type { EstadoPertenencia, FilaEmpresa, FilaFacturacion, FilaTotal, MotivoBaja, ResumenEmpresa } from "./tipos.ts";

/** El servidor acepta periodos de 7 a 63 días (entre una fecha y la otra, de 6 a 62 días de diferencia). */
export const MIN_DIAS_PERIODO = 7;
export const MAX_DIAS_PERIODO = 63;
/** El periodo no puede empezar antes de 62 días atrás ni acabar después de mañana. */
export const DIAS_ATRAS_MAX = 62;
/** Debe coincidir con grupo.umbral_privacidad(). Solo sirve para el texto de ayuda: la supresión la decide el servidor. */
export const UMBRAL_PRIVACIDAD = 3;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const esUuid = (s: string): boolean => UUID.test(s.trim());

/** Periodo por defecto: los últimos 30 días hasta hoy, ambos incluidos. */
export const periodoPorDefecto = (hoy: string): { desde: string; hasta: string } => ({ desde: sumarDias(hoy, -29), hasta: hoy });

const dias = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/**
 * Devuelve el texto del problema o null si el periodo vale. Las fechas llegan como «AAAA-MM-DD». Con `hoy` también se comprueba que el
 * periodo no empiece antes de 62 días atrás ni acabe después de mañana, que es lo que rechazaría el servidor.
 */
export function validarPeriodo(desde: string, hasta: string, hoy?: string): string | null {
  if (!FECHA.test(desde) || !FECHA.test(hasta)) return "Indica las dos fechas.";
  if (hasta < desde) return "La fecha final no puede ser anterior a la inicial.";
  const n = dias(desde, hasta) + 1;
  if (n < MIN_DIAS_PERIODO) return `El periodo debe durar al menos ${MIN_DIAS_PERIODO} días.`;
  if (n > MAX_DIAS_PERIODO) return `El periodo no puede pasar de ${MAX_DIAS_PERIODO} días.`;
  if (hoy && FECHA.test(hoy)) {
    if (dias(desde, hoy) > DIAS_ATRAS_MAX) return `El periodo no puede empezar antes de ${DIAS_ATRAS_MAX} días atrás.`;
    if (dias(hoy, hasta) > 1) return "El periodo no puede acabar después de mañana.";
  }
  return null;
}

export const ROTULO_ESTADO: Record<EstadoPertenencia, string> = { pendiente: "Invitación pendiente", activa: "En el grupo", baja: "De baja" };

export const ROTULO_BAJA: Record<MotivoBaja, string> = {
  rechazada: "La empresa rechazó la invitación",
  cancelada_por_grupo: "El grupo canceló la invitación",
  caducada: "La invitación caducó",
  salida_de_la_empresa: "La empresa salió del grupo",
  baja_por_grupo: "El grupo la dio de baja",
};

/** «1.234,50 €» a partir de céntimos y moneda ISO. Una moneda desconocida se escribe con su código. */
export function importe(centimos: number | null, moneda: string | null): string {
  if (centimos === null || moneda === null) return "—";
  try {
    return new Intl.NumberFormat("es-ES", { style: "currency", currency: moneda.toUpperCase() }).format(centimos / 100);
  } catch {
    return `${(centimos / 100).toFixed(2).replace(".", ",")} ${moneda.toUpperCase()}`;
  }
}

/** «12,5 h». Un dato suprimido (null) no es cero: se escribe como reservado. */
export const horasTexto = (h: number | null): string => (h === null ? "Reservado" : `${h.toLocaleString("es-ES", { maximumFractionDigits: 1 })} h`);

export const sumaPorTipo = (m: Record<string, number> | null): number => (m ? Object.values(m).reduce((a, n) => a + n, 0) : 0);

/** Une varios «tipo → n» sumando por tipo. Los suprimidos (null) no aportan. */
export function unirPorTipo(listas: readonly (Record<string, number> | null)[]): { tipo: string; n: number }[] {
  const acc = new Map<string, number>();
  for (const l of listas) if (l) for (const [t, n] of Object.entries(l)) acc.set(t, (acc.get(t) ?? 0) + n);
  return [...acc].map(([tipo, n]) => ({ tipo, n })).sort((a, b) => b.n - a.n || a.tipo.localeCompare(b.tipo));
}

export interface TotalesGrupo {
  empresas: number;
  trabajadores: number;
  /** Suma de las empresas que no tienen los datos suprimidos. */
  horas: number;
  incidencias: number;
  alertas: number;
  incidenciasPorTipo: { tipo: string; n: number }[];
  alertasPorTipo: { tipo: string; n: number }[];
  /** Empresas cuyas horas, incidencias y alertas no se suman por tener pocas personas. */
  suprimidas: number;
  /** Módulos activos en alguna empresa, con cuántas empresas lo tienen. */
  modulos: { modulo: string; empresas: number }[];
}

export function totalesGrupo(filas: readonly ResumenEmpresa[]): TotalesGrupo {
  const visibles = filas.filter((f) => !f.datos_suprimidos);
  const incidenciasPorTipo = unirPorTipo(visibles.map((f) => f.incidencias_abiertas));
  const alertasPorTipo = unirPorTipo(visibles.map((f) => f.alertas_abiertas));
  const mod = new Map<string, number>();
  for (const f of filas) for (const m of f.modulos_activos) mod.set(m, (mod.get(m) ?? 0) + 1);
  return {
    empresas: filas.length,
    trabajadores: filas.reduce((a, f) => a + f.trabajadores_activos, 0),
    horas: Math.round(visibles.reduce((a, f) => a + (f.horas_fichadas ?? 0), 0) * 100) / 100,
    incidencias: incidenciasPorTipo.reduce((a, x) => a + x.n, 0),
    alertas: alertasPorTipo.reduce((a, x) => a + x.n, 0),
    incidenciasPorTipo, alertasPorTipo,
    suprimidas: filas.length - visibles.length,
    modulos: [...mod].map(([modulo, empresas]) => ({ modulo, empresas })).sort((a, b) => b.empresas - a.empresas || a.modulo.localeCompare(b.modulo)),
  };
}

/** Totales de facturación por moneda y modalidad, a partir de las filas por empresa, para contrastarlos con los que da el servidor. */
export function totalesDeFilas(filas: readonly FilaFacturacion[]): FilaTotal[] {
  const acc = new Map<string, FilaTotal>();
  for (const f of filas) {
    if (f.total_periodo_centimos === null || !f.moneda || !f.modalidad) continue;
    if (!f.estado_suscripcion || !["active", "trialing", "past_due"].includes(f.estado_suscripcion)) continue;
    const k = `${f.moneda}|${f.modalidad}`;
    const t = acc.get(k) ?? { moneda: f.moneda, modalidad: f.modalidad, empresas: 0, total_centimos: 0 };
    t.empresas += 1;
    t.total_centimos += f.total_periodo_centimos;
    acc.set(k, t);
  }
  return [...acc.values()].sort((a, b) => a.moneda.localeCompare(b.moneda) || a.modalidad.localeCompare(b.modalidad));
}

/** Empresas según el estado de su pertenencia: las activas primero, luego las pendientes y al final las bajas más recientes. */
export function ordenarPertenencias(filas: readonly FilaEmpresa[]): FilaEmpresa[] {
  const peso: Record<EstadoPertenencia, number> = { activa: 0, pendiente: 1, baja: 2 };
  return [...filas].sort((a, b) => peso[a.estado] - peso[b.estado] || (b.baja_en ?? b.invitada_en).localeCompare(a.baja_en ?? a.invitada_en));
}

/** Días enteros que faltan para que caduque una invitación (0 si ya pasó). */
export function diasParaCaducar(caduca: string, ahora: number): number {
  return Math.max(0, Math.ceil((Date.parse(caduca) - ahora) / 86_400_000));
}

/** Lo que el servidor contesta a un error del grupo, en una frase que una persona entienda. */
const DETALLES: Record<string, string> = {
  modulo_no_contratado: "El módulo de grupo no está contratado en la empresa fundadora.",
  cuenta_con_grupo: "Esa cuenta ya administra un grupo.",
  empresa_en_grupo: "La empresa ya pertenece a un grupo. Para unirse a otro debe salir antes del actual.",
  invitacion_pendiente: "Ya hay una invitación pendiente para esa empresa.",
  invitacion_rechazada_reciente: "Esa empresa rechazó una invitación de este grupo hace menos de 30 días. Podrás volver a invitarla pasado ese plazo.",
  limite_invitaciones: "Hay demasiadas invitaciones pendientes: cancela alguna antes de enviar otra.",
  limite_administradores: "Un grupo admite hasta 10 administradores.",
  ultimo_administrador: "No se puede retirar al último administrador del grupo.",
  invitacion_caducada: "La invitación ha caducado. Pide al grupo que envíe otra.",
  consentimiento_requerido: "Hay que aceptar la versión vigente del texto de consentimiento. Recarga la pantalla y vuelve a intentarlo.",
  limite_consultas: "Se hicieron demasiadas consultas en la última hora. Espera un poco antes de actualizar otra vez.",
};
export function mensajeGrupo(codigo: string | null, detalle: string | null, mensaje: string): string {
  if (detalle && DETALLES[detalle]) return DETALLES[detalle]!;
  if (codigo === "42501") return "Esta acción es solo para el administrador, con segundo factor.";
  return mensaje;
}

/** Quién puede crear un grupo: el administrador de la empresa con segundo factor y el módulo contratado. */
export function puedeCrearGrupo(p: { rol: string; mfa: boolean; modulos: readonly string[] }): boolean {
  return p.rol === "admin_tenant" && p.mfa && p.modulos.includes("grupo");
}
/** Quién puede aceptar, rechazar o salir: el administrador de la empresa con segundo factor. */
export const puedeActuarComoEmpresa = (p: { rol: string; mfa: boolean }): boolean => p.rol === "admin_tenant" && p.mfa;

/** Empresa en foco del selector: la guardada si sigue en el grupo; si no, la primera; sin empresas, ninguna. */
export function empresaEnFoco(guardada: string | null, filas: readonly { tenant_id: string }[]): string | null {
  if (guardada && filas.some((f) => f.tenant_id === guardada)) return guardada;
  return filas[0]?.tenant_id ?? null;
}

/** Filas del detalle de una empresa: lo que el grupo sabe de ella, unido por empresa. */
export function detalleEmpresa(tenantId: string | null, resumen: readonly ResumenEmpresa[], facturas: readonly FilaFacturacion[]): { resumen: ResumenEmpresa | null; factura: FilaFacturacion | null } {
  if (!tenantId) return { resumen: null, factura: null };
  return { resumen: resumen.find((r) => r.tenant_id === tenantId) ?? null, factura: facturas.find((f) => f.tenant_id === tenantId) ?? null };
}

// ---- Auditoría del grupo -------------------------------------------------------------------------------------------------------

export const ROTULO_ACCION_GRUPO: Record<string, string> = {
  crear_organizacion: "Se creó la organización", invitar_empresa: "Se invitó a una empresa", cancelar_invitacion: "Se canceló una invitación",
  aceptar_invitacion: "Una empresa aceptó la invitación", rechazar_invitacion: "Una empresa rechazó la invitación", salir_del_grupo: "Una empresa salió del grupo",
  baja_por_grupo: "El grupo dio de baja a una empresa", invitar_administrador: "Se invitó a un administrador", anadir_administrador: "Un administrador aceptó la invitación",
  rechazar_administrador: "Una cuenta rechazó ser administradora", cancelar_invitacion_administrador: "Se canceló la invitación a un administrador", retirar_administrador: "Se retiró a un administrador", consulta_agregada: "Consulta de cifras agregadas",
};
export const rotuloAccionGrupo = (a: string): string => ROTULO_ACCION_GRUPO[a] ?? a;

export const ROTULO_FUNCION_GRUPO: Record<string, string> = {
  resumen_empresas: "el resumen por empresa", facturacion_consolidada: "la facturación de cada empresa", facturacion_totales: "los totales de facturación",
};
export const rotuloFuncionGrupo = (f: string | null): string => (f ? ROTULO_FUNCION_GRUPO[f] ?? f : "cifras agregadas");

/** Una fila de «lo que el grupo consultó sobre tu empresa» en una frase. */
export function frasePorConsulta(c: { organizacion: string; funcion: string | null; desde: string | null; hasta: string | null }): string {
  const periodo = c.desde && c.hasta ? ` del ${fechaCorta(c.desde)} al ${fechaCorta(c.hasta)}` : "";
  return `${c.organizacion} consultó ${rotuloFuncionGrupo(c.funcion)}${periodo}.`;
}
function fechaCorta(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Resultado de verificar la cadena de hashes del grupo, en una frase. Una cadena rota se dice con la primera fila afectada. */
export function textoVerificacion(v: { ok: boolean; filas_verificadas: number; primera_rota: number | null }): string {
  if (v.ok) return v.filas_verificadas === 0 ? "Cadena de auditoría verificada: todavía no hay filas." : `Cadena de auditoría verificada: ${v.filas_verificadas} ${v.filas_verificadas === 1 ? "fila coherente" : "filas coherentes"} de principio a fin.`;
  return `La cadena de auditoría no es coherente a partir de la fila ${v.primera_rota ?? "desconocida"}. Se verificaron ${v.filas_verificadas} filas antes de ese punto.`;
}

/** Paginación de la auditoría: número de páginas y filas que muestra la página (desde 1). */
export function paginasDe(total: number, tamano: number): number { return Math.max(1, Math.ceil(total / tamano)); }
export function rangoDePagina(pagina: number, tamano: number, total: number): { desde: number; hasta: number } {
  if (total <= 0) return { desde: 0, hasta: 0 };
  const desde = (pagina - 1) * tamano + 1;
  return { desde, hasta: Math.min(total, pagina * tamano) };
}

/** Detalle de una fila de auditoría en texto corto: solo los campos que explican la fila, nunca un volcado. */
export function detalleAuditoria(accion: string, d: Record<string, unknown> | null): string {
  if (!d) return "";
  const t = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : null);
  if (accion === "consulta_agregada") return frasePorConsulta({ organizacion: "El grupo", funcion: t("funcion"), desde: t("desde"), hasta: t("hasta") });
  if (accion === "crear_organizacion") return t("nombre") ?? "";
  if (accion === "aceptar_invitacion" || accion === "anadir_administrador") return t("consentimiento") ? `Consentimiento ${t("consentimiento")}` : "";
  return "";
}

// ---- Cuenta que solo tiene una invitación de administrador ------------------------------------------------------------------------

/**
 * ¿Tiene sentido pedir las invitaciones de administrador de esta sesión? Las contesta el servidor a cualquier cuenta con segundo factor, de
 * empresa o no; sin él la base contesta 42501, y la pantalla no lo intenta.
 */
export const puedeVerInvitacionesAdministrador = (p: { rol: string; mfa: boolean }): boolean => p.mfa && p.rol !== "superadmin";

/** Una invitación de administrador pendiente se puede cancelar si el servidor dio su identificador (solo lo da a su propio grupo). */
export const esCancelable = (a: { estado: string; invitacion_id: string | null }): boolean => a.estado === "invitado" && !!a.invitacion_id;
