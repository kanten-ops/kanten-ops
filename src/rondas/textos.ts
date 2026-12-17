// Textos en castellano de lo que ve la persona: estados, motivos de rechazo, marcas y alertas.
import type { EstadoRonda, MetodoPunto, Situacion, TipoIncidencia, Urgencia } from "./tipos.ts";

export const ROTULO_METODO: Record<MetodoPunto, string> = { nfc_sdm: "Placa NFC", qr_dinamico: "QR dinámico", qr_fijo: "QR impreso", manual_foto: "Manual con foto" };
export const AYUDA_METODO: Record<MetodoPunto, string> = {
  nfc_sdm: "La placa firma cada toque: garantía 4 de 5.",
  qr_dinamico: "Una pantalla en el punto cambia el código cada pocos minutos: garantía 3.",
  qr_fijo: "Etiqueta impresa; se puede fotografiar, por eso la garantía es 2.",
  manual_foto: "Foto y posición dentro de la zona del punto: garantía 1.",
};
export const ROTULO_ESTADO: Record<Situacion, string> = {
  programada: "Programada", en_curso: "En curso", completada: "Completada", incompleta: "Incompleta", omitida: "Omitida", cancelada: "Cancelada", retrasada: "Retrasada",
};
export const CLASE_ESTADO = (s: Situacion | EstadoRonda): string => (s === "completada" ? "" : s === "en_curso" ? "info" : s === "retrasada" || s === "incompleta" || s === "omitida" ? "error" : "neutra");

export const ROTULO_ALERTA: Record<string, string> = {
  ronda_no_iniciada: "Ronda no iniciada", ronda_omitida: "Ronda omitida", ronda_tarde: "Ronda iniciada tarde", ronda_incompleta: "Ronda incompleta",
  punto_no_leido: "Punto no leído", punto_fuera_de_orden: "Punto fuera de orden", intervalo_corto: "Tiempo por debajo del mínimo", intervalo_largo: "Tiempo por encima del máximo",
  salto_justificado: "Punto saltado con motivo", lectura_rechazada: "Lectura rechazada", fuera_de_geocerca: "Lectura fuera de la zona",
  dispositivo_no_vinculado: "Dispositivo no vinculado", incidencia: "Incidencia",
};
export const ROTULO_MARCA: Record<string, string> = {
  fuera_de_orden: "Fuera de orden", intervalo_corto: "Demasiado rápido", intervalo_largo: "Demasiado lento", fuera_de_geocerca: "Fuera de la zona",
  ubicacion_no_confirmada: "Ubicación sin confirmar", dispositivo_no_vinculado: "Dispositivo no vinculado", contador_menor: "Contador de placa anterior",
  salto_de_contador: "Salto de contador", hora_dudosa: "Hora dudosa", lectura_manual_alternativa: "Manual en un punto con otro método", sin_geocerca: "Sin zona definida",
  iniciada_tarde: "Iniciada tarde", sincronizada_tarde: "Sincronizada tarde", tomada: "Tomada por quien la hizo",
};
export const MOTIVO_RECHAZO: Record<string, string> = {
  placa_no_valida: "La placa no se pudo verificar", placa_en_reserva: "La placa está en reserva", placa_revocada: "La placa está revocada", placa_retirada: "La placa está retirada",
  placa_en_provision: "La placa aún está en provisión", epoca_antigua: "Mensaje de una época anterior de la placa", contador_repetido: "Esa lectura de la placa ya se había usado",
  placa_sin_punto: "La placa no está asignada a ningún punto", placa_de_otro_punto: "La placa es de otro punto", qr_no_valido: "El QR no es válido", qr_revocado: "Esa etiqueta fue sustituida",
  qr_caducado: "El QR dinámico había caducado", qr_ya_usado: "Ese QR dinámico ya se usó", qr_de_otro_punto: "El QR es de otro punto",
  punto_fuera_de_la_ronda: "El punto no es de esta ronda", punto_inactivo: "El punto está desactivado", metodo_no_admitido_en_el_punto: "Ese método no vale en este punto",
  punto_ya_leido: "Ese punto ya estaba leído", punto_saltado: "Ese punto se saltó", ronda_cerrada: "La ronda ya estaba cerrada", fuera_de_geocerca: "Estabas fuera de la zona del punto",
  ubicacion_no_confirmada: "No se pudo confirmar la ubicación", dispositivo_no_vinculado: "Dispositivo no vinculado", foto_obligatoria: "Falta la foto", firma_obligatoria: "Falta la firma",
  nota_obligatoria: "Falta la nota", tareas_obligatorias: "Faltan comprobaciones obligatorias", garantia_insuficiente: "La garantía de la lectura no llega al mínimo", fuera_de_orden: "Fuera de orden",
  nfc_sin_verificar: "La placa no se verificó", sin_rol_vigente: "Tu cuenta ya no tiene rol", nfc_solo_por_via_firmada: "La placa NFC solo se lee por la vía firmada",
};
export const ROTULO_INCIDENCIA: Record<TipoIncidencia, string> = { anomalia: "Anomalía", danio: "Daño", intruso: "Intruso o persona sospechosa", averia: "Avería", seguridad: "Seguridad", acceso: "Acceso", otro: "Otro" };
export const ROTULO_URGENCIA: Record<Urgencia, string> = { baja: "Baja", media: "Media", alta: "Alta", critica: "Crítica" };
export const DIAS_SEMANA = ["L", "M", "X", "J", "V", "S", "D"] as const;
export const motivoTexto = (m: string | null | undefined): string => (m ? MOTIVO_RECHAZO[m] ?? m : "");
