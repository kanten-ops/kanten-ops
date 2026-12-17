// Tipos y rótulos de los módulos de activos y visitas (supabase/migrations/20261224000100_activos_y_visitas.sql).
// Copia a mano de lo que devuelven las vistas y funciones del esquema api con prefijo act_.

export type EstadoActivo = "bueno" | "regular" | "averia" | "danado" | "mantenimiento" | "perdido" | "baja";
export const ESTADOS_ACTIVO: readonly EstadoActivo[] = ["bueno", "regular", "averia", "danado", "mantenimiento", "perdido", "baja"];
export const ROTULO_ESTADO: Record<EstadoActivo, string> = {
  bueno: "Bueno", regular: "Regular", averia: "Avería", danado: "Dañado", mantenimiento: "Mantenimiento", perdido: "Perdido", baja: "Baja",
};
/** Qué significa cada estado, tomado de la leyenda del inventario en papel. */
export const AYUDA_ESTADO: Record<EstadoActivo, string> = {
  bueno: "Funciona correctamente", regular: "Funciona con limitaciones, requiere revisión", averia: "Fuera de servicio, requiere reparación",
  danado: "Daño visible: roto, doblado o rajado", mantenimiento: "En taller o reparación programada", perdido: "No está en el almacén", baja: "Retirado del inventario",
};
/** Estados en los que un elemento no se puede prestar. */
export const NO_PRESTABLE: readonly EstadoActivo[] = ["averia", "danado", "mantenimiento", "perdido", "baja"];

export type TipoIncidencia = "averia" | "danio" | "perdida" | "robo" | "deterioro" | "otro";
export const TIPOS_INCIDENCIA: readonly TipoIncidencia[] = ["averia", "danio", "perdida", "robo", "deterioro", "otro"];
export const ROTULO_INCIDENCIA: Record<TipoIncidencia, string> = {
  averia: "Avería: no funciona o se apaga", danio: "Daño visible: roto, doblado, rajado", perdida: "Pérdida: no está en el almacén",
  robo: "Robo: desapareció de forma sospechosa", deterioro: "Deterioro por uso: desgaste avanzado", otro: "Otro (describir)",
};
export const ROTULO_TIPO_CORTO: Record<TipoIncidencia, string> = { averia: "Avería", danio: "Daño", perdida: "Pérdida", robo: "Robo", deterioro: "Deterioro", otro: "Otro" };

export type EstadoDevolucion = "bueno" | "regular" | "danado" | "averia" | "perdido" | "revisar";
export const ROTULO_DEVOLUCION: Record<EstadoDevolucion, string> = {
  bueno: "Bueno: sin novedades", regular: "Regular: con algún daño menor", danado: "Dañado: requiere revisión o reparación",
  averia: "Avería: no funciona", perdido: "Pérdida: no se devuelve (abre parte)", revisar: "Pendiente de revisar",
};

export const ROTULO_MOVIMIENTO: Record<string, string> = {
  alta: "Alta", entrada: "Entrada", salida: "Salida o préstamo", devolucion: "Devolución", traslado: "Traslado", estado: "Cambio de estado",
  incidencia: "Parte de incidencia", acuse: "Acuse del parte", resolucion: "Resolución del parte", ajuste: "Ajuste", baja: "Baja", importacion: "Importación", reserva: "Reserva", cancelacion_reserva: "Reserva cancelada",
};

export interface FirmaEnvio { png: string; nombre: string }

