// Tipos de lo que devuelve el módulo de rondas (supabase/migrations/20261231000100_rondas.sql). Copia a mano: si la migración
// cambia, cambia esto.

export type MetodoPunto = "nfc_sdm" | "qr_dinamico" | "qr_fijo" | "manual_foto";
export type EstadoRonda = "programada" | "en_curso" | "completada" | "incompleta" | "omitida" | "cancelada";
export type Situacion = EstadoRonda | "retrasada";
export type Severidad = "aviso" | "alerta" | "critica";
export type Urgencia = "baja" | "media" | "alta" | "critica";
export type TipoIncidencia = "anomalia" | "danio" | "intruso" | "averia" | "seguridad" | "acceso" | "otro";

export interface Tarea { id: string; texto: string; obligatoria?: boolean }

export interface AjusteRondas {
  tenant_id: string; geocerca_modo: "off" | "avisar" | "exigir"; precision_max_m: number; exigir_dispositivo: "off" | "avisar" | "exigir";
  grado_minimo: number; rechazar_fuera_de_orden: boolean; permitir_alternativa_manual: boolean; tolerancia_inicio_min: number; tolerancia_fin_min: number;
  ventana_sin_red_h: number; qr_dinamico_ventana_s: number; destinatarios: string | null; marca_nombre: string | null; marca_color: string;
  nombres_en_enlace: boolean; fotos_en_enlace: boolean;
}
export const AJUSTE_POR_DEFECTO: AjusteRondas = {
  tenant_id: "", geocerca_modo: "avisar", precision_max_m: 100, exigir_dispositivo: "off", grado_minimo: 0, rechazar_fuera_de_orden: false, permitir_alternativa_manual: true,
  tolerancia_inicio_min: 10, tolerancia_fin_min: 15, ventana_sin_red_h: 12, qr_dinamico_ventana_s: 120, destinatarios: null, marca_nombre: null, marca_color: "#2F6B08",
  nombres_en_enlace: false, fotos_en_enlace: true,
};

export interface Punto {
  id: string; sede_id: string; zona_id: string | null; codigo: string; nombre: string; metodo: MetodoPunto; orden: number;
  latitud: number | null; longitud: number | null; radio_m: number | null; instrucciones: string | null; tareas: Tarea[];
  foto_requerida: boolean; firma_requerida: boolean; nota_requerida: boolean; grado_minimo: number | null; critico: boolean;
  placa_id: string | null; qr_version: number; activo: boolean;
}
export interface Ruta { id: string; sede_id: string; nombre: string; descripcion: string | null; orden_estricto: boolean; duracion_min: number; version: number; activa: boolean }
export interface RutaPunto { ruta_id: string; punto_id: string; orden: number; obligatorio: boolean; min_s: number | null; max_s: number | null }
export interface Programacion {
  id: string; ruta_id: string; sede_id: string; nombre: string; modo: "cada_n_min" | "horas_fijas"; cada_min: number | null; hora_inicio: string | null; hora_fin: string | null;
  horas: string[]; dias: number[]; duracion_min: number; tolerancia_inicio_min: number | null; tolerancia_fin_min: number | null;
  asignacion: "persona" | "puesto" | "turno" | "abierta"; worker_ref: string | null; puesto_id: string | null; desde: string; hasta: string | null; activa: boolean;
}

export interface PuntoRonda {
  punto: string; codigo: string; nombre: string; orden: number; obligatorio: boolean; min_s: number | null; max_s: number | null; metodo: MetodoPunto;
  instrucciones: string | null; tareas: Tarea[]; foto_requerida: boolean; firma_requerida: boolean; nota_requerida: boolean; critico: boolean; zona_id: string | null;
  grado_minimo: number | null;
}
export interface LecturaResumen { id: string; punto: string | null; valida: boolean; motivo: string | null; leida_en: string; metodo: MetodoPunto; grado: number; marcas: string[] }
/** Una ronda tal como la recibe quien la ejecuta (api.ron_mis_rondas). */
export interface RondaAgenda {
  id: string; sede_id: string; ruta_id: string; nombre: string; inicio_previsto: string; fin_previsto: string; tolerancia_inicio_min: number; tolerancia_fin_min: number;
  prorroga_min: number; estado: EstadoRonda; worker_ref: string | null; sin_asignar: boolean; iniciada_en: string | null; cerrada_en: string | null; marcas: string[];
  orden_estricto: boolean; puntos: PuntoRonda[]; lecturas: LecturaResumen[]; saltos: { punto: string; motivo: string }[];
}

