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

/** Orígenes de perfil. `plantilla_gestoria` es el de un formato copiado de un archivo de ejemplo que entregó la gestoría. */
export type OrigenPerfil =
  | "generico" | "a3innuva" | "a3nom" | "sage" | "contasol" | "nominasol" | "holded" | "factorial" | "sesame" | "plantilla_gestoria" | "otro";
export type FormatoFechaPerfil = "iso" | "dd/mm/yyyy" | "dd-mm-yyyy" | "ddmmyyyy" | "yyyymmdd";

/**
 * Columna de una plantilla de columnas (migración 20270135000100). Cuando el perfil la trae, manda sobre `columnas_fijas` y el orden
 * por defecto: la salida sigue exactamente el orden de la plantilla.
 *  - fija: dato de identificación o de periodo (`codigo_empleado`, `nombre`, `centro_coste`, `sede`, `worker_ref`, `periodo`,
 *    `periodo_desde`, `periodo_hasta`, `periodo_anio`, `periodo_mes`).
 *  - const: texto fijo en todas las filas (por ejemplo el código de empresa que da la gestoría).
 *  - concepto: valor de una variable, en disposición «por_empleado» (una columna por concepto).
 *  - largo: en disposición «por_concepto», el código, la descripción o la cantidad del concepto de la fila.
 */
export type ColumnaPlantilla =
  | { tipo: "fija"; campo: string; titulo: string }
  | { tipo: "const"; valor: string; titulo: string }
  | { tipo: "concepto"; campo: string; titulo: string; formato?: FormatoCantidad }
  | { tipo: "largo"; campo: "codigo" | "descripcion" | "cantidad"; titulo: string; formato?: FormatoCantidad };

export interface PerfilExport {
  id: string;
  nombre: string;
  plantilla_origen: OrigenPerfil;
  formato: "xlsx" | "csv" | "ambos";
  separador: "," | ";" | "\t" | "|";
  decimal_sep: "," | ".";
  codificacion: "utf-8" | "utf-8-bom" | "latin1";
  con_cabecera: boolean;
  filas: "por_empleado" | "por_concepto";
  columnas_fijas: ColumnaFija[];
  conceptos: Concepto[];
  titulos_largo: { concepto?: string; descripcion?: string; cantidad?: string };
  verificado: boolean;
  notas: string | null;
  activo: boolean;
  verificacion?: VerificacionFabricante;
  /** Plantilla de columnas ordenada; si es null se usa el orden por defecto (fijas y después conceptos). */
  columnas?: ColumnaPlantilla[] | null;
  /** Formato de las fechas del CSV y del Excel (por defecto ISO, año-mes-día). */
  fecha_formato?: FormatoFechaPerfil;
  /** Fin de línea del CSV (por defecto CRLF, el de Windows). */
  fin_linea?: "crlf" | "lf";
  /** Cuándo se entrecomillan los textos del CSV. */
  comillas?: "cuando_necesario" | "siempre" | "nunca";
  /** Decimales de las cantidades (0 a 4, por defecto 2). */
  decimales?: number;
  /** Añade al final una fila con el total de cada columna de cantidad (solo en disposición por empleado). */
  fila_totales?: boolean;
}

/** Lo que se leyó de la documentación pública del fabricante (migración 20261226000100). */
export interface VerificacionFabricante {
  estado?: "verificado" | "no_verificado";
  leido_el?: string;
  fuentes?: { titulo: string; url: string }[];
  hallazgo?: string;
  accion?: string;
}

export interface Festivo { id: string; sede_id: string | null; fecha: string; nombre: string; tipo: "dia" | "manana" | "tarde"; ambito: string; fuente?: string | null }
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

// ---------------------------------------------------------------------------------------------
// Segunda entrega (20261226000100): documentos, plantillas, firma ordenada, finiquito y planificador
// ---------------------------------------------------------------------------------------------

export type TipoDocumento = "nomina" | "contrato" | "anexo" | "certificado" | "comunicado" | "otro";
export type EstadoDocumento = "publicado" | "pendiente_firma" | "firmado" | "rechazado" | "anulado";

export interface FilaDocumento {
  id: string; worker_ref: string; sede_id: string | null; tipo: TipoDocumento; titulo: string;
  periodo_desde: string | null; periodo_hasta: string | null; archivo_nombre: string; tamano: number; huella: string;
  plantilla_id: string | null; plantilla_version: number | null; requiere_firma: boolean; estado: EstadoDocumento;
  motivo: string | null; publicado_en: string; visto_en: string | null; firmado_en: string | null;
  nombre: string | null; n_firmantes: number; n_firmados: number;
}

