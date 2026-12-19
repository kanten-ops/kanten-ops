// Tipos de lo que devuelven las funciones api.grupo_* (supabase/migrations/20270113000100_nivel_de_grupo.sql). Copia a mano: si la
// migración cambia, cambia esto. Ningún tipo lleva datos de personas: el grupo solo recibe agregados por empresa.

export type EstadoPertenencia = "pendiente" | "activa" | "baja";
export type MotivoBaja = "rechazada" | "cancelada_por_grupo" | "caducada" | "salida_de_la_empresa" | "baja_por_grupo";

/** api.grupo_empresas: una fila por pertenencia (invitación). El nombre solo llega mientras la empresa está activa. */
export interface FilaEmpresa {
  pertenencia_id: string;
  tenant_id: string;
  estado: EstadoPertenencia;
  empresa: string | null;
  invitada_en: string;
  caduca_en: string;
  activa_desde: string | null;
  baja_en: string | null;
  baja_motivo: MotivoBaja | null;
}

/**
 * api.grupo_invitaciones_recibidas: invitaciones vigentes dirigidas a la empresa de quien pregunta, con lo que se compartiría y la
 * versión del texto de consentimiento que hay que aceptar (api.grupo_aceptar_invitacion la exige).
 */
export interface InvitacionRecibida {
  pertenencia_id: string;
  organizacion: string;
  empresa_fundadora: string;
  invitada_en: string;
  caduca_en: string;
  datos_compartidos: string[];
  consentimiento_version: string;
}

/** api.grupo_resumen_empresas: una fila por empresa activa. Con menos de tres personas activas hay datos_suprimidos y tres nulos. */
export interface ResumenEmpresa {
  tenant_id: string;
  empresa: string;
  activa_desde: string;
  trabajadores_activos: number;
  datos_suprimidos: boolean;
  horas_fichadas: number | null;
  incidencias_abiertas: Record<string, number> | null;
  alertas_abiertas: Record<string, number> | null;
  modulos_activos: string[];
}

/** api.grupo_facturacion: lo que ya guarda el cobro por empresa. No se calcula nada ni se lee ningún dato de Stripe. */
export interface FilaFacturacion {
  tenant_id: string;
  empresa: string;
  plan: string | null;
  modalidad: string | null;
  estado_suscripcion: string | null;
  trabajadores_contratados: number | null;
  total_periodo_centimos: number | null;
  moneda: string | null;
  periodo_fin: string | null;
  cancelar_al_final: boolean | null;
}

/** api.grupo_facturacion_totales: por moneda y modalidad, nunca mezcladas. */
export interface FilaTotal { moneda: string; modalidad: string; empresas: number; total_centimos: number }

/** api.grupo_mi_estado: a qué grupo pertenece la empresa de quien pregunta. Nunca nombra a las demás empresas del grupo. */
export interface EstadoGrupoEmpresa {
  estado: "sin_grupo" | "activa";
  organizacion: { id: string; nombre: string; empresa_fundadora: string } | null;
  activa_desde: string | null;
  es_fundadora?: boolean;
  consentimiento?: string | null;
  invitaciones_pendientes: number;
}

/** api.grupo_consultas_sobre_mi_empresa: cada consulta agregada que un grupo hizo sobre la empresa. Sin autor. */
export interface ConsultaSobreEmpresa { registrado_en: string; organizacion: string; funcion: string | null; desde: string | null; hasta: string | null }

/** api.grupo_mi_organizacion: la organización del administrador de grupo. */
export interface OrganizacionGrupo {
  id: string;
  nombre: string;
  creada_en: string;
  empresa_fundadora: string | null;
  empresas_activas: number;
  invitaciones_pendientes: number;
  administradores: number;
  invitaciones_administrador_pendientes: number;
  consentimiento_vigente: string;
  datos_compartidos: string[];
  umbral_privacidad: number;
}

/** api.grupo_administradores: cuentas activas y con invitación vigente. Sin correos ni nombres. */
export interface AdministradorGrupo {
  cuenta: string; estado: "activo" | "invitado"; desde: string; caduca_en: string | null; soy_yo: boolean;
  /** Solo en las filas «invitado»: lo que necesita api.grupo_cancelar_invitacion_administrador. */
  invitacion_id: string | null;
}

/** api.grupo_auditoria: una fila de la cadena de auditoría del grupo. Los hashes llegan en hexadecimal. */
export interface FilaAuditoriaGrupo {
  seq: number | null;
  registrado_en: string;
  tenant_id: string | null;
  empresa: string | null;
  origen: "grupo" | "empresa";
  accion: string;
  actor: string | null;
  detalle: Record<string, unknown> | null;
  hash: string | null;
  prev_hash: string | null;
}
export interface VerificacionAuditoria { ok: boolean; filas_verificadas: number; primera_rota: number | null }
export interface AuditoriaGrupo { verificacion: VerificacionAuditoria; total: number; filas: FilaAuditoriaGrupo[] }

/**
 * api.grupo_invitaciones_administrador: invitaciones para administrar un grupo dirigidas a la cuenta de quien pregunta. Trae lo que el grupo
 * verá de cada empresa y la versión del texto de consentimiento que api.grupo_aceptar_administrador exige. No nombra a ninguna empresa.
 */
export interface InvitacionAdministrador {
  invitacion_id: string; organizacion: string; invitada_en: string; caduca_en: string; datos_compartidos: string[]; consentimiento_version: string;
}

/** api.grupo_perfil: perfil de una cuenta que administra un grupo, también la que no tiene empresa. */
export interface RespuestaPerfilGrupo {
  usuario: string;
  rol: "admin_grupo";
  mfa: boolean;
  tenant: { id: string | null; nombre: string };
  organizacion: { id: string; nombre: string } | null;
  /** Falso para la cuenta que todavía solo tiene una invitación de administrador pendiente. */
  es_administrador: boolean;
  /** Invitaciones de administrador vigentes de la cuenta; 0 sin segundo factor (no se cuentan hasta que lo confirme). */
  invitaciones_pendientes: number;
  tiene_empresa: boolean;
}
