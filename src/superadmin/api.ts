// Llamadas de la consola del superadministrador. Cada una es una sola llamada al esquema api: PostgREST solo expone api. Las sesiones de
// soporte, el resumen de soporte, la auditoría de plataforma, la lista de empresas con su plan y la búsqueda de cuenta para el alta las
// ofrece el servidor desde la migración 20270117000100; si una falta, el error se muestra tal cual en lugar de simular datos.
import { llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { AgenteRegistrado, BusquedaCuenta, DatosAlta, EmpresaBasica, EmpresaGratis, FilaAuditoria, FilaEmpresaPlan, ResumenSoporte, SesionSoporte } from "./tipos.ts";

type C = Pick<ClienteOps, "rpc">;
const rpc = <R>(c: C, fn: string, args: Record<string, unknown> = {}) => llamar<R>(c as ClienteOps, fn, args);

export const superadminApi = {
  empresas: (c: C) => rpc<EmpresaBasica[]>(c, "plataforma_empresas"),
  gratis: async (c: C) => (await rpc<{ empresas: EmpresaGratis[] }>(c, "plataforma_gratis_panel")).empresas,
  alta: (c: C, d: DatosAlta) => rpc<{ estado: string; tenant_id: string; admin: string; tos_version: string; modulos: string[]; identificador_fiscal: string }>(c, "plataforma_alta_empresa", {
    p_nombre: d.nombre.trim(), p_admin: d.admin.trim(), p_version_tos: d.versionTos.trim(), p_referencia: d.referencia.trim(),
    p_identificador_fiscal: d.identificadorFiscal.trim(), p_modulos: d.modulos, p_pais: d.pais,
  }),
  /** Todas las empresas con su plan y su estado, no solo las del plan Gratis. */
  empresasConPlan: (c: C) => rpc<FilaEmpresaPlan[]>(c, "plataforma_empresas_plan"),
  /** Busca una cuenta por su correo exacto para el alta. Solo el superadministrador; el servidor limita las búsquedas por hora. */
  buscarCuenta: (c: C, correo: string) => rpc<BusquedaCuenta>(c, "plataforma_buscar_cuenta", { p_correo: correo.trim() }),
  sesionesSoporte: (c: C) => rpc<SesionSoporte[]>(c, "soporte_sesiones"),
  /** El registro vigente del agente de la sesión; nulo si todavía no se ha registrado. */
  agenteActual: (c: C) => rpc<AgenteRegistrado | null>(c, "plataforma_agente_actual"),
  /** Fija el nombre visible y la disponibilidad del agente. Cada cambio queda en un registro de solo inserción. */
  registrarAgente: (c: C, nombre: string, disponible: boolean) => rpc<AgenteRegistrado>(c, "plataforma_agente_registrar", { p_nombre: nombre.trim(), p_disponible: disponible }),
  resumenSoporte: (c: C, sesion: string) => rpc<ResumenSoporte>(c, "soporte_resumen", { p_sesion: sesion }),
  cerrarSesionSoporte: (c: C, sesion: string) => rpc<{ estado: string; sesion_id: string }>(c, "soporte_cerrar", { p_sesion: sesion }),
  /** Acciones de plataforma y de soporte, paginadas en el servidor (de 1 a 500 filas y hasta 10000 de desplazamiento). */
  auditoria: (c: C, o: { tenant: string | null; desde: string; hasta: string; limite: number; desplazamiento: number }) =>
    rpc<FilaAuditoria[]>(c, "plataforma_auditoria", { p_tenant: o.tenant, p_desde: o.desde, p_hasta: o.hasta, p_limite: o.limite, p_desplazamiento: o.desplazamiento }),
};