export interface FilaFirmante {
  id: string; documento_id: string; orden: number; rol: "trabajador" | "empresa"; estado: "pendiente" | "firmado" | "rechazado";
  motivo: string | null; firmado_en: string | null; hash_firma: string | null; auditoria_seq: number | null;
  turno_avisado_en: string | null; recordatorios: number; ultimo_recordatorio_en: string | null;
  soy_yo: boolean | null; nombre: string | null; turno: boolean;
}

export interface FirmanteCompleto {
  id: string; orden: number; rol: "trabajador" | "empresa"; estado: "pendiente" | "firmado" | "rechazado"; motivo: string | null;
  nombre: string | null; soy_yo: boolean; firmado_en: string | null; declaracion: string | null; hash_prev: string | null;
  hash_firma: string | null; firma_sha256: string | null; firma_png_base64: string | null;
  sello: { auditoria_seq: number; hash: string; en: string } | null; turno: boolean;
}

export interface DocumentoCompleto {
  id: string; worker_ref: string; sede_id: string | null; tipo: TipoDocumento; titulo: string;
  periodo_desde: string | null; periodo_hasta: string | null; archivo_nombre: string; estado: EstadoDocumento; motivo: string | null;
  requiere_firma: boolean; publicado_en: string; visto_en: string | null; firmado_en: string | null; huella: string;
  es_trabajador: boolean; es_firmante: boolean; nombre_persona: string | null; empresa: string; pdf_base64: string;
  firmantes: FirmanteCompleto[];
  eventos: { tipo: string; en: string; detalle: Record<string, unknown> }[];
}

export interface VerificacionDocumento {
  firmas: number; archivo_ok: boolean; firmas_ok: boolean; sellos_ok: boolean; orden_ok: boolean; cadena_ok: boolean; ok: boolean; huella: string;
}

export interface FirmanteNuevo { orden: number; rol: "trabajador" | "empresa"; usuario_id?: string; nombre?: string; correo?: string }

export interface DocumentoNuevo {
  worker_ref: string; tipo: TipoDocumento; titulo: string; archivo_nombre: string; pdf_base64: string; sha256?: string;
  periodo_desde?: string | null; periodo_hasta?: string | null; correo?: string | null; requiere_firma?: boolean;
  firmantes?: FirmanteNuevo[]; plantilla_id?: string | null;
}

export interface Plantilla {
  id: string; nombre: string; version: number; tipo: "contrato" | "anexo" | "certificado" | "comunicado" | "otro"; texto: string;
  marcadores: string[]; origen_archivo: string | null; origen_sha256: string | null; vigente: boolean; creada_en: string;
}

export interface PlantillaAplicada { worker_ref: string; texto: string; sin_resolver: string[]; plantilla_id: string; plantilla_version: number }

export interface ConceptoFiniquito {
  sentido: "a_favor" | "a_cargo"; codigo: string; descripcion: string; cantidad: number; unidad: "horas" | "dias" | "eur" | "unidades";
  importe_eur: number | null; automatico: boolean;
}

export interface CalculoFiniquito {
  version: number;
  trabajador: { worker_ref: string; sede_id: string | null; estado: string; nombre: string | null; codigo_empleado: string | null; centro_coste: string | null; sede: string | null };
  fecha_baja: string; desde: string; hasta: string;
  variables: VariablesLinea;
  saldos: { vacaciones: number; asuntos_propios: number; permiso_retribuido: number; bolsa_min: number };
  conceptos: ConceptoFiniquito[];
  avisos: { tipo: string; texto: string; periodos?: { periodo: string; desde: string; hasta: string }[]; cantidad?: number }[];
  motivo?: string;
  totales?: { a_favor_eur: number; a_cargo_eur: number; neto_eur: number };
  bolsa_liquidada_min?: number;
}

export interface FilaFiniquito {
  id: string; worker_ref: string; sede_id: string | null; nombre: string | null; fecha_baja: string; desde: string; hasta: string;
  motivo: string; total_a_favor_eur: number; total_a_cargo_eur: number; bolsa_liquidada_min: number; hash: string;
  auditoria_seq: number; cerrado_en: string; anulado: boolean;
}

export interface FiniquitoCompleto {
  id: string; worker_ref: string; fecha_baja: string; desde: string; hasta: string; motivo: string; cerrado_en: string; hash: string;
  auditoria_seq: number; anulado: boolean; snapshot: CalculoFiniquito; empresa: string;
}

export interface VerificacionFiniquito { hash_ok: boolean; sello_ok: boolean; cadena_ok: boolean; ok: boolean; hash: string }

export interface EstadoPlanificador {
  pg_cron: boolean; programado: boolean; trabajo: { nombre: string; cada: string; activo: boolean } | null;
  recordatorios_vencidos: number; ultimo_recordatorio: string | null;
}
