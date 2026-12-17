// Tipos de lo que devuelve la API de equipo (tareas y misiones, tablón, chat y formularios).
export type Prioridad = "baja" | "normal" | "alta" | "urgente";
export type EstadoTarea = "pendiente" | "en_curso" | "hecha" | "rechazada";
export type ModoFirma = "no" | "opcional" | "obligatoria";
export type TipoDestino = "persona" | "puesto" | "equipo" | "sede" | "todos";
export interface Destino { tipo: TipoDestino; ref: string | null }
export interface ItemDef { texto: string; obligatorio?: boolean; foto_obligatoria?: boolean; nota_obligatoria?: boolean }

export interface ArchivoEnvio { id: string; b64: string; nombre?: string; campo?: string }
export interface FirmaEnvio { id: string; png: string; nombre?: string }

export interface ItemMio { id: string; texto: string; obligatorio: boolean; foto_obligatoria: boolean; nota_obligatoria: boolean; hecho: boolean; nota: string | null; n_fotos: number }
export interface ComentarioTarea { id: string; texto: string; creado_en: string; mio: boolean; autor: string }
export interface MiTarea {
  id: string; titulo: string; descripcion: string | null; tipo: "tarea" | "lista"; prioridad: Prioridad; sede_id: string | null;
  comienza_en: string | null; vence_en: string | null; foto_obligatoria: boolean; nota_obligatoria: boolean; firma: ModoFirma; modo: "cada_uno" | "cualquiera";
  estado: EstadoTarea; mi_estado: EstadoTarea; mi_nota: string | null; rechazo_motivo: string | null; terminada_en: string | null; verificada: boolean;
  mision_id: string | null; mision: string | null; turno_ref: string | null; visita_id: string | null; vencida: boolean; n_fotos: number; firmada: boolean;
  items: ItemMio[]; comentarios: ComentarioTarea[];
}

export interface FilaTarea {
  id: string; mision_id: string | null; serie_id: string | null; titulo: string; tipo: "tarea" | "lista"; prioridad: Prioridad; sede_id: string | null;
  comienza_en: string | null; vence_en: string | null; estado: EstadoTarea; foto_obligatoria: boolean; nota_obligatoria: boolean; firma: ModoFirma;
  modo: string; turno_ref: string | null; visita_id: string | null; rep_modo: string; verificada_en: string | null; creada_en: string; cerrada_en: string | null;
  archivada_en: string | null; n_asignados: number; n_hechas: number; n_rechazadas: number; n_items: number; vencida: boolean;
}
export interface Avance { total: number; hechas: number; en_curso: number; pendientes: number; rechazadas: number; vencidas: number; porcentaje: number }
export interface FilaMision {
  id: string; nombre: string; descripcion: string | null; sede_id: string | null; proyecto_id: string | null; responsable_worker: string | null; estado: string;
  prioridad: Prioridad; inicio: string | null; fin_prevista: string | null; color: string; proyecto: string | null; avance: Avance;
}
export interface FilaPlantilla {
  id: string; nombre: string; sector: string; descripcion: string | null; tipo: "tarea" | "lista"; prioridad: Prioridad; foto_obligatoria: boolean;
  nota_obligatoria: boolean; firma: ModoFirma; duracion_min: number | null; items: (ItemDef & { id?: string })[]; activa: boolean; origen: string; codigo_estandar: string | null;
}
export interface FilaSerie { id: string; titulo: string; sede_id: string | null; recurrencia: string; cada: number; dias_semana: number[]; dia_mes: number | null; hora_limite: string; desde: string; hasta: string | null; activa: boolean }
export interface PlantillaEstandar { codigo: string; nombre: string; sector: string; descripcion: string; tipo: "tarea" | "lista"; items: string[] }

export interface DetalleTarea {
  tarea: Record<string, unknown> & { id: string; titulo: string; estado: EstadoTarea; sede_id: string | null; mision: string | null; descripcion: string | null; vence_en: string | null; prioridad: Prioridad; foto_obligatoria: boolean; nota_obligatoria: boolean; firma: ModoFirma };
  destinos: Destino[];
  asignados: { worker_ref: string; estado: EstadoTarea; iniciada_en: string | null; terminada_en: string | null; nota: string | null; rechazo_motivo: string | null; verificada_en: string | null; firma_id: string | null }[];
  items: { id: string; texto: string; obligatorio: boolean; estados: { worker_ref: string; hecho: boolean; nota: string | null }[] }[];
  eventos: { id: string; tipo: string; worker_ref: string | null; item_id: string | null; nota: string | null; creado_en: string; autor: string; firma_id: string | null; archivos: { id: string; nombre: string | null; mime: string; bytes: number }[] }[];
}
export interface DetalleMision {
  mision: { id: string; nombre: string; descripcion: string | null; estado: string; proyecto: string | null; cliente: string | null; responsable_worker: string | null; fin_prevista: string | null; color: string };
  avance: Avance;
  tareas: { id: string; titulo: string; estado: EstadoTarea; vence_en: string | null; vencida: boolean; asignados: number; hechas: number }[];
  notas: { id: string; texto: string; creada_en: string; autor: string }[];
}

