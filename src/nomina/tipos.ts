// Tipos de lo que devuelve el esquema api de nómina y hojas de horas
// (supabase/migrations/20261225000100_nomina_y_firma.sql). Copia a mano, sin generador de tipos.

export type EstadoPeriodo = "abierto" | "cerrado";

export interface PeriodoNomina {
  id: string;
  desde: string;
  hasta: string;
  etiqueta: string;
  estado: EstadoPeriodo;
  cierres: number;
  creado_en: string;
}

export interface ConfigNomina {
  jornada_ordinaria_min_dia: number;
  extra_modo: "diaria" | "semanal";
  jornada_semanal_min: number;
  noche_desde: string;
  noche_hasta: string;
  domingos_festivos: boolean;
  recargo_nocturno_pct: number;
  recargo_festivo_pct: number;
  recargo_extra_pct: number;
  tolerancia_retraso_min: number;
  tolerancia_salida_min: number;
  retraso_computa: "total" | "exceso";
  descuento_retraso: "ninguno" | "proporcional";
  descuento_redondeo_min: number;
  descuento_salida_anticipada: boolean;
  compensacion_extra_defecto: "pagar" | "recuperar" | "decidir";
  cierre_exige_resolver: boolean;
  ficha_obligatorios: string[];
  gestoria_destinatario: string | null;
  gestoria_asunto: string;
  gestoria_cuerpo: string;
  firma_recordatorio_cada_dias: number;
  firma_recordatorio_max: number;
  firma_jornada_defecto: "horas" | "dias";
}

export interface VariablesLinea {
  version: number;
  desde: string;
  hasta: string;
  ficha: { codigo_empleado: string | null; centro_coste: string | null; tipo_jornada: "horas" | "dias" };
  minutos: {
    trabajados: number; ordinarios: number; extra: number; nocturnos: number; festivos: number;
    extra_pagar: number; extra_recuperar: number;
  };
  dias_trabajados: number;
  retraso_min: number;
  descuento_retraso_min: number;
  salida_anticipada_min: number;
  descuento_salida_min: number;
  turnos_sin_fichaje: number;
  ausencias: Record<string, number>;
  plus: Record<string, { cantidad: number; unidad: string }>;
  recargos: Record<string, { nombre: string; minutos: number; porcentaje: number }>;
  recargo_pct: { nocturno: number; festivo: number; extra: number };
  minutos_equivalentes_recargo: number;
  compensacion?: { modo: "pagar" | "recuperar"; automatica: boolean; pendiente: boolean };
}

export interface LineaInforme {
  worker_ref: string;
  sede_id: string | null;
  sede: string | null;
  nombre: string | null;
  variables: VariablesLinea;
}

export interface InformeNomina {
  periodo: { id: string; desde: string; hasta: string; etiqueta: string; estado: EstadoPeriodo };
  congelado: boolean;
  provisional: boolean;
  cierre: { id: string; version: number; cerrado_en: string; hash: string; forzado: boolean; advertencias: Pendiente[] } | null;
  config: Partial<ConfigNomina>;
  lineas: LineaInforme[];
}

export type TipoPendiente =
  | "ficha_incompleta" | "jornada_por_resolver" | "turno_sin_fichaje" | "compensacion_sin_decidir"
  | "correccion_pendiente" | "ausencia_pendiente" | "hoja_sin_firmar";

export interface Pendiente {
  tipo: TipoPendiente;
  severidad: "bloquea" | "aviso";
  worker_ref: string;
  fecha?: string;
  detalle?: Record<string, unknown>;
  ayuda: string;
}

export interface Validacion { n: number; bloquean: number; avisos: number; issues: Pendiente[] }

export type FormatoCantidad = "horas_decimal" | "horas_hhmm" | "minutos" | "numero";

export interface ColumnaFija { campo: string; titulo: string }
export interface Concepto { campo: string; titulo: string; codigo?: string; formato?: FormatoCantidad }

