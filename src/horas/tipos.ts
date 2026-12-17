// Tipos del módulo de horas por cliente y rentabilidad. Los importes (coste, ingreso, margen, facturado) solo llegan si quien
// consulta tiene permiso: por eso son opcionales y la pantalla no los pinta cuando faltan.

export type Alerta = "ok" | "sobre" | "bajo" | "sin_contrato" | "sin_datos" | "sin_servicio";
export type BaseHoras = "fichajes" | "turnos" | "fichajes_o_turnos";
export type TipoTarifa = "hora" | "fijo_mensual";
export type RolConImportes = "admin_tenant" | "supervisor" | "dispatcher";

export interface AjusteHoras {
  moneda: string;
  umbral_desviacion_pct: number;
  base_horas: BaseHoras;
  roles_ver_margen: RolConImportes[];
  roles_ver_coste_trabajador: RolConImportes[];
}

export interface PermisosHoras { informe: boolean; gestion: boolean; margen: boolean; coste_trabajador: boolean; ajustes: boolean }

export interface FilaServicio {
  servicio_id: string | null;
  servicio: string | null;
  cliente_id: string | null;
  cliente: string | null;
  sede_id: string | null;
  sede: string | null;
  horas_contratadas: number;
  horas_contratadas_a_fecha: number;
  horas_planificadas: number;
  horas_trabajadas: number;
  desviacion_pct: number | null;
  umbral_pct: number;
  alerta: Alerta;
  coste?: number;
  ingreso?: number;
  margen?: number;
  margen_pct?: number | null;
  facturado?: number | null;
  meses_facturados?: number;
  coste_sobre_ventas_pct?: number | null;
  horas_sin_coste?: number;
  coste_incompleto?: boolean;
  sin_tarifa?: boolean;
  tarifa?: { tipo: TipoTarifa; importe: number } | null;
}

export interface FilaMes {
  servicio_id: string | null;
  sede_id: string | null;
  mes: string;
  horas_trabajadas: number;
  horas_planificadas: number;
  horas_contratadas: number;
  coste?: number;
  ingreso?: number;
  margen?: number;
  facturado?: number | null;
  horas_sin_coste?: number;
}

export interface FilaPersona { servicio_id: string | null; worker_ref: string; nombre: string | null; horas: number; coste: number | null; horas_sin_coste: number | null }

export interface InformeHoras {
  periodo: { desde: string; hasta: string };
  moneda: string;
  base_horas: BaseHoras;
  umbral_pct: number;
  servicios: FilaServicio[];
  meses: FilaMes[];
  trabajadores?: FilaPersona[];
  permisos: { margen: boolean; coste_trabajador: boolean };
}

export interface Cliente { id: string; nombre: string; codigo: string | null; cliente_final_id: string | null; notas: string | null; activo: boolean }
export interface Servicio {
  id: string; cliente_id: string; sede_id: string; proyecto_id: string | null; nombre: string; codigo: string | null; horas_mes: number | null;
  vigente_desde: string; vigente_hasta: string | null; umbral_desviacion_pct: number | null; notas: string | null; activo: boolean;
}
export interface Tarifa { id: string; servicio_id: string; tipo: TipoTarifa; importe: number; vigente_desde: string; motivo: string | null; creado_en: string }
export interface CosteHora { id: string; worker_ref: string; sede_id: string | null; vigente_desde: string; coste_hora: number; motivo: string | null; creado_en: string }
export interface Facturado { id: string; servicio_id: string; mes: string; importe: number | null; retirada: boolean; referencia: string | null; nota: string | null; creado_en: string }
export interface Correccion {
  id: string; grupo: string; tipo: "reasignar" | "anadir" | "quitar" | "reversion"; worker_ref: string; sede_id: string | null; fecha: string;
  servicio_id: string | null; minutos: number; motivo: string; revierte_grupo: string | null; creado_en: string; nombre: string | null; revertida: boolean;
}
export interface Proyecto { id: string; nombre: string; cliente: string | null }
export interface FilaImputacion {
  worker_ref: string; nombre: string | null; sede_id: string | null; fecha: string; servicio_id: string | null; servicio: string | null; cliente: string | null;
  origen: "fichaje" | "turno" | "correccion"; horas: number; turno_ref: string | null;
}
export interface TurnoHoras {
  turno_ref: string; worker_ref: string; sede_id: string; inicio: string; fin: string; nombre: string | null; proyecto: string | null;
  servicio_id: string | null; origen_servicio: "asignado" | "proyecto" | null;
}
