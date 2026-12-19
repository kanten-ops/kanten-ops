// Textos de nómina y de hojas de horas en castellano.
import type { EstadoDocumento, EstadoHoja, TipoDocumento, TipoPendiente } from "./tipos.ts";

export const ETIQUETA_PENDIENTE: Record<TipoPendiente, string> = {
  ficha_incompleta: "Ficha de nómina incompleta",
  jornada_por_resolver: "Jornada por resolver",
  turno_sin_fichaje: "Turno sin fichaje",
  compensacion_sin_decidir: "Horas extra sin decidir",
  correccion_pendiente: "Corrección de fichaje pendiente",
  ausencia_pendiente: "Ausencia pendiente de decidir",
  hoja_sin_firmar: "Hoja de horas sin firmar",
};

/** Dónde se arregla cada pendiente dentro de la aplicación. */
export const ENLACE_PENDIENTE: Partial<Record<TipoPendiente, { href: string; texto: string }>> = {
  ficha_incompleta: { href: "/consola/nomina/ajustes#fichas", texto: "Ir a Fichas" },
  correccion_pendiente: { href: "/consola/solicitudes", texto: "Ir a Solicitudes" },
  ausencia_pendiente: { href: "/consola/solicitudes", texto: "Ir a Solicitudes" },
  hoja_sin_firmar: { href: "/consola/hojas", texto: "Ir a Hojas de horas" },
};

export const ESTADO_HOJA: Record<EstadoHoja, { texto: string; clase: string }> = {
  borrador: { texto: "Borrador", clase: "neutra" },
  enviada: { texto: "Enviada", clase: "info" },
  vista: { texto: "Vista", clase: "info" },
  firmada: { texto: "Firmada", clase: "" },
  rechazada: { texto: "Rechazada", clase: "error" },
  anulada: { texto: "Anulada", clase: "neutra" },
};

export const CAMPOS_CONCEPTO: { campo: string; titulo: string; unidad: "min" | "num" }[] = [
  { campo: "trabajadas", titulo: "Horas trabajadas", unidad: "min" },
  { campo: "ordinarias", titulo: "Horas ordinarias", unidad: "min" },
  { campo: "extra", titulo: "Horas extra", unidad: "min" },
  { campo: "extra_pagar", titulo: "Horas extra a pagar", unidad: "min" },
  { campo: "extra_recuperar", titulo: "Horas extra a recuperar", unidad: "min" },
  { campo: "nocturnas", titulo: "Horas nocturnas", unidad: "min" },
  { campo: "festivas", titulo: "Horas festivas", unidad: "min" },
  { campo: "dias_trabajados", titulo: "Días trabajados", unidad: "num" },
  { campo: "retraso_min", titulo: "Retraso", unidad: "min" },
  { campo: "descuento_retraso_min", titulo: "Descuento por retraso", unidad: "min" },
  { campo: "salida_anticipada_min", titulo: "Salida anticipada", unidad: "min" },
  { campo: "descuento_salida_min", titulo: "Descuento por salida anticipada", unidad: "min" },
  { campo: "turnos_sin_fichaje", titulo: "Turnos sin fichaje", unidad: "num" },
  { campo: "equivalentes_recargo", titulo: "Equivalente de recargos", unidad: "min" },
];

export const CAMPOS_FIJOS: { campo: string; titulo: string }[] = [
  { campo: "codigo_empleado", titulo: "Código de empleado" },
  { campo: "nombre", titulo: "Nombre" },
  { campo: "centro_coste", titulo: "Centro de coste" },
  { campo: "sede", titulo: "Sede" },
  { campo: "worker_ref", titulo: "Referencia interna" },
  { campo: "periodo", titulo: "Periodo (etiqueta)" },
  { campo: "periodo_desde", titulo: "Periodo, desde" },
  { campo: "periodo_hasta", titulo: "Periodo, hasta" },
  { campo: "periodo_anio", titulo: "Periodo, año" },
  { campo: "periodo_mes", titulo: "Periodo, mes" },
];

export const ORIGEN_PERFIL: Record<string, string> = {
  generico: "Genérico", a3innuva: "a3innuva Nómina", a3nom: "A3Nom", sage: "Sage", contasol: "ContaSol", nominasol: "NominaSOL",
  holded: "Holded", factorial: "Factorial", sesame: "Sesame", plantilla_gestoria: "Plantilla de la gestoría", otro: "Otro",
};

/** Minutos como «8 h 05 min». */
export function horasMin(min: number): string {
  const m = Math.round(min);
  if (m === 0) return "0 h";
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")} min` : ""}`;
}

export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export const ESTADO_DOC: Record<EstadoDocumento, { texto: string; clase: string }> = {
  publicado: { texto: "Publicado", clase: "info" },
  pendiente_firma: { texto: "Pendiente de firma", clase: "aviso" },
  firmado: { texto: "Firmado", clase: "" },
  rechazado: { texto: "Rechazado", clase: "error" },
  anulado: { texto: "Anulado", clase: "neutra" },
};
export const TIPO_DOC: Record<TipoDocumento, string> = { nomina: "Nómina", contrato: "Contrato", anexo: "Anexo", certificado: "Certificado", comunicado: "Comunicado", otro: "Otro" };
