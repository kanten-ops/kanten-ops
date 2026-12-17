// Llamadas al esquema api de nómina y hojas de horas. Cada función corresponde a una función o vista
// de la migración 20261225000100; los errores salen ya en castellano (src/lib/api.ts).
import { leer, llamar } from "../lib/api.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import type {
  ConfigNomina, EnvioGestoria, Festivo, FichaNomina, FilaHoja, HojaCompleta, InformeNomina, PerfilExport, PeriodoNomina,
  PlusNomina, ReglaRecargo, SaldoBolsa, Validacion, VerificacionHoja,
} from "./tipos.ts";

export const nomina = {
  config: (c: ClienteKanten) => llamar<ConfigNomina>(c, "nomina_config"),
  guardarConfig: (c: ClienteKanten, p: Partial<ConfigNomina>) => llamar<ConfigNomina>(c, "nomina_guardar_config", { p }),
  periodos: (c: ClienteKanten) => leer<PeriodoNomina>(c.from("nomina_periodos").select("*").order("desde", { ascending: false })),
  crearPeriodo: (c: ClienteKanten, desde: string, hasta: string, etiqueta: string | null) =>
    llamar<string>(c, "nomina_crear_periodo", { p_desde: desde, p_hasta: hasta, p_etiqueta: etiqueta }),
  borrarPeriodo: (c: ClienteKanten, id: string) => llamar<boolean>(c, "nomina_borrar_periodo", { p_id: id }),
  validar: (c: ClienteKanten, id: string) => llamar<Validacion>(c, "nomina_validar", { p_periodo: id }),
  informe: (c: ClienteKanten, id: string, sede: string | null = null, worker: string | null = null) =>
    llamar<InformeNomina>(c, "nomina_informe", { p_periodo: id, p_sede: sede, p_worker_ref: worker }),
  cerrar: (c: ClienteKanten, id: string, forzar: boolean, motivo: string | null) =>
    llamar<{ version: number; hash: string; n_lineas: number }>(c, "nomina_cerrar", { p_periodo: id, p_forzar: forzar, p_motivo: motivo }),
  reabrir: (c: ClienteKanten, id: string, motivo: string) => llamar(c, "nomina_reabrir", { p_periodo: id, p_motivo: motivo }),
  decidirCompensacion: (c: ClienteKanten, periodo: string, worker: string, modo: "pagar" | "recuperar", minutos: number | null = null) =>
    llamar<boolean>(c, "nomina_decidir_compensacion", { p_periodo: periodo, p_worker_ref: worker, p_modo: modo, p_minutos: minutos }),
  perfiles: async (c: ClienteKanten) => {
    await llamar(c, "nomina_asegurar_perfiles");
    return leer<PerfilExport>(c.from("nomina_perfiles").select("*").order("nombre"));
  },
  guardarPerfil: (c: ClienteKanten, p: Partial<PerfilExport>) => llamar<string>(c, "nomina_guardar_perfil", { p }),
  borrarPerfil: (c: ClienteKanten, id: string) => llamar<boolean>(c, "nomina_borrar_perfil", { p_id: id }),
  registrarEnvio: (c: ClienteKanten, a: { periodo: string; perfil: string; formato: "xlsx" | "csv"; destinatario: string | null; nombre: string; sha256: string; filas: number }) =>
    llamar<{ id: string; encolado: boolean; provisional: boolean }>(c, "nomina_registrar_envio", {
      p_periodo: a.periodo, p_perfil: a.perfil, p_formato: a.formato, p_destinatario: a.destinatario,
      p_archivo_nombre: a.nombre, p_sha256: a.sha256, p_n_filas: a.filas,
    }),
  envios: (c: ClienteKanten) => leer<EnvioGestoria>(c.from("nomina_envios").select("*").order("en", { ascending: false })),
  festivos: (c: ClienteKanten) => leer<Festivo>(c.from("nomina_festivos").select("*").order("fecha")),
  guardarFestivo: (c: ClienteKanten, f: { id: string | null; sede: string | null; fecha: string; nombre: string; tipo: string; ambito: string }) =>
    llamar<string>(c, "nomina_guardar_festivo", { p_id: f.id, p_sede: f.sede, p_fecha: f.fecha, p_nombre: f.nombre, p_tipo: f.tipo, p_ambito: f.ambito }),
  borrarFestivo: (c: ClienteKanten, id: string) => llamar<boolean>(c, "nomina_borrar_festivo", { p_id: id }),
  importarFestivos: (c: ClienteKanten, p: { fecha: string; nombre: string; tipo?: string; ambito?: string; sede_id?: string }[]) =>
    llamar<{ importados: number; repetidos: number }>(c, "nomina_importar_festivos", { p }),
  reglas: (c: ClienteKanten) => leer<ReglaRecargo>(c.from("nomina_reglas").select("*").order("nombre")),
  guardarRegla: (c: ClienteKanten, p: Partial<ReglaRecargo>) => llamar<string>(c, "nomina_guardar_regla", { p }),
  borrarRegla: (c: ClienteKanten, id: string) => llamar<boolean>(c, "nomina_borrar_regla", { p_id: id }),
  tolerancias: (c: ClienteKanten) => leer<{ sede_id: string; tolerancia_retraso_min: number | null; tolerancia_salida_min: number | null }>(c.from("nomina_tolerancias").select("*")),
  guardarToleranciaSede: (c: ClienteKanten, sede: string, retraso: number | null, salida: number | null) =>
    llamar<boolean>(c, "nomina_guardar_tolerancia_sede", { p_sede: sede, p_retraso: retraso, p_salida: salida }),
  fichas: (c: ClienteKanten) => leer<FichaNomina>(c.from("nomina_fichas").select("*").order("nombre")),
  guardarFicha: (c: ClienteKanten, f: { worker: string; codigo: string; centro: string; tipo: "horas" | "dias"; jornada: number | null }) =>
    llamar<boolean>(c, "nomina_guardar_ficha", { p_worker_ref: f.worker, p_codigo: f.codigo, p_centro: f.centro, p_tipo_jornada: f.tipo, p_jornada_min_dia: f.jornada }),
  pluses: (c: ClienteKanten) => leer<PlusNomina>(c.from("nomina_pluses").select("*").order("fecha", { ascending: false })),
  guardarPlus: (c: ClienteKanten, p: { worker: string; concepto: string; descripcion: string; cantidad: number; unidad: string; fecha: string }) =>
    llamar<string>(c, "nomina_guardar_plus", { p_worker_ref: p.worker, p_concepto: p.concepto, p_descripcion: p.descripcion, p_cantidad: p.cantidad, p_unidad: p.unidad, p_fecha: p.fecha }),
  anularPlus: (c: ClienteKanten, id: string) => llamar<boolean>(c, "nomina_anular_plus", { p_id: id }),
  bolsa: (c: ClienteKanten, worker: string | null = null) => llamar<SaldoBolsa[]>(c, "nomina_bolsa", { p_worker_ref: worker }),
  usarBolsa: (c: ClienteKanten, worker: string, minutos: number, fecha: string, motivo: string | null) =>
    llamar<{ saldo_min: number }>(c, "nomina_usar_bolsa", { p_worker_ref: worker, p_minutos: minutos, p_fecha: fecha, p_motivo: motivo }),
};

