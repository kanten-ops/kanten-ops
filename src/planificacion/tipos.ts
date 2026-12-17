// Tipos de lo que devuelven las funciones de planificación completa del esquema api
// (supabase/migrations/20261223000100_planificacion_completa.sql). Copia a mano, como src/lib/tipos.ts.

export interface Proyecto { id: string; nombre: string; cliente: string | null; lugar: string | null; color: string; activo: boolean }

export interface PlantillaTurno {
  id: string; nombre: string; hora_inicio: string; hora_fin: string; descanso_min: number;
  puesto_id: string | null; proyecto_id: string | null; nota: string | null; tareas: string[]; activo: boolean;
}
export interface PlantillaSemana { id: string; nombre: string; descripcion: string | null; activo: boolean; n_turnos: number }
export interface PlantillaSemanaTurno {
  id: string; plantilla_id: string; dia_semana: number; hora_inicio: string; hora_fin: string; descanso_min: number;
  puesto_id: string | null; proyecto_id: string | null; nota: string | null; tareas: string[]; plazas: number;
}
export interface Rotacion { id: string; sede_id: string; nombre: string; ancla: string; equipo_id: string | null; activo: boolean }
export interface RotacionPaso { rotacion_id: string; orden: number; plantilla_id: string }
export interface RotacionAsignado { rotacion_id: string; worker_ref: string; desfase: number }
export interface CeldaExtra { celda_id: string; proyecto_id: string | null }
export interface CeldaTarea { id: string; celda_id: string; orden: number; texto: string }

export interface ResultadoSembrado {
  creados: number;
  omitidos: { worker_ref: string | null; dia: string; motivo: string }[];
  convertidos_en_abiertos?: number;
}
export interface PasoVistaPrevia { lunes: string; worker_ref: string; nombre: string | null; paso: number; plantilla_id: string; plantilla: string; turnos: number }

export interface TareaDetalle { id: string; orden: number; texto: string; hecha: boolean; hecha_en: string | null }
export interface ComentarioDetalle { id: string; rol: "trabajador" | "gestion"; texto: string; en: string; mio: boolean }
export interface AdjuntoDetalle { id: string; nombre: string; mime: string; bytes: number; objeto: string; huella: string; subido_en: string }
export interface DetalleTurno {
  turno_ref: string; inicio: string; fin: string; descanso_min: number; nota: string | null; rol: "trabajador" | "gestor" | "lectura";
  sede: string; puesto: { nombre: string; color: string } | null;
  proyecto: { id: string; nombre: string; cliente: string | null; lugar: string | null; color: string } | null;
  tareas: TareaDetalle[]; comentarios: ComentarioDetalle[]; adjuntos: AdjuntoDetalle[];
}

export interface Contrato {
  id: string; worker_ref: string; sede_id: string; horas_semana: number; horas_anuales: number | null; anualizado: boolean;
  dias_laborables: number[]; fecha_alta: string; vigente_desde: string; motivo: string | null; creado_en: string;
}
export interface SemanaContador {
  lunes: string; objetivo_min: number | null; planificado_min: number; fichado_min: number; ausencia_min: number; terminada: boolean;
  desfase_plan_min: number | null; desfase_fichado_min: number | null;
}
export interface AnualContador {
  anio: number; anualizado?: boolean; objetivo_min: number | null; trabajado_min?: number; ausencia_hasta_hoy_min?: number;
  planificado_resto_min?: number; ausencia_futura_min?: number; proyeccion_min?: number; desfase_min?: number; hasta?: string;
  // Anualización repartida por semanas (migración 20261226): el desfase compara con lo que tocaba trabajar hasta hoy.
  objetivo_a_fecha_min?: number; desfase_proyectado_min?: number; por_planificar_min?: number;
  semanas_sin_planificar?: number; por_planificar_semana_min?: number | null;
}
export interface SemanaReparto extends SemanaContador { tipo: "pasada" | "actual" | "futura" }
export interface RepartoAnual { anio: number; objetivo_anual_min: number | null; semanas: SemanaReparto[] }

export type ReglaLegal = "solape" | "descanso_entre_jornadas" | "jornada_maxima" | "semana_maxima" | "descanso_semanal" | "trabajo_nocturno";
export interface AlertaLegal {
  worker_ref: string; turno_ref: string | null; regla: ReglaLegal; texto: string; valor_min: number; limite_min: number; dia: string; nombre?: string | null;
}
export interface ReglasLaborales {
  personalizadas: boolean; descanso_entre_min: number | null; jornada_max_min: number | null; semana_max_min: number | null;
  descanso_semanal_min: number | null; noche_inicio: string; noche_fin: string; noche_max_min: number | null;
}
export interface FranjaPrevista { inicio: string; fin: string; personas: number; minimo: number; maximo: number; semanas: number }
export interface DiaPrevisto { fecha: string; dia_semana: number; festivo: boolean; franjas: FranjaPrevista[] }
export interface PrevisionActividad {
  fuente: "fichajes" | "planificado" | "ninguna"; semanas_usadas: number; paso_min: number; confianza: "alta" | "media" | "baja" | "ninguna";
  metodo?: string; dias: DiaPrevisto[];
}
export interface EstadoCierre {
  horas: { periodo_id: string | null; estado: string };
  nomina: { id: string; etiqueta: string; desde: string; hasta: string; estado: string; cubre_todo: boolean }[];
  bloqueado: boolean;
}
export interface Contadores {
  worker_ref: string;
  contrato: { horas_semana: number; horas_anuales: number | null; anualizado: boolean; dias_laborables: number[]; vigente_desde: string; fecha_alta?: string } | null;
  semana: SemanaContador; semanas: SemanaContador[]; anual: AnualContador; bolsa_min: number;
}
export interface ContadorSede { worker_ref: string; nombre: string | null; contrato: Contadores["contrato"]; semana: SemanaContador; anual: AnualContador; bolsa_min: number }
export interface ApunteBolsa { seq: number; registrado_en: string; worker_ref: string; tipo: string; minutos: number; referencia: string | null; motivo: string | null }

