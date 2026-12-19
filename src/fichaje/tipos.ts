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

export interface EtiquetaNfc {
  id: string;
  tipo: "placa" | "tarjeta";
  nombre: string | null;
  /** Últimos cuatro dígitos del UID: la consola no muestra el UID entero. */
  uid_fin: string;
  estado: "en_provision" | "activa" | "reserva" | "revocada" | "retirada";
  sede_id: string | null;
  zona_id: string | null;
  zona: string | null;
  worker_ref: string | null;
  persona: string | null;
  epoca: number;
  contador_max: number | null;
  activada_en: string | null;
  creada_en: string;
  ultima_lectura: string | null;
  lecturas: number;
  retenidos: number;
  revocada_en: string | null;
  motivo_revocacion: string | null;
  sustituida_por: string | null;
}

export interface RetenidoNfc {
  id: string;
  event_id: string;
  worker_ref: string;
  nombre: string | null;
  sede_id: string | null;
  metodo: "nfc_sdm" | "tarjeta_terminal";
  motivo: "contador_repetido";
  contador: number;
  epoca: number;
  placa_id: string;
  etiqueta: string | null;
  uid_fin: string;
  evento_original: string | null;
  tipo: string;
  t_wall: string;
  recibido_en: string;
  estado: "pendiente" | "admitido" | "descartado";
  revisado_en: string | null;
}

/** Qué tarjeta es de quién, para que la tableta lo sepa sin red. Sin UID ni claves. */
export interface TarjetaQuiosco { placa_id: string; worker_ref: string }

export interface RespuestaRegistroEtiqueta {
  estado: "registrada" | "rechazado";
  motivo?: string;
  placa_id?: string;
  tipo?: string;
  estado_placa?: string;
  uid_fin?: string;
}

export const TEXTO_ESTADO_ETIQUETA: Record<string, string> = {
  en_provision: "Pendiente de provisión", activa: "Activa", reserva: "En reserva", revocada: "Revocada", retirada: "Retirada",
};
export const TEXTO_MOTIVO_REVOCACION: Record<string, string> = {
  perdida: "Pérdida", robo: "Robo", baja_trabajador: "Baja de la persona", sustitucion: "Sustituida", deterioro: "Deterioro", compromiso: "Sospecha de copia", otro: "Otro motivo",
};
export const TEXTO_MOTIVO_ALTA: Record<string, string> = {
  solo_el_administrador: "Solo el administrador registra etiquetas.", pide_segundo_factor: "Confirma con tu segundo factor para registrar etiquetas.",
  modulo_no_contratado: "Las placas NFC no están contratadas.", uid_no_valido: "El número de la etiqueta debe tener 14 cifras hexadecimales.",
  uid_no_registrable: "Esa etiqueta no se puede registrar: ya está en uso.", tipo_no_valido: "Elige si es una placa de sede o una tarjeta de persona.",
  sede_no_valida: "Elige una sede de tu empresa.", zona_no_valida: "La zona no es de esa sede.", trabajador_desconocido: "Elige a la persona de la tarjeta.",
  trabajador_de_baja: "La persona está de baja.", una_placa_no_tiene_titular: "Una placa es de la sede, no de una persona.",
  ya_tiene_tarjeta: "Esa persona ya tiene una tarjeta: sustitúyela para darle otra.", sustitucion_no_valida: "Esa etiqueta no se puede sustituir con esta.",
  etiqueta_a_sustituir_desconocida: "La etiqueta que quieres sustituir no existe.", nombre_demasiado_largo: "El nombre es demasiado largo.",
  sin_sesion: "La sesión ha caducado. Vuelve a entrar.", servicio_no_disponible: "El servicio de etiquetas no está disponible ahora. Prueba en un minuto.",
};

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
  placa_no_valida: "La etiqueta no es válida. Acércala otra vez; si sigue igual, avisa a tu supervisor.", placa_revocada: "Esta etiqueta está revocada.",
  placa_retirada: "Esta etiqueta está retirada.", placa_en_reserva: "Esta etiqueta no está en servicio.", placa_en_provision: "Esta etiqueta aún no está activada.",
  epoca_antigua: "Esa etiqueta se reprogramó: usa la nueva.", sede_distinta_de_la_placa: "Esa placa es de otra sede.", zona_distinta_de_la_placa: "Esa placa es de otra zona.",
  placa_sin_sede: "Esa placa no tiene sede asignada.", etiqueta_no_es_una_placa_de_sede: "Esa etiqueta es una tarjeta personal, no una placa de la sede.",
  etiqueta_no_es_una_tarjeta: "Esa etiqueta es una placa de la sede, no una tarjeta personal.", tarjeta_de_otra_persona: "Esa tarjeta es de otra persona.",
  tarjeta_solo_en_terminal_de_la_sede: "La tarjeta se pasa por la tableta de la sede.", metodo_y_mensaje_de_placa_no_coinciden: "La lectura de la etiqueta está incompleta.",
  contador_repetido: "Ese toque de la etiqueta ya se había usado: queda en revisión.", retenido_descartado: "Ese fichaje se revisó y se descartó.",
  falta_paso_de_acceso: "Falta un paso de acceso: completa tu segundo factor.", evento_no_ligado_a_la_etiqueta: "Eso no se firma con una etiqueta.",
  foto_obligatoria: "La sede exige foto al fichar.", firma_obligatoria: "La sede exige firma al fichar.", passkey_sin_verificacion_de_usuario: "La llave debe desbloquearse con la huella o el rostro del teléfono.",
};
