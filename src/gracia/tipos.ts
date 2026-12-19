// Tipos de lo que devuelven las funciones de la base del periodo de gracia (migración 20270126000100).

export type EstadoGracia = "sin_iniciar" | "en_gracia" | "vencida" | "aceptada";
export type UmbralAviso = "24h" | "6h" | "1h" | "vencida";
export type TipoEventoGracia = "instalada" | "aviso_24h" | "aviso_6h" | "aviso_1h" | "vencida" | "prorrogada" | "reabierta" | "acta_confirmada";

export interface SedeGracia {
  id: string;
  nombre: string;
  zona_horaria: string;
  /** Vencimiento en la hora de la sede, sin zona: «2026-12-22T14:30:00». */
  vence_local: string | null;
}

export interface AvisoGracia { id: string; umbral: UmbralAviso; mensaje: string; ciclo: number; creado_en: string; leido_en: string | null }
export interface EventoGracia { tipo: TipoEventoGracia; ocurrido_en: string; origen: "administrador" | "plataforma" | "sistema"; ciclo: number; motivo: string | null }
export interface ModalidadGracia { id: string; nombre: string; horas: number }
export interface ActaGracia { version: string; titulo: string; texto: string; huella: string }
export interface ResumenAceptacion {
  modalidad: string; instalado_en: string; vence_en: string; ciclo: number;
  sedes: number; personas_activas: number; dispositivos: number; placas: number; modulos: string[];
}
export interface AceptacionGracia { version: string; huella: string; aceptada_en: string; estado_previo: "en_gracia" | "vencida"; resumen: ResumenAceptacion }

export interface ResumenGracia {
  /** Hora del servidor al contestar: la cuenta atrás parte de ella, no del reloj del dispositivo. */
  ahora: string;
  estado: EstadoGracia;
  modalidad: string | null;
  ciclo: number | null;
  horas: number | null;
  origen: "administrador" | "plataforma" | null;
  instalado_en: string | null;
  inicio_ciclo: string | null;
  vence_en: string | null;
  vencida_en: string | null;
  segundos_restantes: number;
  umbral_actual: "24h" | "6h" | "1h" | null;
  zona_principal: string;
  sedes: SedeGracia[];
  modalidades: ModalidadGracia[];
  acta: ActaGracia | null;
  aceptacion: AceptacionGracia | null;
  avisos: AvisoGracia[];
  eventos: EventoGracia[];
  /** Solo en la respuesta del administrador: si su sesión puede marcar la instalación o confirmar el acta. */
  puede_actuar?: boolean;
  ya_aceptada?: boolean;
  /** Solo en la respuesta de la plataforma. */
  nombre?: string;
}

export interface FilaGraciaEmpresa {
  tenant_id: string;
  nombre: string;
  estado: EstadoGracia;
  modalidad: string | null;
  ciclo: number | null;
  instalado_en: string | null;
  vence_en: string | null;
  segundos_restantes: number;
}

export interface ConfigGracia {
  modalidades: (ModalidadGracia & { actualizado_en: string | null })[];
  acta: (ActaGracia & { publicada_en: string }) | null;
  historial: { modalidad: string; horas_antes: number | null; horas_despues: number; motivo: string; cambiado_en: string }[];
}
