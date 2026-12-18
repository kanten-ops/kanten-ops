// Llamadas a las funciones de api de los métodos de fichaje.
import { llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import type { CanjeQr, ConfigFichaje, FichajeConEvidencia, PasskeyFila, PinSede, PlantillaQuiosco, PoliticaFichaje, QrEmitido } from "./tipos.ts";

export const configFichaje = (c: ClienteOps, sede?: string) => llamar<ConfigFichaje>(c, "config_fichaje", { p_sede: sede ?? null });
export const emitirQr = (c: ClienteOps, sede: string) => llamar<QrEmitido>(c, "emitir_qr", { p_sede: sede });
export const canjearQr = (c: ClienteOps, token: string) => llamar<CanjeQr>(c, "canjear_qr", { p_token: token });
export const plantillaQuiosco = (c: ClienteOps, sede: string) => llamar<PlantillaQuiosco>(c, "kiosco_plantilla", { p_sede: sede });
export const politicaFichaje = (c: ClienteOps, sede?: string) => llamar<PoliticaFichaje>(c, "politica_fichaje", { p_sede: sede ?? null });
export const publicarPolitica = (c: ClienteOps, documento: unknown, sede?: string) =>
  llamar<{ estado: string; errores?: string[]; motivo?: string; version?: number }>(c, "publicar_politica", { p_documento: documento, p_sede: sede ?? null });
export const fijarGeocerca = (c: ClienteOps, a: { sede: string; tipo: "poligono" | "circulo"; anillo?: unknown; lat?: number; lon?: number; radio?: number; modo: string }) =>
  llamar<{ estado: string; version: number }>(c, "fijar_geocerca", { p_sede: a.sede, p_tipo: a.tipo, p_anillo: a.anillo ?? null, p_centro_lat: a.lat ?? null, p_centro_lon: a.lon ?? null, p_radio_m: a.radio ?? null, p_modo: a.modo });
export const fijarPin = (c: ClienteOps, worker: string, pin?: string) => llamar<{ estado: string; pin: string | null }>(c, "fijar_pin", { p_worker_ref: worker, p_pin: pin ?? null });
export const pinesDeSede = (c: ClienteOps, sede: string) => llamar<PinSede[]>(c, "pines_de_sede", { p_sede: sede });
export const misPasskeys = (c: ClienteOps) => llamar<PasskeyFila[]>(c, "mis_passkeys");
export const revocarPasskey = (c: ClienteOps, id: string) => llamar<boolean>(c, "revocar_passkey", { p_id: id });
export const fichajesConEvidencia = (c: ClienteOps, desde: string, hasta: string, sede?: string) =>
  llamar<FichajeConEvidencia[]>(c, "fichajes_con_evidencia", { p_desde: desde, p_hasta: hasta, p_sede: sede ?? null });
export const fotosVencidas = (c: ClienteOps) => llamar<{ event_id: string; ruta: string }[]>(c, "fotos_vencidas");
export const marcarFotoBorrada = (c: ClienteOps, id: string) => llamar<boolean>(c, "marcar_foto_borrada", { p_event_id: id });