export interface FilaSeguimiento {
  id: string; nombre: string; sede_id: string; ruta_id: string; inicio_previsto: string; fin_previsto: string; estado: EstadoRonda; situacion: Situacion;
  worker_ref: string | null; trabajador: string | null; sin_asignar: boolean; iniciada_en: string | null; cerrada_en: string | null; marcas: string[]; prorroga_min: number;
  puntos_total: number; puntos_leidos: number; obligatorios_pendientes: number; siguiente: string | null; alertas_abiertas: number;
}
export interface Seguimiento { evaluado_en: string | null; ahora: string; rondas: FilaSeguimiento[]; resumen: Record<string, number>; alertas_abiertas: number }

export interface Alerta {
  id: number; sede_id: string | null; ronda_id: string | null; punto_id: string | null; worker_ref: string | null; tipo: string; severidad: Severidad;
  detalle: Record<string, unknown>; estado: "abierta" | "reconocida" | "cerrada"; creada_en: string; reconocida_en: string | null; cerrada_en: string | null; comentario: string | null; avisos: number;
}
export interface IncidenciaFila {
  id: string; sede_id: string; ronda_id: string | null; punto_id: string | null; worker_ref: string | null; tipo: TipoIncidencia; urgencia: Urgencia;
  descripcion: string; foto_id: string | null; declarada_en: string; estado: "abierta" | "reconocida" | "resuelta";
}
export interface InformeFila { id: string; ambito: "ronda" | "puesto" | "periodo"; sede_id: string | null; ruta_id: string | null; ronda_id: string | null; desde: string; hasta: string; titulo: string; hash: string; auditoria_seq: number; generado_en: string; token: string | null }

export interface PuntoInforme {
  orden: number; punto: string; codigo: string; nombre: string; obligatorio: boolean; critico: boolean; leido: boolean; lectura: string | null; leida_en: string | null;
  metodo: MetodoPunto | null; grado: number | null; geocerca: string | null; intervalo_s: number | null; marcas: string[]; nota: string | null; foto: string | null; firma: string | null;
  huella: string | null; evento_seq: number | null; saltado: boolean; salto_motivo: string | null;
}
export interface RondaInforme {
  id: string; nombre: string; sede_id: string; sede: string; ruta_id: string; inicio_previsto: string; fin_previsto: string; estado: EstadoRonda; iniciada_en: string | null;
  cerrada_en: string | null; cierre_causa: string | null; marcas: string[]; worker_ref?: string | null; trabajador?: string | null; orden_estricto: boolean; puntos: PuntoInforme[];
  rechazadas: { lectura: string; motivo: string; metodo: string; leida_en: string; huella: string }[];
  incidencias: { id: string; tipo: TipoIncidencia; urgencia: Urgencia; descripcion: string; foto: string | null; declarada_en: string; punto: string | null }[];
  alertas: { tipo: string; severidad: Severidad; creada_en: string }[];
}
export interface ResumenInforme {
  rondas: number; completadas: number; incompletas: number; omitidas: number; canceladas: number; en_curso: number; pendientes: number; cumplimiento_pct: number | null;
  puntos_esperados: number; puntos_leidos: number; lecturas_fuera_de_orden: number; lecturas_fuera_de_geocerca: number; lecturas_rechazadas: number;
  intervalo_medio_s: number | null; grado_medio: number | null; rondas_iniciadas_tarde: number; incidencias: number; alertas: number;
}
export interface ContenidoInforme {
  version: string; ambito: "ronda" | "puesto" | "periodo"; periodo: { desde: string; hasta: string }; sede: string | null; ruta: string | null; resumen: ResumenInforme;
  rondas: RondaInforme[]; incidencias: RondaInforme["incidencias"]; generado_en: string; empresa: { nombre: string; color: string };
}
export interface Verificacion { integro: boolean; hash: string; ancla_seq: number; ancla_fecha: string | null; lecturas_verificadas: number; motivos: string[] | null }
export interface InformeCompleto { id: string; titulo: string; ambito: string; desde: string; hasta: string; generado_en: string; hash: string; contenido: ContenidoInforme; verificacion: Verificacion }
export interface InformePublico { titulo: string; generado_en: string; fotos: boolean; contenido: ContenidoInforme; verificacion: Verificacion }

export interface ResultadoLectura {
  estado: "aceptada" | "rechazada" | "reintentar"; id?: string; repetido?: boolean; motivo?: string | null; punto?: string | null; nombre?: string; grado?: number;
  marcas?: string[]; geocerca?: string; ronda_estado?: string; pendientes?: number;
}