export const hojas = {
  lista: (c: ClienteKanten) => leer<FilaHoja>(c.from("hojas").select("*").order("desde", { ascending: false }).order("creada_en", { ascending: false })),
  crear: (c: ClienteKanten, a: { trabajadores: string[]; desde: string; hasta: string; periodicidad: string; modo: string; enviar: boolean; correos: Record<string, string>; mensaje: string | null }) =>
    llamar<{ creadas: string[]; omitidas: { worker_ref: string; motivo: string }[] }>(c, "hoja_crear", {
      p_trabajadores: a.trabajadores, p_desde: a.desde, p_hasta: a.hasta, p_periodicidad: a.periodicidad, p_modo: a.modo,
      p_enviar: a.enviar, p_correos: a.correos, p_mensaje: a.mensaje,
    }),
  enviar: (c: ClienteKanten, id: string) => llamar<boolean>(c, "hoja_enviar", { p_id: id }),
  anular: (c: ClienteKanten, id: string, motivo: string) => llamar<boolean>(c, "hoja_anular", { p_id: id, p_motivo: motivo }),
  obtener: (c: ClienteKanten, id: string) => llamar<HojaCompleta>(c, "hoja_obtener", { p_id: id }),
  firmar: (c: ClienteKanten, ids: string[], pngBase64: string, declaracion?: string) =>
    llamar<{ id: string; estado: string; motivo?: string }[]>(c, "hoja_firmar", declaracion ? { p_ids: ids, p_firma_png: pngBase64, p_declaracion: declaracion } : { p_ids: ids, p_firma_png: pngBase64 }),
  rechazar: (c: ClienteKanten, id: string, motivo: string) => llamar<boolean>(c, "hoja_rechazar", { p_id: id, p_motivo: motivo }),
  registrarPdf: (c: ClienteKanten, id: string, fase: "sin_firma" | "firmado", sha256: string) =>
    llamar<boolean>(c, "hoja_registrar_pdf", { p_id: id, p_fase: fase, p_sha256: sha256 }),
  verificar: (c: ClienteKanten, id: string) => llamar<VerificacionHoja>(c, "hoja_verificar", { p_id: id }),
  procesarRecordatorios: (c: ClienteKanten) => llamar<{ encolados: number; cancelados: number }>(c, "hoja_procesar_recordatorios"),
};
