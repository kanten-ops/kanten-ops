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

/** api.grupo_invitaciones_recibidas: invitaciones vigentes dirigidas a la empresa de quien pregunta. */
export interface InvitacionRecibida {
  pertenencia_id: string;
  organizacion: string;
  invitada_en: string;
  caduca_en: string;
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

/**
 * Lo que la interfaz necesita saber de la empresa en relación con el grupo y que hoy no tiene función propia
 * (api.grupo_mi_estado, pendiente en el servidor). Mientras no exista, la interfaz trabaja con «desconocido».
 */
export interface EstadoGrupoEmpresa {
  organizacion: { id: string; nombre: string } | null;
  activa_desde: string | null;
}
