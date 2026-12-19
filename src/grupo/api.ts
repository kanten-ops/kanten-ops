// Llamadas de la interfaz del nivel de grupo. Cada una es una sola llamada al esquema api: PostgREST solo expone api, así que las
// tablas del esquema grupo no se leen directamente y todo pasa por las funciones api.grupo_*. La identidad del administrador de
// grupo y la de la empresa salen del token firmado, nunca de un parámetro.
import { ErrorApi, aErrorApi, llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type {
  AdministradorGrupo, AuditoriaGrupo, ConsultaSobreEmpresa, EstadoGrupoEmpresa, FilaEmpresa, FilaFacturacion, FilaTotal, InvitacionAdministrador,
  InvitacionRecibida, OrganizacionGrupo, ResumenEmpresa,
} from "./tipos.ts";

type C = Pick<ClienteOps, "rpc">;
const rpc = <R>(c: C, fn: string, args: Record<string, unknown> = {}) => llamar<R>(c as ClienteOps, fn, args);

export const grupoApi = {
  // Administrador de grupo
  organizacion: (c: C) => rpc<OrganizacionGrupo>(c, "grupo_mi_organizacion"),
  administradores: (c: C) => rpc<AdministradorGrupo[]>(c, "grupo_administradores"),
  /** Auditoría del grupo, de la más reciente a la más antigua, con la verificación de toda su cadena de hashes. */
  auditoria: (c: C, o: { desde?: string | null; hasta?: string | null; limite: number; desplazamiento: number }) =>
    rpc<AuditoriaGrupo>(c, "grupo_auditoria", { p_desde: o.desde ?? null, p_hasta: o.hasta ?? null, p_limite: o.limite, p_desplazamiento: o.desplazamiento }),
  empresas: (c: C) => rpc<FilaEmpresa[]>(c, "grupo_empresas"),
  resumen: (c: C, desde: string, hasta: string) => rpc<ResumenEmpresa[]>(c, "grupo_resumen_empresas", { p_desde: desde, p_hasta: hasta }),
  facturacion: (c: C) => rpc<FilaFacturacion[]>(c, "grupo_facturacion"),
  totales: (c: C) => rpc<FilaTotal[]>(c, "grupo_facturacion_totales"),
  invitar: (c: C, tenant: string) => rpc<{ estado: string; pertenencia_id: string }>(c, "grupo_invitar_empresa", { p_tenant: tenant }),
  cancelarInvitacion: (c: C, pertenencia: string) => rpc<{ estado: string }>(c, "grupo_cancelar_invitacion", { p_pertenencia: pertenencia }),
  darDeBaja: (c: C, pertenencia: string) => rpc<{ estado: string }>(c, "grupo_dar_de_baja_empresa", { p_pertenencia: pertenencia }),
  /** Invita a una cuenta: entra como administrador solo cuando ella acepta, con su segundo factor. */
  invitarAdministrador: (c: C, cuenta: string) => rpc<{ estado: string; invitacion_id: string }>(c, "grupo_anadir_administrador", { p_user: cuenta }),
  retirarAdministrador: (c: C, cuenta: string) => rpc<{ estado: string; filas: number }>(c, "grupo_retirar_administrador", { p_user: cuenta }),
  /** Cancela una invitación de administrador pendiente (la que muestra api.grupo_administradores). Queda en la auditoría del grupo. */
  cancelarInvitacionAdministrador: (c: C, invitacion: string) => rpc<{ estado: string; invitacion_id: string }>(c, "grupo_cancelar_invitacion_administrador", { p_invitacion: invitacion }),
  // Administrador de la empresa, con segundo factor
  crearOrganizacion: (c: C, nombre: string) => rpc<{ estado: string; organizacion_id: string; nombre: string }>(c, "grupo_crear_organizacion", { p_nombre: nombre }),
  invitaciones: (c: C) => rpc<InvitacionRecibida[]>(c, "grupo_invitaciones_recibidas"),
  /** Aceptar exige la versión vigente del texto de consentimiento, la que trae la propia invitación. */
  aceptar: (c: C, pertenencia: string, consentimiento: string) =>
    rpc<{ estado: string; pertenencia_id: string; organizacion: string; consentimiento: string }>(c, "grupo_aceptar_invitacion", { p_pertenencia: pertenencia, p_consentimiento: consentimiento }),
  rechazar: (c: C, pertenencia: string) => rpc<{ estado: string }>(c, "grupo_rechazar_invitacion", { p_pertenencia: pertenencia }),
  salir: (c: C) => rpc<{ estado: string; pertenencia_id: string }>(c, "grupo_salir"),
  /** A qué grupo pertenece la empresa (pertenencia real), sin nombrar a las demás empresas del grupo. */
  miEstado: (c: C) => rpc<EstadoGrupoEmpresa>(c, "grupo_mi_estado"),
  /** Lo que el grupo ha consultado sobre esta empresa, también después de salir de él. */
  consultasSobreMiEmpresa: (c: C, limite: number, desplazamiento: number) =>
    rpc<ConsultaSobreEmpresa[]>(c, "grupo_consultas_sobre_mi_empresa", { p_limite: limite, p_desplazamiento: desplazamiento }),
  // Cuenta que acepta administrar un grupo (segundo factor)
  invitacionesAdministrador: (c: C) => rpc<InvitacionAdministrador[]>(c, "grupo_invitaciones_administrador"),
  /** Aceptar exige la versión vigente del texto de consentimiento, la que trae la propia invitación. */
  aceptarAdministrador: (c: C, invitacion: string, consentimiento: string) =>
    rpc<{ estado: string; consentimiento: string }>(c, "grupo_aceptar_administrador", { p_invitacion: invitacion, p_consentimiento: consentimiento }),
  rechazarAdministrador: (c: C, invitacion: string) => rpc<{ estado: string }>(c, "grupo_rechazar_administrador", { p_invitacion: invitacion }),
};

/**
 * ¿Administra esta cuenta algún grupo? Lo dice api.grupo_mi_organizacion, que solo contesta a un administrador de grupo con segundo
 * factor. Un 42501 es la respuesta «no»; cualquier otro error se propaga.
 */
export async function sondearOrganizacion(c: C): Promise<{ es: boolean; organizacion: OrganizacionGrupo | null }> {
  try {
    return { es: true, organizacion: await grupoApi.organizacion(c) };
  } catch (e) {
    const x = e instanceof ErrorApi ? e : aErrorApi(e);
    if (x.codigo === "42501") return { es: false, organizacion: null };
    throw x;
  }
}
