// Modelo del planificador de cuadrantes. Reimplementa en TypeScript las restricciones del ejemplo de turnos de empleados
// de Timefold (TimefoldAI/timefold-quickstarts, Apache-2.0), adaptadas a OpskrOn: competencia de puesto, solapamiento,
// descanso entre jornadas, pausa y jornada máxima del día, indisponibilidad (ausencias), más las blandas de horas de
// contrato, preferencias de día, días consecutivos y equilibrio de carga. No hay código Java en este repositorio.
import type { NecesidadFila } from "../tipos.ts";

export interface DatosTrabajador {
  worker_ref: string;
  nombre: string | null;
  contrato: { horas_semana: number; anualizado: boolean; dias_laborables?: number[] } | null;
  competencias: string[];
  preferencias: { dia_semana: number; tipo: "preferir" | "evitar" }[];
  bolsa_min: number;
}

export interface DatosCelda {
  id: string;
  worker_ref: string | null;
  inicio: string;
  fin: string;
  puesto_id: string | null;
  descanso_min: number;
  nota?: string | null;
}

export interface DatosAusencia {
  worker_ref: string;
  desde: string;
  hasta: string;
  clase: string;
  franja: "dia_completo" | "manana" | "tarde" | "horas";
  hora_desde: string | null;
  hora_hasta: string | null;
}

export interface DatosSolver {
  cuadrante: { id: string; sede_id: string; desde: string; hasta: string; zona_horaria: string };
  politica: { descanso_min_entre_jornadas_h: number; pausa_min_misma_jornada_min: number; jornada_max_h: number };
  puestos: { id: string; nombre: string; descanso_min: number }[];
  trabajadores: DatosTrabajador[];
  celdas: DatosCelda[];
  contexto: { worker_ref: string; inicio: string; fin: string; descanso_min: number }[];
  ausencias: DatosAusencia[];
  necesidades: NecesidadFila[];
}

export interface OpcionesSolver {
  /** Misma semilla y mismos datos dan la misma propuesta. */
  semilla: number;
  /** Pasos de la búsqueda local. */
  iteraciones: number;
  /** «asignar» solo pone persona a los turnos sin ella; «necesidades» además crea turnos para cubrir los huecos de las necesidades. */
  modo: "asignar" | "necesidades";
  /** Tope de tiempo en milisegundos (la búsqueda se corta aunque queden iteraciones). */
  tiempoMaxMs?: number;
}

export type TipoRestriccion = "dura" | "blanda";

export interface Hallazgo {
  restriccion: string;
  tipo: TipoRestriccion;
  puntos: number;
  detalle: string;
  worker_ref: string | null;
  claves: string[];
}

export interface Asignacion { celda_id: string; worker_ref: string | null }
export interface TurnoNuevo { clave: string; worker_ref: string | null; inicio: string; fin: string; puesto_id: string | null; descanso_min: number }

export interface Motivo { worker_ref: string; nombre: string | null; restricciones: string[] }
export interface SinCubrir { clave: string; celda_id: string | null; inicio: string; fin: string; puesto_id: string | null; motivos: Motivo[] }

export interface ResumenRestriccion { restriccion: string; tipo: TipoRestriccion; puntos: number; n: number }

export interface Propuesta {
  asignaciones: Asignacion[];
  nuevas: TurnoNuevo[];
  puntuacion: { duras: number; blandas: number; factible: boolean };
  resumen: {
    turnos_variables: number;
    asignados: number;
    sin_cubrir: number;
    turnos_nuevos: number;
    minutos_por_persona: { worker_ref: string; nombre: string | null; minutos: number }[];
    restricciones: ResumenRestriccion[];
    iteraciones: number;
    semilla: number;
  };
  hallazgos: Hallazgo[];
  sin_cubrir: SinCubrir[];
}
