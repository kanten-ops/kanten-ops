// Tipos de la consola del superadministrador de plataforma, copiados a mano de lo que devuelve el servidor:
// supabase/migrations/20261230000100_altas_cierre.sql (api.plataforma_empresas), 20270106000100_gratis_protecciones_y_permanencia.sql
// (api.plataforma_gratis_panel, api.plataforma_alta_empresa) y 20270117000100_funciones_grupo_y_soporte.sql (api.soporte_sesiones,
// api.soporte_resumen, api.plataforma_auditoria, api.plataforma_empresas_plan, api.plataforma_buscar_cuenta). Si una migración cambia, cambia esto.

/** api.plataforma_empresas: todas las empresas, con el nombre de sus sedes y nada más. */
export interface EmpresaBasica { id: string; nombre: string; sedes: { id: string; nombre: string }[] }

/** Una fila de api.plataforma_gratis_panel().empresas: solo las que están o estuvieron en el plan Gratis. */
export interface EmpresaGratis {
  tenant_id: string; nombre: string; plan: string; estado_gratis: string | null; motivo: string | null; ultima_actividad: string | null;
  trabajadores: number; bytes_aprox: number; fotos_bytes: number; coste_estimado_eur_mes: number;
}

export type EstadoEmpresa = "activa" | "prueba" | "durmiente" | "lista_espera" | "de_pago" | "sin_datos";

/** api.plataforma_empresas_plan: una fila por empresa, con su plan y su estado. Solo recuentos y fechas: ningún dato de negocio. */
export interface FilaEmpresaPlan {
  tenant_id: string; nombre: string; pais: string | null; creada_en: string; sedes: number; plan: string | null; modalidad: string | null;
  estado: EstadoEmpresa; estado_gratis: string | null; motivo: string | null; estado_suscripcion: string | null; trabajadores: number;
  ultima_actividad: string | null;
}

/** Empresa de la lista de plataforma. */
export interface EmpresaLista {
  id: string; nombre: string; sedes: number; plan: string | null; modalidad: string | null; estado: EstadoEmpresa; motivo: string | null;
  estadoSuscripcion: string | null; ultimaActividad: string | null; trabajadores: number | null; pais: string | null;
}

/** api.plataforma_buscar_cuenta: si existe una cuenta con ese correo y si está libre para dar de alta una empresa. Nunca devuelve el correo. */
export interface BusquedaCuenta { existe: boolean; usuario: string | null; confirmada: boolean | null; tiene_rol: boolean | null; libre_para_alta: boolean }

export interface DatosAlta {
  nombre: string; admin: string; versionTos: string; referencia: string; identificadorFiscal: string; pais: string; modulos: string[];
}

/** api.soporte_sesiones. La abre el administrador de la empresa; el agente es el superadministrador. */
export interface SesionSoporte {
  id: string; tenant_id: string; empresa: string; ticket: string; motivo: string; inicio: string; fin: string;
  consentimiento_en: string; cerrada_en: string | null; agente_soy_yo: boolean;
}
export type EstadoSesion = "abierta" | "caducada" | "cerrada" | "futura";

/**
 * api.plataforma_agente_actual / api.plataforma_agente_registrar: el nombre visible con el que las empresas ven al agente de soporte y si está
 * disponible. Las empresas solo ven nombre visible e identificador (api.soporte_agentes), y solo de los disponibles.
 */
export interface AgenteRegistrado { usuario: string; nombre_visible: string; disponible: boolean; registrado_en: string }

/** api.soporte_resumen(p_sesion). Solo responde con la sesión abierta; no lleva datos de personas. */
export interface ResumenSoporte { empresa: string; sedes: number; trabajadores_activos: number; modulos_activos: string[]; ultima_actividad: string | null }

/** api.plataforma_auditoria. Una fila por acción de plataforma o de soporte, con el actor seudonimizado. */
export interface FilaAuditoria {
  id: number; cuando: string; tenant_id: string | null; empresa: string | null; accion: string; objeto: string | null; actor: string | null; origen: "plataforma" | "soporte" | "empresa";
}
