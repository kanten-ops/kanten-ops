// Llamadas al esquema api de nómina y hojas de horas. Cada función corresponde a una función o vista
// de la migración 20261225000100; los errores salen ya en castellano (src/lib/api.ts).
import { leer, llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type {
  CalculoFiniquito, DocumentoCompleto, DocumentoNuevo, EstadoPlanificador, FilaDocumento, FilaFiniquito, FilaFirmante, FiniquitoCompleto, Plantilla,
  PlantillaAplicada, VerificacionDocumento, VerificacionFiniquito,
  ConfigNomina, EnvioGestoria, Festivo, FichaNomina, FilaHoja, HojaCompleta, InformeNomina, PerfilExport, PeriodoNomina,
  PlusNomina, ReglaRecargo, SaldoBolsa, Validacion, VerificacionHoja,
} from "./tipos.ts";

export const nomina = {
  config: (c: ClienteOps) => llamar<ConfigNomina>(c, "nomina_config"),
  guardarConfig: (c: ClienteOps, p: Partial<ConfigNomina>) => llamar<ConfigNomina>(c, "nomina_guardar_config", { p }),
  periodos: (c: ClienteOps) => leer<PeriodoNomina>(c.from("nomina_periodos").select("*").order("desde", { ascending: false })),
  crearPeriodo: (c: ClienteOps, desde: string, hasta: string, etiqueta: string | null) =>
    llamar<string>(c, "nomina_crear_periodo", { p_desde: desde, p_hasta: hasta, p_etiqueta: etiqueta }),
  borrarPeriodo: (c: ClienteOps, id: string) => llamar<boolean>(c, "nomina_borrar_periodo", { p_id: id }),
  validar: (c: ClienteOps, id: string) => llamar<Validacion>(c, "nomina_validar", { p_periodo: id }),
  informe: (c: ClienteOps, id: string, sede: string | null = null, worker: string | null = null) =>
    llamar<InformeNomina>(c, "nomina_informe", { p_periodo: id, p_sede: sede, p_worker_ref: worker }),
  cerrar: (c: ClienteOps, id: string, forzar: boolean, motivo: string | null) =>
    llamar<{ version: number; hash: string; n_lineas: number }>(c, "nomina_cerrar", { p_periodo: id, p_forzar: forzar, p_motivo: motivo }),
  reabrir: (c: ClienteOps, id: string, motivo: string) => llamar(c, "nomina_reabrir", { p_periodo: id, p_motivo: motivo }),
  decidirCompensacion: (c: ClienteOps, periodo: string, worker: string, modo: "pagar" | "recuperar", minutos: number | null = null) =>
    llamar<boolean>(c, "nomina_decidir_compensacion", { p_periodo: periodo, p_worker_ref: worker, p_modo: modo, p_minutos: minutos }),
  perfiles: async (c: ClienteOps) => {
    await llamar(c, "nomina_asegurar_perfiles");
    return leer<PerfilExport>(c.from("nomina_perfiles").select("*").order("nombre"));
  },
  guardarPerfil: (c: ClienteOps, p: Partial<PerfilExport>) => llamar<string>(c, "nomina_guardar_perfil", { p }),
  borrarPerfil: (c: ClienteOps, id: string) => llamar<boolean>(c, "nomina_borrar_perfil", { p_id: id }),
  registrarEnvio: (c: ClienteOps, a: { periodo: string; perfil: string; formato: "xlsx" | "csv"; destinatario: string | null; nombre: string; sha256: string; filas: number }) =>
    llamar<{ id: string; encolado: boolean; provisional: boolean }>(c, "nomina_registrar_envio", {
      p_periodo: a.periodo, p_perfil: a.perfil, p_formato: a.formato, p_destinatario: a.destinatario,
      p_archivo_nombre: a.nombre, p_sha256: a.sha256, p_n_filas: a.filas,
    }),
  envios: (c: ClienteOps) => leer<EnvioGestoria>(c.from("nomina_envios").select("*").order("en", { ascending: false })),
  festivos: (c: ClienteOps) => leer<Festivo>(c.from("nomina_festivos").select("*").order("fecha")),
  guardarFestivo: (c: ClienteOps, f: { id: string | null; sede: string | null; fecha: string; nombre: string; tipo: string; ambito: string }) =>
    llamar<string>(c, "nomina_guardar_festivo", { p_id: f.id, p_sede: f.sede, p_fecha: f.fecha, p_nombre: f.nombre, p_tipo: f.tipo, p_ambito: f.ambito }),
  borrarFestivo: (c: ClienteOps, id: string) => llamar<boolean>(c, "nomina_borrar_festivo", { p_id: id }),
  importarFestivos: (c: ClienteOps, p: { fecha: string; nombre: string; tipo?: string; ambito?: string; sede_id?: string }[]) =>
    llamar<{ importados: number; repetidos: number }>(c, "nomina_importar_festivos", { p }),
  reglas: (c: ClienteOps) => leer<ReglaRecargo>(c.from("nomina_reglas").select("*").order("nombre")),
  guardarRegla: (c: ClienteOps, p: Partial<ReglaRecargo>) => llamar<string>(c, "nomina_guardar_regla", { p }),
  borrarRegla: (c: ClienteOps, id: string) => llamar<boolean>(c, "nomina_borrar_regla", { p_id: id }),
  tolerancias: (c: ClienteOps) => leer<{ sede_id: string; tolerancia_retraso_min: number | null; tolerancia_salida_min: number | null; comunidad: string | null }>(c.from("nomina_tolerancias").select("*")),
  guardarComunidadSede: (c: ClienteOps, sede: string, comunidad: string | null) =>
    llamar<boolean>(c, "nomina_guardar_comunidad_sede", { p_sede: sede, p_comunidad: comunidad }),
  importarCalendario: (c: ClienteOps, a: { comunidad: string; anio: number; festivos: { fecha: string; nombre: string; ambito: string }[]; fuente: string; sedes: string[] }) =>
    llamar<{ sedes: number; insertados: number; actualizados: number; respetados_manuales: number }>(c, "nomina_importar_calendario", {
      p_comunidad: a.comunidad, p_anio: a.anio, p_festivos: a.festivos, p_fuente: a.fuente, p_sedes: a.sedes,
    }),
  quitarCalendario: (c: ClienteOps, anio: number, sedes: string[]) => llamar<number>(c, "nomina_quitar_calendario", { p_anio: anio, p_sedes: sedes }),
  planificador: (c: ClienteOps) => llamar<EstadoPlanificador>(c, "nomina_planificador"),
  guardarToleranciaSede: (c: ClienteOps, sede: string, retraso: number | null, salida: number | null) =>
    llamar<boolean>(c, "nomina_guardar_tolerancia_sede", { p_sede: sede, p_retraso: retraso, p_salida: salida }),
  fichas: (c: ClienteOps) => leer<FichaNomina>(c.from("nomina_fichas").select("*").order("nombre")),
  guardarFicha: (c: ClienteOps, f: { worker: string; codigo: string; centro: string; tipo: "horas" | "dias"; jornada: number | null }) =>
    llamar<boolean>(c, "nomina_guardar_ficha", { p_worker_ref: f.worker, p_codigo: f.codigo, p_centro: f.centro, p_tipo_jornada: f.tipo, p_jornada_min_dia: f.jornada }),
  pluses: (c: ClienteOps) => leer<PlusNomina>(c.from("nomina_pluses").select("*").order("fecha", { ascending: false })),
  guardarPlus: (c: ClienteOps, p: { worker: string; concepto: string; descripcion: string; cantidad: number; unidad: string; fecha: string }) =>
    llamar<string>(c, "nomina_guardar_plus", { p_worker_ref: p.worker, p_concepto: p.concepto, p_descripcion: p.descripcion, p_cantidad: p.cantidad, p_unidad: p.unidad, p_fecha: p.fecha }),
  anularPlus: (c: ClienteOps, id: string) => llamar<boolean>(c, "nomina_anular_plus", { p_id: id }),
  bolsa: (c: ClienteOps, worker: string | null = null) => llamar<SaldoBolsa[]>(c, "nomina_bolsa", { p_worker_ref: worker }),
  usarBolsa: (c: ClienteOps, worker: string, minutos: number, fecha: string, motivo: string | null) =>
    llamar<{ saldo_min: number }>(c, "nomina_usar_bolsa", { p_worker_ref: worker, p_minutos: minutos, p_fecha: fecha, p_motivo: motivo }),
};

export const hojas = {
  lista: (c: ClienteOps) => leer<FilaHoja>(c.from("hojas").select("*").order("desde", { ascending: false }).order("creada_en", { ascending: false })),
  crear: (c: ClienteOps, a: { trabajadores: string[]; desde: string; hasta: string; periodicidad: string; modo: string; enviar: boolean; correos: Record<string, string>; mensaje: string | null }) =>
    llamar<{ creadas: string[]; omitidas: { worker_ref: string; motivo: string }[] }>(c, "hoja_crear", {
      p_trabajadores: a.trabajadores, p_desde: a.desde, p_hasta: a.hasta, p_periodicidad: a.periodicidad, p_modo: a.modo,
      p_enviar: a.enviar, p_correos: a.correos, p_mensaje: a.mensaje,
    }),
  enviar: (c: ClienteOps, id: string) => llamar<boolean>(c, "hoja_enviar", { p_id: id }),
  anular: (c: ClienteOps, id: string, motivo: string) => llamar<boolean>(c, "hoja_anular", { p_id: id, p_motivo: motivo }),
  obtener: (c: ClienteOps, id: string) => llamar<HojaCompleta>(c, "hoja_obtener", { p_id: id }),
  firmar: (c: ClienteOps, ids: string[], pngBase64: string, declaracion?: string) =>
    llamar<{ id: string; estado: string; motivo?: string }[]>(c, "hoja_firmar", declaracion ? { p_ids: ids, p_firma_png: pngBase64, p_declaracion: declaracion } : { p_ids: ids, p_firma_png: pngBase64 }),
  rechazar: (c: ClienteOps, id: string, motivo: string) => llamar<boolean>(c, "hoja_rechazar", { p_id: id, p_motivo: motivo }),
  registrarPdf: (c: ClienteOps, id: string, fase: "sin_firma" | "firmado", sha256: string) =>
    llamar<boolean>(c, "hoja_registrar_pdf", { p_id: id, p_fase: fase, p_sha256: sha256 }),
  verificar: (c: ClienteOps, id: string) => llamar<VerificacionHoja>(c, "hoja_verificar", { p_id: id }),
  procesarRecordatorios: (c: ClienteOps) => llamar<{ encolados: number; cancelados: number; documentos?: { recordados: number } }>(c, "hoja_procesar_recordatorios"),
};

export const documentos = {
  lista: (c: ClienteOps) => leer<FilaDocumento>(c.from("documentos").select("*").order("publicado_en", { ascending: false })),
  firmantes: (c: ClienteOps, id?: string) => {
    const q = c.from("documento_firmantes").select("*").order("orden");
    return leer<FilaFirmante>(id ? q.eq("documento_id", id) : q);
  },
  publicar: (c: ClienteOps, items: DocumentoNuevo[]) =>
    llamar<{ creados: string[]; omitidos: { worker_ref: string; titulo: string; motivo: string }[] }>(c, "documento_publicar", { p_items: items }),
  obtener: (c: ClienteOps, id: string) => llamar<DocumentoCompleto>(c, "documento_obtener", { p_id: id }),
  firmar: (c: ClienteOps, ids: string[], pngBase64: string, declaracion?: string) =>
    llamar<{ id: string; estado: string; motivo?: string; faltan?: number }[]>(c, "documento_firmar",
      declaracion ? { p_ids: ids, p_firma_png: pngBase64, p_declaracion: declaracion } : { p_ids: ids, p_firma_png: pngBase64 }),
  rechazar: (c: ClienteOps, id: string, motivo: string) => llamar<boolean>(c, "documento_rechazar", { p_id: id, p_motivo: motivo }),
  anular: (c: ClienteOps, id: string, motivo: string) => llamar<boolean>(c, "documento_anular", { p_id: id, p_motivo: motivo }),
  registrarJustificante: (c: ClienteOps, id: string, sha256: string) => llamar<boolean>(c, "documento_registrar_justificante", { p_id: id, p_sha256: sha256 }),
  verificar: (c: ClienteOps, id: string) => llamar<VerificacionDocumento>(c, "documento_verificar", { p_id: id }),
};

export const plantillas = {
  lista: (c: ClienteOps) => leer<Plantilla>(c.from("plantillas").select("*").order("nombre").order("version", { ascending: false })),
  guardar: (c: ClienteOps, a: { nombre: string; tipo: Plantilla["tipo"]; texto: string; origen?: string | null; sha256?: string | null }) =>
    llamar<{ id: string; version: number; marcadores: string[] }>(c, "nomina_plantilla_guardar", {
      p_nombre: a.nombre, p_tipo: a.tipo, p_texto: a.texto, p_origen_archivo: a.origen ?? null, p_origen_sha256: a.sha256 ?? null,
    }),
  retirar: (c: ClienteOps, id: string) => llamar<boolean>(c, "nomina_plantilla_retirar", { p_id: id }),
  aplicar: (c: ClienteOps, id: string, trabajadores: string[], extra: Record<string, string> = {}) =>
    llamar<PlantillaAplicada[]>(c, "nomina_plantilla_aplicar", { p_id: id, p_trabajadores: trabajadores, p_extra: extra }),
};

export const finiquitos = {
  lista: (c: ClienteOps) => leer<FilaFiniquito>(c.from("nomina_finiquitos").select("*").order("cerrado_en", { ascending: false })),
  calcular: (c: ClienteOps, worker: string, baja: string, desde: string | null = null) =>
    llamar<CalculoFiniquito>(c, "nomina_finiquito_calcular", { p_worker_ref: worker, p_fecha_baja: baja, p_desde: desde }),
  cerrar: (c: ClienteOps, a: { worker: string; baja: string; motivo: string; desde: string | null; manuales: unknown[]; liquidarBolsa: boolean }) =>
    llamar<{ id: string; hash: string; auditoria_seq: number; totales: { a_favor_eur: number; a_cargo_eur: number; neto_eur: number }; bolsa_liquidada_min: number }>(
      c, "nomina_finiquito_cerrar", { p_worker_ref: a.worker, p_fecha_baja: a.baja, p_motivo: a.motivo, p_desde: a.desde, p_manuales: a.manuales, p_liquidar_bolsa: a.liquidarBolsa }),
  anular: (c: ClienteOps, id: string, motivo: string) => llamar<boolean>(c, "nomina_finiquito_anular", { p_id: id, p_motivo: motivo }),
  verificar: (c: ClienteOps, id: string) => llamar<VerificacionFiniquito>(c, "nomina_finiquito_verificar", { p_id: id }),
  obtener: (c: ClienteOps, id: string) => llamar<FiniquitoCompleto>(c, "nomina_finiquito_obtener", { p_id: id }),
};
