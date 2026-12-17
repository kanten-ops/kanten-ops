// Llamadas a la API de equipo. Cada función es una sola llamada al esquema api; las que escribe la persona desde el móvil llevan el
// identificador que genera el teléfono (idempotencia) y también se pueden poner en la cola sin red (ver ProveedorEquipo).
import { llamar, leer } from "../lib/api.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import type * as T from "./tipos.ts";

type C = Pick<ClienteKanten, "rpc" | "from">;
const rpc = <R>(c: C, fn: string, args: Record<string, unknown> = {}) => llamar<R>(c as ClienteKanten, fn, args);
const vista = <R>(c: C, nombre: string, orden?: string) => {
  const q = (c as ClienteKanten).from(nombre).select("*");
  return leer<R>(orden ? q.order(orden) : q);
};

export const equipoApi = {
  resumen: (c: C) => rpc<T.ResumenEquipo>(c, "equipo_resumen"),
  ajuste: (c: C) => rpc<T.AjusteEquipo>(c, "equipo_mi_ajuste"),
  guardarAjuste: (c: C, d: Partial<T.AjusteEquipo>) => rpc<T.AjusteEquipo>(c, "equipo_guardar_ajuste", { p_datos: d }),
  // Tareas
  misTareas: (c: C) => rpc<T.MiTarea[]>(c, "equipo_mis_tareas"),
  tareas: (c: C) => vista<T.FilaTarea>(c, "equipo_tareas", "vence_en"),
  detalleTarea: (c: C, id: string) => rpc<T.DetalleTarea>(c, "equipo_tarea_detalle", { p_tarea: id }),
  crearTarea: (c: C, datos: Record<string, unknown>) => rpc<{ id: string; asignados: number; repetido?: boolean }>(c, "equipo_crear_tarea", { p_datos: datos }),
  editarTarea: (c: C, id: string, datos: Record<string, unknown>) => rpc(c, "equipo_editar_tarea", { p_tarea: id, p_datos: datos }),
  reasignarTarea: (c: C, id: string, destinos: T.Destino[]) => rpc(c, "equipo_reasignar_tarea", { p_tarea: id, p_destinos: destinos }),
  archivarTarea: (c: C, id: string, archivar = true) => rpc<boolean>(c, "equipo_archivar_tarea", { p_tarea: id, p_archivar: archivar }),
  verificarTarea: (c: C, id: string, worker: string, nota?: string) => rpc(c, "equipo_tarea_verificar", { p_tarea: id, p_worker: worker, p_nota: nota ?? null }),
  reabrirTarea: (c: C, id: string, worker: string, motivo: string) => rpc(c, "equipo_tarea_reabrir", { p_tarea: id, p_worker: worker, p_motivo: motivo }),
  plantillas: (c: C) => vista<T.FilaPlantilla>(c, "equipo_plantillas", "nombre"),
  plantillasEstandar: (c: C) => rpc<T.PlantillaEstandar[]>(c, "equipo_plantillas_estandar"),
  importarEstandar: (c: C, codigo: string) => rpc<string>(c, "equipo_importar_plantilla_estandar", { p_codigo: codigo }),
  guardarPlantilla: (c: C, d: Record<string, unknown>) => rpc<string>(c, "equipo_guardar_plantilla", { p_datos: d }),
  series: (c: C) => vista<T.FilaSerie>(c, "equipo_series", "titulo"),
  guardarSerie: (c: C, d: Record<string, unknown>) => rpc<{ id: string; tareas_nuevas: number }>(c, "equipo_guardar_serie", { p_datos: d }),
  generarSeries: (c: C) => rpc<number>(c, "equipo_generar_series"),
  // Misiones
  misiones: (c: C) => vista<T.FilaMision>(c, "equipo_misiones", "nombre"),
  guardarMision: (c: C, d: Record<string, unknown>) => rpc<{ id: string }>(c, "equipo_guardar_mision", { p_datos: d }),
  estadoMision: (c: C, id: string, estado: string) => rpc<boolean>(c, "equipo_mision_estado", { p_mision: id, p_estado: estado }),
  detalleMision: (c: C, id: string) => rpc<T.DetalleMision>(c, "equipo_mision_detalle", { p_mision: id }),
  notaMision: (c: C, id: string, mision: string, texto: string) => rpc(c, "equipo_mision_nota", { p_id: id, p_mision: mision, p_texto: texto }),
  // Tablón
  miTablon: (c: C) => vista<T.AvisoMio>(c, "equipo_mi_tablon", "publicado_en"),
  avisos: (c: C) => vista<T.FilaAviso>(c, "equipo_avisos", "publicado_en"),
  detalleAviso: (c: C, id: string) => rpc<T.DetalleAviso>(c, "equipo_aviso_detalle", { p_aviso: id }),
  guardarAviso: (c: C, d: Record<string, unknown>) => rpc<{ id: string; estado: string; destinatarios?: number; correos_en_cola?: number }>(c, "equipo_guardar_aviso", { p_datos: d }),
  retirarAviso: (c: C, id: string) => rpc<boolean>(c, "equipo_retirar_aviso", { p_aviso: id }),
  seguimientoAviso: (c: C, id: string) => rpc<T.SeguimientoAviso>(c, "equipo_aviso_seguimiento", { p_aviso: id }),
  recordarAviso: (c: C, id: string) => rpc<{ recordados: number; correos_en_cola: number }>(c, "equipo_aviso_recordar", { p_aviso: id }),
  // Chat
  misCanales: (c: C) => rpc<T.Canal[]>(c, "equipo_mis_canales"),
  mensajes: (c: C, canal: string, o: { antes?: number | null; despues?: number | null; limite?: number } = {}) =>
    rpc<T.PaginaMensajes>(c, "equipo_mensajes", { p_canal: canal, p_antes_n: o.antes ?? null, p_despues_n: o.despues ?? null, p_limite: o.limite ?? 50 }),
  marcarLeido: (c: C, canal: string, n: number) => rpc<number>(c, "equipo_marcar_leido", { p_canal: canal, p_hasta_n: n }),
  silenciar: (c: C, canal: string, silenciar: boolean, soloMenciones = false) => rpc<boolean>(c, "equipo_silenciar_canal", { p_canal: canal, p_silenciar: silenciar, p_hasta: null, p_solo_menciones: soloMenciones }),
  directorio: (c: C) => rpc<T.PersonaChat[]>(c, "equipo_directorio"),
  miembros: (c: C, canal: string) => rpc<T.PersonaChat[]>(c, "equipo_miembros_canal", { p_canal: canal }),
  directo: (c: C, otro: string) => rpc<string>(c, "equipo_directo", { p_otro: otro }),
  crearCanal: (c: C, d: Record<string, unknown>) => rpc<{ id: string }>(c, "equipo_crear_canal", { p_datos: d }),
  editarMensaje: (c: C, id: string, texto: string) => rpc(c, "equipo_editar_mensaje", { p_mensaje: id, p_texto: texto }),
  borrarMensaje: (c: C, id: string) => rpc<boolean>(c, "equipo_borrar_mensaje", { p_mensaje: id }),
  moderar: (c: C, id: string, accion: string, motivo?: string) => rpc<{ estado: string }>(c, "equipo_moderar", { p_mensaje: id, p_accion: accion, p_motivo: motivo ?? null }),
  moderarUsuario: (c: C, canal: string, user: string, puede: boolean, motivo?: string) => rpc<boolean>(c, "equipo_moderar_usuario", { p_canal: canal, p_usuario: user, p_puede_escribir: puede, p_motivo: motivo ?? null }),
  canalesGestion: (c: C) => rpc<T.CanalGestion[]>(c, "equipo_canales_gestion"),
  ajustarCanal: (c: C, canal: string, d: Record<string, unknown>) => rpc<boolean>(c, "equipo_ajustar_canal", { p_canal: canal, p_datos: d }),
  archivarCanal: (c: C, canal: string, a = true) => rpc<boolean>(c, "equipo_archivar_canal", { p_canal: canal, p_archivar: a }),
  sincronizarCanal: (c: C, canal: string) => rpc(c, "equipo_sincronizar_canal", { p_canal: canal }),
  exportarCanal: (c: C, canal: string, desde: string | null, hasta: string | null, motivo: string) =>
    rpc<{ registro: string; mensajes: number; huella: string; contenido: string; canal: string }>(c, "equipo_exportar_canal", { p_canal: canal, p_desde: desde, p_hasta: hasta, p_motivo: motivo }),
  aplicarRetencion: (c: C) => rpc<{ mensajes: number; archivos: number }>(c, "equipo_aplicar_retencion"),
  moderacion: (c: C) => vista<{ id: number; canal: string | null; accion: string; motivo: string | null; creada_en: string; por: string }>(c, "equipo_moderacion", "creada_en"),
  exportaciones: (c: C) => vista<{ id: string; motivo: string; n_mensajes: number; huella: string; creada_en: string; por: string }>(c, "equipo_exportaciones", "creada_en"),
  retenciones: (c: C) => vista<{ id: number; n_mensajes: number; n_archivos: number; creada_en: string }>(c, "equipo_retenciones", "creada_en"),
  // Formularios
  formularios: (c: C) => vista<T.FilaFormulario>(c, "equipo_formularios", "nombre"),
  guardarFormulario: (c: C, d: Record<string, unknown>) => rpc<{ id: string; version: number }>(c, "equipo_guardar_formulario", { p_datos: d }),
  respuestas: (c: C, formulario: string) => rpc<T.RespuestasFormulario>(c, "equipo_respuestas", { p_formulario: formulario }),
  revisarRespuesta: (c: C, id: string) => rpc<boolean>(c, "equipo_revisar_respuesta", { p_respuesta: id }),
  // Archivos
  archivo: (c: C, id: string) => rpc<{ id: string; mime: string; nombre: string | null; bytes: number; huella: string; datos: string } | null>(c, "equipo_archivo", { p_id: id }),
};

