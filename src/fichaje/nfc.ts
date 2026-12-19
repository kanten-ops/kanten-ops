// Fichaje con etiqueta NFC: lectura del texto de la placa o la tarjeta y llamadas de su gestión. El teléfono y la tableta NO verifican el
// mensaje: lo guardan tal cual dentro del evento y lo verifica el servidor al sincronizar, con la clave maestra del cliente derivada por UID
// y época. Aquí solo se separa lo que la persona o la tableta necesitan para encolar el evento.
import { llamar } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import { sdmDeTexto } from "../rondas/nfc.ts";
import type { EtiquetaNfc, RespuestaRegistroEtiqueta, RetenidoNfc, TarjetaQuiosco } from "./tipos.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export interface LecturaEtiqueta {
  /** «PICCData:MAC» en hexadecimal minúsculo, tal como lo espera ledger.extraer. */
  sdm: string;
  /** Identificador de la etiqueta que lleva la URL en la ruta (para saber de quién es una tarjeta sin red), o null. No está autenticado: lo que decide es el servidor. */
  ref: string | null;
}

/** Lo que trae una etiqueta leída: el mensaje SDM y, si la URL lo lleva, el identificador de la etiqueta. Null si no es una etiqueta de OpskrOn. */
export function leerEtiqueta(texto: string): LecturaEtiqueta | null {
  const sdm = sdmDeTexto(texto);
  if (!sdm) return null;
  let ref: string | null = null;
  try {
    const partes = new URL(texto.trim()).pathname.split("/").filter(Boolean);
    const ultima = partes[partes.length - 1]?.toLowerCase();
    if (ultima && UUID.test(ultima)) ref = ultima;
  } catch { /* sin URL: solo el mensaje */ }
  return { sdm, ref };
}

/** Grado que el teléfono declara al encolar; el servidor calcula el suyo y no se fía de este. */
export const GRADO_ETIQUETA_NFC = 3;

export const etiquetasNfc = (c: ClienteOps, sede?: string) => llamar<EtiquetaNfc[]>(c, "etiquetas_nfc", { p_sede: sede ?? null });
export const revocarEtiqueta = (c: ClienteOps, id: string, motivo: string) =>
  llamar<{ id: string; estado: string; revocada_en: string | null; repetido: boolean }>(c, "etiqueta_revocar", { p_id: id, p_motivo: motivo });
export const tarjetasDeSede = (c: ClienteOps, sede: string) => llamar<TarjetaQuiosco[]>(c, "kiosco_tarjetas", { p_sede: sede });
export const nfcRetenidos = (c: ClienteOps, sede?: string) => llamar<RetenidoNfc[]>(c, "nfc_retenidos", { p_sede: sede ?? null });
export const revisarNfcRetenido = (c: ClienteOps, id: string, decision: "admitir" | "descartar") =>
  llamar<{ estado: string }>(c, "nfc_revisar_retenido", { p_id: id, p_decision: decision });

export interface DatosAltaEtiqueta {
  uid: string;
  tipo: "placa" | "tarjeta";
  nombre?: string;
  sede_id?: string;
  zona_id?: string;
  worker_ref?: string;
  sustituye?: string;
}

/** Alta o sustitución de una etiqueta. Pasa por la función de borde porque asegura la clave maestra del cliente, que no sale del servicio de confianza. */
export async function registrarEtiqueta(urlBase: string, claveApi: string, token: string, datos: DatosAltaEtiqueta, f: typeof fetch = fetch): Promise<RespuestaRegistroEtiqueta> {
  const r = await f(`${urlBase}/functions/v1/fichaje-nfc/registrar`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: claveApi, authorization: `Bearer ${token}` },
    body: JSON.stringify(datos),
  });
  const cuerpo = (await r.json().catch(() => null)) as RespuestaRegistroEtiqueta | null;
  if (r.status === 401) return { estado: "rechazado", motivo: "sin_sesion" };
  if (!cuerpo || typeof cuerpo.estado !== "string") return { estado: "rechazado", motivo: r.status >= 500 ? "servicio_no_disponible" : "respuesta_no_valida" };
  return cuerpo;
}
