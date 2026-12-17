// Tipos de la API de acceso y dispositivos (esquema api, migración 20261228000100).
export type Modo = "apagada" | "avisar" | "exigir";

export interface MiAcceso {
  estado: "listo" | "dispositivo" | "segundo_factor" | "sin_rol";
  modo: Modo;
  rol: string;
  tenant_id: string;
  nivel_requerido: number;
  nivel_suelo: number;
  nivel_actual: number;
  nivel_exigido: number;
  factores: { dispositivo: boolean; llave: boolean; totp: boolean };
  llave_registrada: boolean;
  reauth_minutos: number;
  dispositivo: { id: string; nombre: string | null; tipo: string } | null;
  solicitud: { id: string; nombre: string; creada_en: string; caduca_en: string } | null;
  hay_dispositivos: boolean;
}

export interface DispositivoPropio {
  id: string; nombre: string | null; plataforma: string | null; tipo: string; estado: "activo" | "revocado";
  alta_en: string; ultimo_contacto_en: string | null; revocado_en: string | null; motivo: string | null; actual: boolean;
}
export interface SolicitudPropia { id: string; nombre: string; plataforma: string | null; creada_en: string; caduca_en: string; con_codigo: boolean }
export interface LlavePropia { id: string; nombre: string; creada_en: string; ultimo_uso: string | null; revocada_en: string | null }
export interface MisDispositivos {
  actual: string | null; limite: number; modo: Modo;
  dispositivos: DispositivoPropio[]; solicitudes: SolicitudPropia[]; llaves: LlavePropia[];
}

export interface AjustesAcceso {
  vinculacion: Modo; limite_operario: number; limite_supervisor: number; limite_dispatcher: number; limite_admin: number;
  qr_no_vinculado: "permitir" | "marcar" | "rechazar"; reauth_minutos: number; guardados: boolean;
}
export interface PoliticaAcceso { id: string; rol: "operario" | "supervisor" | "dispatcher" | "admin_tenant"; sede_id: string | null; servicio_id: string | null; nivel_minimo: number }
export interface ConfigAcceso {
  ajustes: AjustesAcceso; politicas: PoliticaAcceso[]; suelo: { admin_tenant: number };
  personas_sin_llave: number; servicios: { id: string; nombre: string }[];
}

export interface PersonaDispositivos {
  usuario_id: string; rol: string; worker_ref: string | null; sede_id: string | null; nombre: string; limite: number; llaves: number;
  dispositivos: { id: string; nombre: string | null; plataforma: string | null; estado: "activo" | "revocado"; alta_en: string; ultimo_contacto_en: string | null; revocado_en: string | null; motivo: string | null }[];
  solicitudes: { id: string; nombre: string; plataforma: string | null; creada_en: string; caduca_en: string }[];
}

export interface Senal {
  id: number; tipo: string; creada_en: string; sede_id: string | null; libro_seq: number | null; persona: string;
  dispositivo: string | null; plataforma: string | null; via: string | null; cambio: boolean; detalle: Record<string, unknown>;
}

export type RespuestaVinculo =
  | { estado: "vinculada"; dispositivo_id: string; nombre: string | null; primer_acceso?: boolean; revocados?: string[] }
  | { estado: "pendiente"; solicitud_id: string; codigo?: string; caduca_en: string }
  | { estado: "revocado" | "apagada" | "no_aplica" }
  | { estado: "rechazado"; motivo: string };

export const NIVELES: { nivel: 1 | 2 | 3 | 4; titulo: string; texto: string }[] = [
  { nivel: 1, titulo: "Nivel 1: dispositivo vinculado", texto: "Basta con entrar desde el móvil de la persona, ya vinculado a su cuenta." },
  { nivel: 2, titulo: "Nivel 2: llave del teléfono", texto: "Además, la huella o el rostro del propio teléfono (o un código de la aplicación de autenticación)." },
  { nivel: 3, titulo: "Nivel 3: código de la aplicación", texto: "Además, el código de seis cifras de una aplicación de autenticación." },
  { nivel: 4, titulo: "Nivel 4: llave y código", texto: "Las dos cosas: la llave del teléfono y el código de la aplicación." },
];

export const ROLES_POLITICA: { rol: PoliticaAcceso["rol"]; texto: string }[] = [
  { rol: "operario", texto: "Operario" }, { rol: "supervisor", texto: "Supervisor" },
  { rol: "dispatcher", texto: "Dispatcher" }, { rol: "admin_tenant", texto: "Administrador" },
];