export interface AvisoMio { id: string; titulo: string; cuerpo: string; nivel: "info" | "importante" | "urgente"; fijado: boolean; acuse_obligatorio: boolean; publicado_en: string; caduca_en: string | null; leido_en: string | null; acuse_en: string | null; n_adjuntos: number; autor: string }
export interface FilaAviso { id: string; titulo: string; cuerpo: string; nivel: string; sede_id: string | null; fijado: boolean; acuse_obligatorio: boolean; enviar_correo: boolean; estado: string; publicado_en: string | null; caduca_en: string | null; n_destinatarios: number; n_leidos: number; n_acuses: number }
export interface DetalleAviso extends Omit<AvisoMio, "leido_en" | "acuse_en" | "n_adjuntos"> { estado: string; adjuntos: { id: string; nombre: string | null; mime: string; bytes: number }[]; destinos: { tipo: string; ref: string | null; rol: string | null }[] }
export interface SeguimientoAviso { acuse_obligatorio: boolean; destinatarios: { user_id: string; nombre: string; leido_en: string | null; acuse_en: string | null; recordado_en: string | null }[] }

export interface Canal {
  id: string; tipo: "general" | "sede" | "equipo" | "proyecto" | "personalizado" | "directo"; nombre: string; otro_user: string | null; sede_id: string | null;
  solo_lectura: boolean; bloqueado: boolean; retencion_dias: number | null; silenciado: boolean; silenciado_hasta: string | null; solo_menciones: boolean;
  puede_escribir: boolean; soy_moderador: boolean; ultimo_n: number; ultimo_en: string | null; leido_hasta_n: number; no_leidos: number; menciones: number; extracto: string | null;
}
export interface Mensaje {
  id: string; n: number; autor: string; autor_nombre: string; mio: boolean; estado: "visible" | "oculto" | "borrado"; fijado: boolean; texto: string | null;
  respuesta_a: string | null; respuesta_extracto: string | null; respuesta_autor: string | null; menciones: string[]; mencion_todos: boolean; me_mencionan: boolean;
  creado_en: string; editado_en: string | null; adjuntos: { id: string; nombre: string | null; mime: string; bytes: number }[];
  /** Solo en pantalla: aún no confirmado por el servidor. */
  pendiente?: boolean;
}
export interface PaginaMensajes { mensajes: Mensaje[]; hay_mas: boolean; ultimo_n: number; moderador: boolean }
export interface PersonaChat { user_id: string; nombre: string; rol: string; puede_escribir?: boolean }
export interface CanalGestion { id: string; tipo: string; nombre: string; sede_id: string | null; automatico: boolean; solo_lectura: boolean; bloqueado: boolean; retencion_dias: number | null; miembros: number; mensajes: number; ultimo_en: string | null; archivado_en: string | null; soy_miembro: boolean }
export interface AjusteEquipo { chat_activo: boolean; directos_activos: boolean; retencion_canal_dias: number | null; retencion_directo_dias: number | null; no_purgar_fijados: boolean; admin_modera_directos: boolean; supervisor_modera: boolean; max_menciones_todos: number; editar_mensaje_min: number; avisos_por_correo: boolean }

export type TipoCampo = "texto" | "nota" | "numero" | "si_no" | "opcion" | "multiple" | "fecha" | "foto" | "firma" | "aprobado";
export interface Campo { id: string; tipo: TipoCampo; etiqueta: string; obligatorio?: boolean; ayuda?: string; opciones?: string[]; min?: number; max?: number }
export interface FilaFormulario { id: string; nombre: string; tipo: string; descripcion: string | null; sede_id: string | null; version: number; campos: Campo[]; roles: string[]; activo: boolean; n_respuestas: number }
export interface RespuestasFormulario {
  formulario: { id: string; nombre: string; tipo: string; version: number };
  versiones: Record<string, Campo[]>;
  filas: { id: string; version: number; sede_id: string | null; autor: string; mia: boolean; creada_en: string; valores: Record<string, unknown>; estado: string; archivos: { id: string; campo: string }[] }[];
}
export interface ResumenEquipo { tareas: number; tareas_vencidas: number; avisos_sin_leer: number; avisos_sin_acuse: number; chat: number; menciones: number }
export const RESUMEN_VACIO: ResumenEquipo = { tareas: 0, tareas_vencidas: 0, avisos_sin_leer: 0, avisos_sin_acuse: 0, chat: 0, menciones: 0 };