/** Lo que la persona escribe desde el móvil: nombre de la función y argumentos, para la cola sin red. */
export type OpEquipo =
  | { fn: "equipo_tarea_iniciar"; args: { p_evento: string; p_tarea: string; p_hora_cliente: string } }
  | { fn: "equipo_tarea_item"; args: { p_evento: string; p_tarea: string; p_item: string; p_hecho: boolean; p_nota: string | null; p_fotos: T.ArchivoEnvio[]; p_hora_cliente: string } }
  | { fn: "equipo_tarea_completar"; args: { p_evento: string; p_tarea: string; p_nota: string | null; p_fotos: T.ArchivoEnvio[]; p_firma: T.FirmaEnvio | null; p_hora_cliente: string } }
  | { fn: "equipo_tarea_rechazar"; args: { p_evento: string; p_tarea: string; p_motivo: string; p_hora_cliente: string } }
  | { fn: "equipo_tarea_comentar"; args: { p_evento: string; p_tarea: string; p_texto: string; p_hora_cliente: string } }
  | { fn: "equipo_aviso_acusar"; args: { p_aviso: string } }
  | { fn: "equipo_aviso_leer"; args: { p_aviso: string } }
  | { fn: "equipo_enviar_mensaje"; args: { p_id: string; p_canal: string; p_texto: string; p_adjuntos: T.ArchivoEnvio[]; p_menciones: string[]; p_todos: boolean; p_respuesta_a: string | null; p_hora_cliente: string } }
  | { fn: "equipo_marcar_leido"; args: { p_canal: string; p_hasta_n: number } }
  | { fn: "equipo_responder_formulario"; args: { p_id: string; p_formulario: string; p_valores: Record<string, unknown>; p_archivos: T.ArchivoEnvio[]; p_sede: string | null; p_vinculo: Record<string, string>; p_hora_cliente: string } };
