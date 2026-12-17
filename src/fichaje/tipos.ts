// Tipos de lo que devuelven las funciones de api de 20261221000100_metodos_de_fichaje.sql.
// Copia a mano, como src/lib/tipos.ts.

export type MetodoFichaje = "sesion_app" | "qr_dinamico" | "pin_kiosco" | "passkey" | "nfc_sdm" | "tarjeta_terminal" | "qr_fijo" | "puente_cuadrilla";

export type GeocercaVigente =
  | { fuente: "poligono"; tipo: "poligono"; anillo: [number, number][]; modo: Modo; version: number }
  | { fuente: "circulo" | "sede"; tipo: "circulo"; centro: [number, number]; radio_m: number; modo: Modo; version: number }
  | { fuente: "ninguna"; tipo: null; modo: Modo; version: number };
export type Modo = "off" | "avisar" | "exigir";

export interface ConfigFichaje {
  sede_id: string;
  modulo: boolean;
  metodos: MetodoFichaje[];
  g_minimo: number;
  biometria: boolean;
  foto_pct: number;
  foto_exigir: boolean;
  firma: boolean;
  firma_exigir: boolean;
  pin_longitud: number;
  qr_rotacion_s: number;
  geocerca: GeocercaVigente | null;
  precision_max_m: number;
  politica_hash: string;
}

export interface QrEmitido { token: string; caduca_en: string; rotacion_s: number; usos: number; usos_max: number; ahora: string }
export interface CanjeQr { estado: "canjeado" | "rechazado"; canje_id?: string; sede_id?: string; worker_ref?: string; motivo?: string }

export interface PersonaQuiosco { worker_ref: string; nombre: string | null; con_pin: boolean }
export interface PlantillaQuiosco {
  sede: { id: string; nombre: string; zona_horaria: string };
  config: ConfigFichaje;
  personas: PersonaQuiosco[];
}

export interface FichajeConEvidencia {
  seq: number;
  event_id: string;
  worker_ref: string;
  nombre: string | null;
  tipo: "entrada" | "salida";
  t_wall: string;
  sede_id: string;
  metodo_declarado: string;
  g_declarado: number;
  metodo: string | null;
  g_verificado: number | null;
  refuerzo: string | null;
  geocerca: "dentro" | "fuera" | "desconocida" | null;
  geocerca_modo: Modo | null;
  distancia_m: number | null;
  avisos: string[];
  foto_requerida: boolean;
  foto: { ruta: string; sha256: string; bytes: number; motivo: string } | null;
  firma_requerida: boolean;
  firma: { ruta: string; sha256: string; bytes: number } | null;
}

export interface PoliticaFichaje {
  valores: Record<string, unknown>;
  origen: Record<string, string>;
  parametros: Record<string, { tipo: string; valor: unknown; min?: number; max?: number; permitidos?: string[]; nivel_minimo: string; fuente?: string }>;
  delegables_sede: string[];
  documento_tenant: { valores?: Record<string, unknown>; delegables_sede?: string[] } | null;
  documento_sede: { valores?: Record<string, unknown> } | null;
  hash: string;
}

export interface PinSede { worker_ref: string; nombre: string | null; con_pin: boolean; cambiado_en: string | null; bloqueado_hasta: string | null; passkeys: number }
export interface PasskeyFila { id: string; nombre: string; creada_en: string; ultimo_uso: string | null; revocada_en: string | null }

export const TEXTO_METODO: Record<string, string> = {
  sesion_app: "Sesión en la app", qr_dinamico: "QR de la sede", pin_kiosco: "PIN en tableta", passkey: "Llave del teléfono",
  nfc_sdm: "Placa NFC", tarjeta_terminal: "Tarjeta", qr_fijo: "QR fijo", puente_cuadrilla: "Puente de cuadrilla",
};
export const TEXTO_MOTIVO: Record<string, string> = {
  metodo_no_admitido_en_la_sede: "Tu sede no admite este método de fichaje.",
  modulo_no_contratado: "Esta función no está contratada.",
  garantia_insuficiente: "Este método no llega al nivel de garantía que pide la sede.",
  qr_caducado: "El código ha caducado. Escanea el que se muestra ahora.",
  qr_agotado: "Alguien ya usó ese código. Espera al siguiente.",
  qr_ya_usado_por_ti: "Ya usaste este código. Espera al siguiente.",
  qr_de_otra_sede: "Ese código es de otra sede.",
  qr_firma_no_valida: "El código no es válido.", qr_desconocido: "El código no es válido.", qr_ilegible: "No es un código de fichaje.",
  pin_incorrecto: "PIN incorrecto.", pin_bloqueado: "Demasiados intentos. Prueba más tarde o pide que te reinicien el PIN.", sin_pin: "Todavía no tienes PIN. Pídelo a tu supervisor.",
  fuera_de_geocerca: "Estás fuera de la zona de la sede.", ubicacion_no_confirmada: "No se pudo confirmar tu ubicación.",
  foto_obligatoria: "La sede exige foto al fichar.", firma_obligatoria: "La sede exige firma al fichar.", passkey_sin_verificacion_de_usuario: "La llave debe desbloquearse con la huella o el rostro del teléfono.",
};