export interface ActivoFila {
  id: string; sede_id: string; categoria_id: string | null; categoria: string | null; ubicacion_id: string | null; ubicacion: string | null;
  codigo: string; nombre: string; marca: string | null; modelo: string | null; num_serie: string | null; cantidad: number; unidad: string;
  cantidad_minima: number | null; estado: EstadoActivo; observaciones: string | null; archivado_en: string | null;
  fuera: number; disponible: number; prestamos_vencidos: number; stock_bajo: boolean; con_incidencia: boolean;
}
export interface Categoria { id: string; nombre: string }
export interface Ubicacion { id: string; sede_id: string; padre_id: string | null; nombre: string }
export interface PrestamoFila {
  id: string; activo_id: string; sede_id: string; codigo: string; activo: string; cantidad: number; worker_ref: string | null;
  nombre_externo: string | null; nombre: string | null; destino: string | null; autoriza: string | null; salida_en: string; prevista: string | null;
  estado_salida: string; estado: "abierto" | "devuelto" | "perdido"; devuelto_en: string | null; estado_devolucion: string | null;
  vencido: boolean; dias_retraso: number; mio: boolean;
}
export interface IncidenciaFila {
  id: string; activo_id: string; sede_id: string; codigo: string; activo: string; tipo: TipoIncidencia; urgente: boolean; descripcion: string;
  detectada_en: string; lugar: string | null; accion_solicitada: string | null; reportada_por: string | null; reportada_nombre: string | null;
  foto_id: string | null; firma_id: string | null; estado: "abierta" | "en_revision" | "resuelta"; acuse_firma_id: string | null; acuse_en: string | null;
  resolucion: string | null; coste: number | null; resuelta_en: string | null; creada_en: string;
}
export interface MovimientoFila {
  id: string; activo_id: string; codigo: string; activo: string; n: number; tipo: string; fecha: string; cantidad: number | null;
  estado_antes: string | null; estado_despues: string | null; worker_ref: string | null; nombre: string | null; nombre_externo: string | null;
  autoriza: string | null; destino: string | null; prevista: string | null; prestamo_id: string | null; incidencia_id: string | null;
  firma_entrega_id: string | null; firma_recibe_id: string | null; nota: string | null; hash: string; auditoria_seq: number | null;
}
export interface ResumenActivos {
  referencias: number; unidades: number; por_estado: Partial<Record<EstadoActivo, number>>; prestamos_abiertos: number;
  prestamos_vencidos: number; incidencias_abiertas: number; incidencias_urgentes: number;
}
export interface FilaSeguimiento {
  activo_id: string; codigo: string; nombre: string; estado_inicio: string | null; estado_fin: string; cambio: string | null;
  requiere_accion: boolean; accion: string | null; atendido: boolean; observaciones: string | null;
}
export interface AjusteEmpresa {
  exigir_firmas: boolean; guardar_posicion: boolean; exigir_fotos_visita: boolean; mostrar_tecnico: boolean; marca_nombre: string | null;
  marca_color: string; marca_telefono: string | null; marca_web: string | null; marca_logo_id: string | null; llegada_exige_llave: boolean;
}
export const AJUSTE_POR_DEFECTO: AjusteEmpresa = {
  exigir_firmas: true, guardar_posicion: false, exigir_fotos_visita: true, mostrar_tecnico: true, marca_nombre: null, marca_color: "#0B7A6F",
  marca_telefono: null, marca_web: null, marca_logo_id: null, llegada_exige_llave: false,
};

export type EstadoReserva = "reservada" | "en_curso" | "completada" | "cancelada" | "no_presentada";
export interface ReservaFila {
  id: string; activo_id: string; codigo: string; activo: string; sede_id: string; cantidad: number; desde: string; hasta: string; worker_ref: string | null;
  nombre: string | null; nombre_externo: string | null; destino: string | null; nota: string | null; estado: "reservada" | "en_curso" | "completada" | "cancelada";
  estado_efectivo: EstadoReserva; prestamo_id: string | null; creada_en: string; cancelada_en: string | null; motivo_cancelacion: string | null;
}
export const ROTULO_RESERVA: Record<EstadoReserva, string> = { reservada: "Reservada", en_curso: "Entregada", completada: "Completada", cancelada: "Cancelada", no_presentada: "No recogida" };

// Visitas ---------------------------------------------------------------------------------------

