// Tipos de lo que devuelve el esquema api (supabase/migrations/20261217000100_planificacion_equipos_y_api.sql).
// Si la migración cambia, hay que cambiar esto: es una copia a mano, sin generador de tipos.

/**
 * «admin_grupo» es la cuenta que solo administra un grupo de empresas: no tiene rol en ninguna empresa, su token no lleva empresa ni rol y
 * su perfil sale de api.grupo_perfil. Solo entra en la zona /grupo. También lo tiene la cuenta sin empresa que todavía solo tiene una
 * invitación de administrador pendiente: entra para verla y aceptarla o rechazarla, y sin organización no ve nada más.
 */
export type Rol = "operario" | "supervisor" | "dispatcher" | "admin_tenant" | "superadmin" | "admin_grupo";

export interface SedePerfil {
  id: string;
  nombre: string;
  zona_horaria: string;
  direccion: string | null;
  latitud: number | null;
  longitud: number | null;
  radio_geocerca_m: number;
  geocerca_modo: "off" | "avisar" | "exigir";
}

export interface TrabajadorPerfil {
  id: string;
  worker_ref: string;
  sede_id: string;
  estado: string;
  nombre: string | null;
}

export interface Perfil {
  usuario: string;
  rol: Rol;
  mfa: boolean;
  tenant: { id: string; nombre: string };
  sedes: SedePerfil[];
  trabajadores: TrabajadorPerfil[];
  modulos: string[];
  /** Solo con el rol admin_grupo: la organización que administra (con segundo factor). */
  organizacion?: { id: string; nombre: string } | null;
}

export interface Trabajador {
  id: string;
  worker_ref: string;
  sede_id: string;
  estado: string;
  caduca_en: string | null;
  con_cuenta: boolean;
  nombre: string | null;
}

export interface Sede {
  id: string;
  nombre: string;
  zona_horaria: string;
  direccion: string | null;
  latitud: number | null;
  longitud: number | null;
  radio_geocerca_m: number;
  geocerca_modo: "off" | "avisar" | "exigir";
}

export interface Zona { id: string; sede_id: string; nombre: string }
export interface Equipo { id: string; sede_id: string; nombre: string; rotacion: boolean }
export interface EquipoMiembro { equipo_id: string; trabajador_id: string; sede_id: string }
export interface Puesto { id: string; nombre: string; color: string; descanso_min: number; activo: boolean }
export interface CuadranteFila { id: string; sede_id: string; desde: string; hasta: string }

export type EstadoCelda = "nuevo" | "modificado" | "publicado";

export interface Celda {
  id: string;
  worker_ref: string | null;
  inicio: string;
  fin: string;
  puesto_id: string | null;
  descanso_min: number;
  nota: string | null;
  estado: EstadoCelda;
}

export interface AusenciaRejilla {
  id: string;
  worker_ref: string;
  clase: string;
  categoria: string;
  desde: string;
  hasta: string;
  estado: string | null;
}

export interface Infraccion {
  regla: string;
  inicio?: string;
  fin_anterior?: string;
  horas?: number;
  minimo_h?: number;
  minutos?: number;
  minimo_min?: number;
  dia?: string;
  maximo_h?: number;
}

export interface Rejilla {
  cuadrante: { id: string; sede_id: string; desde: string; hasta: string };
  sede: { nombre: string; zona_horaria: string };
  version: { numero: number; hash: string; publicada_en: string; n_turnos: number; origen: string } | null;
  sin_publicar: boolean;
  retirados: number;
  celdas: Celda[];
  ausencias: AusenciaRejilla[];
  avisos: { worker_ref: string; infracciones: Infraccion[] }[];
}

export type Cruce = "pendiente" | "en_curso" | "coincide" | "tarde" | "sin_salida" | "sin_fichaje";

export interface MiTurno {
  turno_ref: string;
  worker_ref: string;
  sede_id: string;
  sede: string;
  zona_horaria: string;
  inicio: string;
  fin: string;
  puesto: string | null;
  color: string | null;
  descanso_min: number;
  nota: string | null;
  version: number;
  entrada: string | null;
  salida: string | null;
  cruce: Cruce;
  /** Turno completo (planificación completa): proyecto, tareas, comentarios y archivos. Ausentes en bases antiguas. */
  proyecto?: string | null;
  tareas_total?: number;
  tareas_hechas?: number;
  comentarios?: number;
  adjuntos?: number;
}

export interface Ausencia {
  id: string;
  worker_ref: string;
  sede_id: string | null;
  clase: "solicitada" | "indisponibilidad" | "registrada";
  categoria: string;
  desde: string;
  hasta: string;
  dias: number;
  creada_en: string;
  estado: "declarada" | "aprobada" | "rechazada" | "cancelada" | null;
}

export interface Tramo {
  entrada_event_id: string | null;
  salida_event_id: string | null;
  inicio: string | null;
  fin: string | null;
  duracion_s: number | null;
  estado: string;
  computa: boolean;
}
