// Tipos de lo que devuelven las funciones y vistas de api de 20270103000100_pausas_e_incidencias.sql. Copia a mano, como
// src/fichaje/tipos.ts y src/lib/tipos.ts.

export const MOTIVOS = ["descanso", "comida", "gestion", "otro"] as const;
export type MotivoPausa = (typeof MOTIVOS)[number];

export const TIPOS_INCIDENCIA = ["sin_entrada", "sin_salida", "pausa_excedida", "fuera_de_zona", "sin_descanso", "duplicado"] as const;
export type TipoIncidencia = (typeof TIPOS_INCIDENCIA)[number];

export type EstadoIncidencia = "abierta" | "justificada" | "resuelta";
export type EstadoMovimiento = "comentada" | "justificada" | "resuelta" | "reabierta";

export interface ReglaMotivo {
  permitida: boolean;
  max_min: number;
  pagada: boolean;
  cuenta_descanso: boolean;
}

export interface AvisoConvenio { codigo: string; texto: string; marca?: "V" | "R" | "NV" }

/** Valores completos de una configuración efectiva. */
export interface ValoresPausas {
  motivos: Record<MotivoPausa, ReglaMotivo>;
  motivo_obligatorio: boolean;
  max_pausas_jornada: number;
  descanso_minimo_min: number;
  descanso_desde_jornada_h: number;
  tolerancia_entrada_min: number;
  tolerancia_salida_min: number;
  aviso_trabajador: boolean;
  escalado_responsable_min: number;
  destinatarios_responsable: string;
  avisos_convenio: AvisoConvenio[];
  convenio_nota: string;
}

/** Lo que cambia un nivel: solo las claves que fija. Un nulo quita la clave (vuelve a heredar). */
export type CambiosPausas = { [K in keyof ValoresPausas]?: K extends "motivos" ? Partial<Record<MotivoPausa, Partial<ReglaMotivo> | null>> : ValoresPausas[K] | null };

export type Origen = "plataforma" | "tenant" | "sede";

export interface ConfigEfectiva {
  sede_id: string | null;
  valores: ValoresPausas;
  origen: Record<string, Origen>;
  versiones: { plataforma: string | null; tenant: string | null; sede: string | null };
  hash: string;
}

export interface ConfigVersionFila {
  id: string;
  nivel: Origen;
  sede_id: string | null;
  version: number;
  valid_from: string;
  valores: CambiosPausas;
  hash: string;
  creada_en: string;
}

/** Estado de la jornada que da el servidor en un instante. */
export interface EstadoServidor {
  dentro: boolean;
  entrada_event_id: string | null;
  entrada_t: string | null;
  en_pausa: boolean;
  pausa_event_id: string | null;
  pausa_t: string | null;
  pausa_motivo: MotivoPausa | null;
  pausa_pagada: boolean | null;
  pausa_max_min: number | null;
  n_pausas: number;
}

/** Lo que la app guarda en el teléfono para funcionar sin red. */
export interface ConfigApp {
  motivos: Record<MotivoPausa, ReglaMotivo>;
  motivo_obligatorio: boolean;
  max_pausas_jornada: number;
  descanso_minimo_min: number;
  descanso_desde_jornada_h: number;
  avisos_convenio: AvisoConvenio[];
  convenio_nota: string;
}

export type MiEstadoPausas =
  | { activo: false }
  | { activo: true; sin_ficha: true }
  | { activo: true; sin_ficha?: false; worker_ref: string; sede_id: string | null; estado: EstadoServidor; config: ConfigApp; hash: string };

export interface IncidenciaFila {
  id: string;
  sede_id: string | null;
  worker_ref: string;
  dia: string;
  tipo: TipoIncidencia;
  ref: string | null;
  detalle: Record<string, unknown>;
  detectada_en: string;
  estado: EstadoIncidencia;
  ultimo_origen: "manual" | "automatico" | "trabajador" | null;
  ultimo_comentario: string | null;
  ultimo_en: string | null;
  movimientos: number;
  aviso_trabajador_en: string | null;
  aviso_responsable_en: string | null;
}

export interface MovimientoFila { id: number; incidencia_id: string; estado: EstadoMovimiento; origen: "manual" | "automatico" | "trabajador"; comentario: string | null; en: string }
export interface AvisoFila { id: number; incidencia_id: string; nivel: "trabajador" | "responsable"; canales: string[]; correos: number; creado_en: string }

export interface InformeDia { fecha: string; brutas_min: number; pausa_pagada_min: number; pausa_no_pagada_min: number; netas_min: number; pausas: number }
export interface InformePersona {
  worker_ref: string;
  nombre: string | null;
  sede_id: string | null;
  brutas_min: number;
  pausa_pagada_min: number;
  pausa_no_pagada_min: number;
  pausa_total_min: number;
  netas_min: number;
  planificadas_min: number;
  balance_min: number;
  n_pausas: number;
  incidencias_abiertas: number;
  incidencias_total: number;
  por_motivo: Partial<Record<MotivoPausa, { n: number; minutos: number }>>;
  dias: InformeDia[];
}
export interface InformePausa { worker_ref: string; inicio: string; fin: string | null; minutos: number | null; motivo: MotivoPausa; pagada: boolean; estado: string; max_min: number }
export interface InformePausas {
  desde: string;
  hasta: string;
  sede_id: string | null;
  truncado: boolean;
  personas: InformePersona[];
  pausas: InformePausa[];
  totales: { personas: number; brutas_min: number; pausa_pagada_min: number; pausa_no_pagada_min: number; netas_min: number; planificadas_min: number; balance_min: number };
}
