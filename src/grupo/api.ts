// Llamadas de la interfaz del nivel de grupo. Cada una es una sola llamada al esquema api: PostgREST solo expone api, así que las
// tablas del esquema grupo no se leen directamente y todo pasa por las funciones api.grupo_*. La identidad del administrador de
// grupo y la de la empresa salen del token firmado, nunca de un parámetro.
import { ErrorApi, aErrorApi, llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { EstadoGrupoEmpresa, FilaEmpresa, FilaFacturacion, FilaTotal, InvitacionRecibida, ResumenEmpresa } from "./tipos.ts";

type C = Pick<ClienteOps, "rpc">;
const rpc = <R>(c: C, fn: string, args: Record<string, unknown> = {}) => llamar<R>(c as ClienteOps, fn, args);

/** Verdadero si la función todavía no existe en el servidor (PostgREST: PGRST202; Postgres: 42883). */
export const funcionAusente = (e: unknown): boolean => {
  const x = aErrorApi(e);
  return x.codigo === "PGRST202" || x.codigo === "42883";
};

export const grupoApi = {
  // Administrador de grupo
  empresas: (c: C) => rpc<FilaEmpresa[]>(c, "grupo_empresas"),
  resumen: (c: C, desde: string, hasta: string) => rpc<ResumenEmpresa[]>(c, "grupo_resumen_empresas", { p_desde: desde, p_hasta: hasta }),
  facturacion: (c: C) => rpc<FilaFacturacion[]>(c, "grupo_facturacion"),
  totales: (c: C) => rpc<FilaTotal[]>(c, "grupo_facturacion_totales"),
  invitar: (c: C, tenant: string) => rpc<{ estado: string; pertenencia_id: string }>(c, "grupo_invitar_empresa", { p_tenant: tenant }),
  cancelarInvitacion: (c: C, pertenencia: string) => rpc<{ estado: string }>(c, "grupo_cancelar_invitacion", { p_pertenencia: pertenencia }),
  darDeBaja: (c: C, pertenencia: string) => rpc<{ estado: string }>(c, "grupo_dar_de_baja_empresa", { p_pertenencia: pertenencia }),
  anadirAdministrador: (c: C, cuenta: string) => rpc<{ estado: string }>(c, "grupo_anadir_administrador", { p_user: cuenta }),
  retirarAdministrador: (c: C, cuenta: string) => rpc<{ estado: string; filas: number }>(c, "grupo_retirar_administrador", { p_user: cuenta }),
  // Administrador de la empresa, con segundo factor
  crearOrganizacion: (c: C, nombre: string) => rpc<{ estado: string; organizacion_id: string; nombre: string }>(c, "grupo_crear_organizacion", { p_nombre: nombre }),
  invitaciones: (c: C) => rpc<InvitacionRecibida[]>(c, "grupo_invitaciones_recibidas"),
  aceptar: (c: C, pertenencia: string) => rpc<{ estado: string; pertenencia_id: string; organizacion: string }>(c, "grupo_aceptar_invitacion", { p_pertenencia: pertenencia }),
  rechazar: (c: C, pertenencia: string) => rpc<{ estado: string }>(c, "grupo_rechazar_invitacion", { p_pertenencia: pertenencia }),
  salir: (c: C) => rpc<{ estado: string; pertenencia_id: string }>(c, "grupo_salir"),
  /** Pendiente en el servidor: si no existe, devuelve null y la interfaz no afirma nada sobre la pertenencia. */
  miEstado: async (c: C): Promise<EstadoGrupoEmpresa | null> => {
    try { return await rpc<EstadoGrupoEmpresa>(c, "grupo_mi_estado"); } catch (e) { if (funcionAusente(e)) return null; throw e; }
  },
};

/**
 * ¿Administra esta cuenta algún grupo? No hay función para preguntarlo directamente: se pide la lista de pertenencias, que solo
 * contesta a un administrador de grupo con segundo factor. Un 42501 es la respuesta «no»; cualquier otro error se propaga.
 */
export async function sondearAdministradorDeGrupo(c: C): Promise<{ es: boolean; filas: FilaEmpresa[] }> {
  try {
    return { es: true, filas: await grupoApi.empresas(c) };
  } catch (e) {
    const x = e instanceof ErrorApi ? e : aErrorApi(e);
    if (x.codigo === "42501") return { es: false, filas: [] };
    throw x;
  }
}