export interface ClienteFinal { id: string; nombre: string; contacto: string | null; telefono: string | null; correo: string | null; notas: string | null; activo: boolean; portal_token: string | null }
export interface Inmueble { id: string; cliente_id: string; sede_id: string; nombre: string; direccion: string | null; latitud: number | null; longitud: number | null; radio_m: number; notas: string | null; activo: boolean }
export interface DefMedicion { clave: string; etiqueta: string; unidad: string; min: number | null; max: number | null; obligatoria: boolean }
export interface Servicio { id: string; nombre: string; tareas: { texto: string }[]; mediciones: DefMedicion[]; fotos_antes_min: number; fotos_despues_min: number; firma_cliente_obligatoria: boolean; activo: boolean }
export interface Programacion {
  id: string; inmueble_id: string; servicio_id: string; sede_id: string; worker_ref: string | null; nombre: string | null; recurrencia: "semanal" | "mensual";
  cada_semanas: number; dias_semana: number[]; dia_mes: number | null; hora: string | null; desde: string; hasta: string | null; activa: boolean;
}
export type EstadoVisita = "programada" | "en_curso" | "cerrada" | "cancelada";
export interface VisitaFila {
  id: string; programacion_id: string | null; inmueble_id: string; inmueble: string; cliente_id: string; cliente: string; servicio_id: string; servicio: string;
  sede_id: string; worker_ref: string | null; nombre: string | null; fecha: string; hora: string | null; estado: EstadoVisita; llegada_en: string | null;
  geocerca: "dentro" | "fuera" | "desconocida" | null; salida_en: string | null; cerrada_en: string | null; fotos: number; incidencias: number; llegada_garantia?: number | null; geocerca_origen?: "servidor" | "cliente" | null;
  tareas_hechas: number; tareas_total: number; token: string | null;
}
export interface TareaVisita { id: string; texto: string; hecha: boolean; hecha_en?: string | null }
export interface FotoVisita { id: string; momento: "antes" | "despues" | "incidencia"; hora: string; descartada: boolean }
/** Visita completa tal como la entrega api.act_mis_visitas, la base de la ejecución en el móvil. */
export interface MiVisita {
  id: string; fecha: string; hora: string | null; estado: EstadoVisita; worker_ref: string | null;
  inmueble: { id: string; nombre: string; direccion: string | null; latitud: number | null; longitud: number | null; radio_m: number; notas: string | null };
  cliente: string; servicio: string; tareas: TareaVisita[]; mediciones_def: DefMedicion[]; mediciones: Record<string, number>;
  fotos_antes_min: number; fotos_despues_min: number; firma_cliente_obligatoria: boolean; llegada: string | null;
  geocerca: "dentro" | "fuera" | "desconocida" | null; cerrada_en: string | null; fotos: FotoVisita[];
  incidencias: { id: string; descripcion: string; urgente: boolean }[]; token: string | null;
}

/** Contenido del informe público (pub_visitas.informe). */
export interface InformePublico {
  empresa: { nombre: string; color: string; telefono: string | null; web: string | null; logo: string | null };
  cliente: string; inmueble: { nombre: string; direccion: string | null }; servicio: string; zona_horaria: string;
  fecha: string; llegada: string | null; salida: string | null; geocerca: string | null; duracion_min: number | null; tecnico: string | null;
  /** Cómo se comprobó la llegada (1 a 5): 1 declarada por el teléfono, 2 posición evaluada en el servidor, 3 a 5 con la llave del teléfono. Null en informes anteriores. */
  llegada_garantia?: number | null; llegada_origen?: "servidor" | "cliente" | null; llegada_con_llave?: boolean;
  tareas: { texto: string; hecha: boolean }[];
  mediciones: { etiqueta: string; unidad: string; valor: number; min: number | null; max: number | null }[];
  fotos: { archivo: string; momento: "antes" | "despues" | "incidencia"; hora: string; geocerca: string | null; latitud: number | null; longitud: number | null; leyenda: string | null }[];
  incidencias: { descripcion: string; urgente: boolean; foto: string | null }[];
  nota_tecnico: string | null; nota_cliente: string | null; firma_cliente: { archivo: string; nombre: string | null } | null;
  verificacion: { integro: boolean; hash: string; ancla_seq: number; ancla_fecha: string | null; motivos: string[] };
  generado_en: string;
}
export interface PortalPublico {
  empresa: InformePublico["empresa"]; cliente: string; inmuebles: { nombre: string; direccion: string | null }[];
  visitas: { fecha: string; inmueble: string; servicio: string; estado: EstadoVisita; tareas_hechas: number; tareas_total: number; incidencias: number; token: string | null }[];
}