export interface PerfilExport {
  id: string;
  nombre: string;
  plantilla_origen: "generico" | "a3innuva" | "a3nom" | "sage" | "contasol" | "otro";
  formato: "xlsx" | "csv" | "ambos";
  separador: "," | ";" | "\t" | "|";
  decimal_sep: "," | ".";
  codificacion: "utf-8" | "utf-8-bom";
  con_cabecera: boolean;
  filas: "por_empleado" | "por_concepto";
  columnas_fijas: ColumnaFija[];
  conceptos: Concepto[];
  titulos_largo: { concepto?: string; descripcion?: string; cantidad?: string };
  verificado: boolean;
  notas: string | null;
  activo: boolean;
}

export interface Festivo { id: string; sede_id: string | null; fecha: string; nombre: string; tipo: "dia" | "manana" | "tarde"; ambito: string }
export interface ReglaRecargo {
  id: string; nombre: string; codigo: string; hora_desde: string | null; hora_hasta: string | null;
  dias_semana: number[]; solo_festivo: boolean; porcentaje: number; activa: boolean;
}
export interface FichaNomina {
  worker_ref: string; sede_id: string | null; estado: string; nombre: string | null;
  codigo_empleado: string | null; centro_coste: string | null; tipo_jornada: "horas" | "dias"; jornada_min_dia: number | null;
}
export interface PlusNomina {
  id: string; worker_ref: string; nombre: string | null; concepto: string; descripcion: string | null;
  cantidad: number; unidad: string; fecha: string; anulado: boolean;
}
export interface EnvioGestoria {
  id: string; periodo_id: string; perfil_nombre: string; formato: string; destinatario: string | null;
  archivo_nombre: string; archivo_sha256: string; n_filas: number; provisional: boolean; en: string;
}
export interface SaldoBolsa { worker_ref: string; nombre: string | null; minutos: number }

export type EstadoHoja = "borrador" | "enviada" | "vista" | "firmada" | "rechazada" | "anulada";

export interface FilaHoja {
  id: string; worker_ref: string; sede_id: string | null; desde: string; hasta: string;
  periodicidad: "semana" | "mes" | "libre"; modo_jornada: "horas" | "dias"; estado: EstadoHoja;
  motivo: string | null; destinatario_correo: string | null; creada_en: string; enviada_en: string | null;
  vista_en: string | null; firmada_en: string | null; hash_contenido: string; nombre: string | null;
  minutos: number | null; dias_trabajados: number | null; recordatorios_enviados: number; recordatorios_pendientes: number;
}

export interface DiaHoja {
  fecha: string; dia_semana: number; festivo: boolean; ausencia: string | null; minutos: number; presente: boolean;
  entrada?: string; salida?: string;
}

export interface ContenidoHoja {
  version: number;
  empresa: string;
  trabajador: { worker_ref: string; nombre: string | null; codigo_empleado: string | null };
  sede: string | null;
  zona_horaria: string;
  periodo: { desde: string; hasta: string };
  modo_jornada: "horas" | "dias";
  dias: DiaHoja[];
  totales: { minutos: number; extra_min: number; dias_trabajados: number; ausencias: Record<string, number> };
}

export interface HojaCompleta {
  id: string; worker_ref: string; sede_id: string | null; desde: string; hasta: string;
  periodicidad: "semana" | "mes" | "libre"; modo_jornada: "horas" | "dias"; estado: EstadoHoja; motivo: string | null;
  creada_en: string; enviada_en: string | null; vista_en: string | null; firmada_en: string | null;
  hash_contenido: string; contenido: ContenidoHoja; es_trabajador: boolean;
  firma: null | {
    png_base64: string; firma_sha256: string; declaracion: string; firmada_en: string; hash_firma: string;
    sello: { auditoria_seq: number; hash: string; en: string };
  };
  eventos: { tipo: string; en: string; detalle: Record<string, unknown> }[];
  recordatorios: { n: number; programado_para: string; estado: "pendiente" | "encolado" | "cancelado" }[];
}

export interface VerificacionHoja {
  firmada: boolean; contenido_ok: boolean; firma_ok?: boolean; sello_ok?: boolean; cadena_ok?: boolean; ok: boolean;
  sello?: { auditoria_seq: number; registrado_en: string; hash: string }; hash_contenido?: string;
}
