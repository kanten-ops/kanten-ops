// Tipos de la consola del superadministrador de plataforma. Lo que ya existe en el servidor sale de
// supabase/migrations/20261230000100_altas_cierre.sql (api.plataforma_empresas) y 20270106000100_gratis_protecciones_y_permanencia.sql
// (api.plataforma_gratis_panel, api.plataforma_alta_empresa). Lo marcado «pendiente en el servidor» es el contrato que la consola
// espera de funciones que todavía no existen: mientras no estén, la pantalla lo dice y no inventa datos.

/** api.plataforma_empresas: todas las empresas, con el nombre de sus sedes y nada más. */
export interface EmpresaBasica { id: string; nombre: string; sedes: { id: string; nombre: string }[] }

/** Una fila de api.plataforma_gratis_panel().empresas: solo las que están o estuvieron en el plan Gratis. */
export interface EmpresaGratis {
  tenant_id: string; nombre: string; plan: string; estado_gratis: string | null; motivo: string | null; ultima_actividad: string | null;
  trabajadores: number; bytes_aprox: number; fotos_bytes: number; coste_estimado_eur_mes: number;
}

export type EstadoEmpresa = "activa" | "prueba" | "durmiente" | "lista_espera" | "de_pago" | "sin_datos";

/** Empresa de la lista de plataforma: lo básico más lo que se sabe de su plan, si se sabe. */
export interface EmpresaLista {
  id: string; nombre: string; sedes: number; plan: string | null; estado: EstadoEmpresa; motivo: string | null;
  ultimaActividad: string | null; trabajadores: number | null;
}

export interface DatosAlta {
  nombre: string; admin: string; versionTos: string; referencia: string; identificadorFiscal: string; pais: string; modulos: string[];
}

/** Pendiente en el servidor: api.soporte_sesiones. La abre el administrador de la empresa; el agente es el superadministrador. */
export interface SesionSoporte {
  id: string; tenant_id: string; empresa: string; ticket: string; motivo: string; inicio: string; fin: string;
  consentimiento_en: string; cerrada_en: string | null; agente_soy_yo: boolean;
}
export type EstadoSesion = "abierta" | "caducada" | "cerrada" | "futura";

/** Pendiente en el servidor: api.soporte_resumen(p_sesion). Solo responde con la sesión abierta; no lleva datos de personas. */
export interface ResumenSoporte { empresa: string; sedes: number; trabajadores_activos: number; modulos_activos: string[]; ultima_actividad: string | null }

/** Pendiente en el servidor: api.plataforma_auditoria. Una fila por acción de plataforma o de soporte, con el actor seudonimizado. */
export interface FilaAuditoria {
  id: number; cuando: string; tenant_id: string | null; empresa: string | null; accion: string; objeto: string | null; actor: string | null; origen: "plataforma" | "soporte" | "empresa";
}