export interface TipoAusencia {
  id: string; codigo: string; nombre: string; categoria_base: string; clase: "solicitada" | "indisponibilidad" | "registrada";
  saldo_bucket: string | null; retribuida: boolean; permite_medio_dia: boolean; permite_horas: boolean; requiere_adjunto: boolean;
  categoria_exportacion: string; color: string; orden: number; activo: boolean;
}
export interface SaldoCubo { bucket: string; nombre: string; acreditado: number; ajustes_negativos: number; tomado: number; planificado: number; pendiente: number; saldo: number }
export interface SaldosPersona { worker_ref: string; nombre: string | null; saldos: SaldoCubo[] }
export interface PlanDevengo {
  id: string; nombre: string; saldo_bucket: string; sede_id: string | null; dias_anuales: number; frecuencia: "mensual" | "anual";
  tope: number | null; arrastre_max: number | null; caducidad_arrastre_mes: number | null; tramos_antiguedad: { desde_anios: number; dias_anuales: number }[]; activo: boolean;
}
export interface Festivo { id: string; sede_id: string | null; fecha: string; nombre: string; medio_dia: boolean; fuente: string }
export interface AusenciaExtra {
  ausencia_id: string; worker_ref: string; tipo_id: string | null; tipo_codigo: string; saldo_bucket: string | null;
  franja: "dia_completo" | "manana" | "tarde" | "horas"; hora_desde: string | null; hora_hasta: string | null; horas: number | null; repeticion_id: string | null; nota: string | null;
}
export interface ResultadoSolicitud {
  estado: "solicitada" | "declarada" | "rechazado"; motivo?: string; ids?: string[]; id?: string; repeticion_id?: string | null;
  omitidos?: { desde: string; motivo: string }[]; avisos?: unknown[]; requiere_adjunto?: boolean; saldo?: number | null;
}

export interface TurnoAbierto {
  turno_ref: string; sede_id: string; inicio: string; fin: string; descanso_min: number; zona_horaria: string;
  puesto: string | null; color: string | null; proyecto: string | null;
  descanso_ok: boolean | null; infracciones: { regla: string }[] | null; mi_reclamo: string | null; mi_reclamo_id: string | null; reclamos: number | null;
}
export interface TurnoJson { turno_ref: string; sede_id: string; inicio: string; fin: string; descanso_min: number; zona_horaria: string; worker_ref: string | null; persona: string | null; puesto: string | null; color: string | null; proyecto: string | null }
export interface ReclamoPendiente { id: string; turno: TurnoJson; worker_ref: string; persona: string; creado_en: string; comprobacion: { ok: boolean } | null }
export interface Intercambio {
  id: string; tipo: "cesion" | "intercambio"; estado: "abierta" | "aceptada" | "no_valida" | "aprobada" | "rechazada";
  rol: "mia" | "para_mi" | "gestion"; creada_en: string; ofrece: string; acepta: string | null; contraparte: string | null;
  turno: Omit<TurnoJson, "persona">; turno_contraparte: TurnoJson | null; comprobacion: unknown;
}
export interface NecesidadFila {
  id: string; sede_id: string; dia_semana: number | null; fecha: string | null; hora_inicio: string; hora_fin: string; puesto_id: string | null;
  personas: number; vigente_desde: string | null; vigente_hasta: string | null; origen?: "manual" | "prevision";
}

export interface PersonaInforme {
  worker_ref: string; nombre: string | null; contrato: { horas_semana: number; anualizado: boolean } | null;
  semanas: { desde: string; hasta: string; planificado_min: number; fichado_min: number; ausencia_min: number; objetivo_min: number | null }[];
  totales: { desde: string; hasta: string; planificado_min: number; fichado_min: number; ausencia_min: number; objetivo_min: number | null; desfase_min: number | null };
  ausencias: { tipo: string; exportacion: string; minutos: number; dias: number }[];
  bolsa: { movimientos_periodo_min: number; saldo_actual_min?: number };
}
export interface Informe {
  sede_id: string; sede: string; desde: string; hasta: string; personas: PersonaInforme[];
  resumen: { personas: number; planificado_min: number; fichado_min: number; ausencia_min: number };
  estado: "abierto" | "cerrado" | "reabierto"; periodo_id: string | null;
  cierre: { en: string; hash: string | null; forzado: boolean; estado: string } | null; cambios_tras_cierre: boolean;
}
export interface ComprobacionPeriodo { ok: boolean; bloqueantes: { codigo: string; n: number; texto: string }[]; avisos: { codigo: string; n: number; texto: string }[] }
export interface PeriodoFila { id: string; sede_id: string; desde: string; hasta: string; creado_en: string; estado: string | null; estado_en: string | null; hash: string | null }
