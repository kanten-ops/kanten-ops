// Llamadas del módulo de horas por cliente. Todas pasan por el esquema api: el servidor decide qué ve cada rol.
import { leer, llamar } from "../lib/api.ts";
import type { ClienteKanten } from "../lib/supabase.ts";
import type {
  AjusteHoras, Cliente, CosteHora, Correccion, Facturado, FilaImputacion, InformeHoras, PermisosHoras, Proyecto, Servicio, Tarifa, TurnoHoras,
} from "./tipos.ts";

export const horas = {
  permisos: (c: ClienteKanten) => llamar<PermisosHoras>(c, "horas_mis_permisos"),
  ajuste: (c: ClienteKanten) => llamar<AjusteHoras>(c, "horas_ajuste"),
  guardarAjuste: (c: ClienteKanten, p: Partial<AjusteHoras>) => llamar<AjusteHoras>(c, "horas_guardar_ajuste", { p }),
  informe: (c: ClienteKanten, f: { desde: string; hasta: string; sede?: string | null; cliente?: string | null; servicio?: string | null; detalle?: boolean }) =>
    llamar<InformeHoras>(c, "horas_informe", { p_desde: f.desde, p_hasta: f.hasta, p_sede: f.sede || null, p_cliente: f.cliente || null, p_servicio: f.servicio || null, p_detalle_trabajador: !!f.detalle }),
  imputaciones: (c: ClienteKanten, f: { desde: string; hasta: string; sede?: string | null; worker?: string | null; servicio?: string | null }) =>
    llamar<FilaImputacion[]>(c, "horas_imputaciones", { p_desde: f.desde, p_hasta: f.hasta, p_sede: f.sede || null, p_worker_ref: f.worker || null, p_servicio: f.servicio || null }),
  turnos: (c: ClienteKanten, desde: string, hasta: string, sede?: string | null) => llamar<TurnoHoras[]>(c, "horas_turnos", { p_desde: desde, p_hasta: hasta, p_sede: sede || null }),
  asignarTurno: (c: ClienteKanten, turno: string, servicio: string | null) => llamar<boolean>(c, "horas_asignar_turno", { p_turno_ref: turno, p_servicio: servicio }),
  guardarCliente: (c: ClienteKanten, x: { id?: string | null; nombre: string; codigo?: string | null; notas?: string | null; activo?: boolean }) =>
    llamar<string>(c, "horas_guardar_cliente", { p_id: x.id ?? null, p_nombre: x.nombre, p_codigo: x.codigo ?? null, p_cliente_final: null, p_notas: x.notas ?? null, p_activo: x.activo ?? true }),
  importarClientes: (c: ClienteKanten) => llamar<number>(c, "horas_importar_clientes"),
  guardarServicio: (c: ClienteKanten, p: Record<string, unknown>) => llamar<string>(c, "horas_guardar_servicio", { p }),
  guardarTarifa: (c: ClienteKanten, x: { servicio: string; tipo: string; importe: number; desde: string; motivo?: string }) =>
    llamar<string>(c, "horas_guardar_tarifa", { p_servicio: x.servicio, p_tipo: x.tipo, p_importe: x.importe, p_desde: x.desde, p_motivo: x.motivo ?? null }),
  guardarCoste: (c: ClienteKanten, x: { worker: string; coste: number; desde: string; motivo?: string }) =>
    llamar<string>(c, "horas_guardar_coste", { p_worker_ref: x.worker, p_coste_hora: x.coste, p_desde: x.desde, p_motivo: x.motivo ?? null }),
  importarCostes: (c: ClienteKanten, filas: { worker_ref: string; coste_hora: number; desde: string; motivo?: string }[]) => llamar<number>(c, "horas_importar_costes", { p: filas }),
  guardarFacturado: (c: ClienteKanten, x: { servicio: string; mes: string; importe: number | null; referencia?: string; nota?: string }) =>
    llamar<string>(c, "horas_guardar_facturado", { p_servicio: x.servicio, p_mes: x.mes, p_importe: x.importe, p_referencia: x.referencia ?? null, p_nota: x.nota ?? null }),
  importarFacturado: (c: ClienteKanten, filas: { servicio_id: string; mes: string; importe: number; referencia?: string }[]) => llamar<number>(c, "horas_importar_facturado", { p: filas }),
  corregir: (c: ClienteKanten, x: { id: string; tipo: "reasignar" | "anadir" | "quitar"; worker: string; fecha: string; origen: string | null; destino: string | null; minutos: number; motivo: string }) =>
    llamar<string>(c, "horas_corregir", { p_id: x.id, p_tipo: x.tipo, p_worker_ref: x.worker, p_fecha: x.fecha, p_origen: x.origen, p_destino: x.destino, p_minutos: x.minutos, p_motivo: x.motivo }),
  revertir: (c: ClienteKanten, grupo: string, motivo: string, id: string) => llamar<string>(c, "horas_revertir_correccion", { p_grupo: grupo, p_motivo: motivo, p_id: id }),
  clientes: (c: ClienteKanten) => leer<Cliente>(c.from("horas_clientes").select("*").order("nombre")),
  servicios: (c: ClienteKanten) => leer<Servicio>(c.from("horas_servicios").select("*").order("nombre")),
  tarifas: (c: ClienteKanten) => leer<Tarifa>(c.from("horas_tarifas").select("*").order("vigente_desde", { ascending: false })),
  costes: (c: ClienteKanten) => leer<CosteHora>(c.from("horas_costes").select("*").order("vigente_desde", { ascending: false })),
  facturado: (c: ClienteKanten) => leer<Facturado>(c.from("horas_facturado").select("*").order("mes", { ascending: false }).order("creado_en", { ascending: false })),
  correcciones: (c: ClienteKanten, desde: string, hasta: string) => leer<Correccion>(c.from("horas_correcciones").select("*").gte("fecha", desde).lte("fecha", hasta).order("creado_en", { ascending: false })),
  proyectos: (c: ClienteKanten) => leer<Proyecto>(c.from("proyectos").select("id,nombre,cliente").order("nombre")),
};
