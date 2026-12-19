// Lectura de placas NFC con mensaje NDEF (la URL con SDM de la NTAG 424 DNA). En el contenedor usa @capgo/capacitor-nfc
// (MPL-2.0, dependencia SIN modificar, D-066) detrás del interruptor «nfc»; en la web, Web NFC (Chrome en Android). Devuelve
// los textos de los registros de cada placa leída y, si el lector la da, su UID; quien llama decide qué hacer con ello (sdmDeTexto en src/rondas/nfc.ts).
// El móvil no verifica el SDM: lo guarda tal cual y lo verifica el servidor al sincronizar.
import { Capacitor } from "@capacitor/core";
import { capacidadActiva } from "./capacidades.ts";
import { textoDeRegistroNdef } from "./ndef.ts";

interface RegistroWeb { recordType: string; data?: DataView; encoding?: string }
interface EventoWeb extends Event { message: { records: RegistroWeb[] }; serialNumber?: string }
interface LectorWeb extends EventTarget { scan(o?: { signal?: AbortSignal }): Promise<void> }
declare global { interface Window { NDEFReader?: new () => LectorWeb } }

const nativoActivo = (): boolean => Capacitor.isNativePlatform() && capacidadActiva("nfc");

/** Verdadero si se puede intentar leer. En el teléfono, el estado real (NFC apagado, sin NFC) se comprueba al empezar. */
export function soportaLecturaNfc(): boolean {
  if (nativoActivo()) return true;
  return typeof window !== "undefined" && "NDEFReader" in window;
}

export type Parar = () => void;

/** Número de serie (UID) de la etiqueta en hexadecimal minúsculo, sin separadores, o null si el lector no lo da. */
const uidHex = (bytes: readonly number[] | undefined): string | null => (bytes && bytes.length > 0 ? Array.from(bytes, (b) => (b & 0xff).toString(16).padStart(2, "0")).join("") : null);

export interface OpcionesEscucha {
  /** Entrega la lectura aunque la etiqueta no traiga mensaje (para registrar una etiqueta nueva por su UID). */
  admitirSinMensaje?: boolean;
}
type AlLeer = (textos: string[], uid?: string | null) => void;

async function escucharNativo(alTextos: AlLeer, alError: (m: string) => void, o: OpcionesEscucha): Promise<Parar> {
  const { CapacitorNfc } = await import("@capgo/capacitor-nfc");
  const estado = (await CapacitorNfc.getStatus()).status;
  if (estado === "NO_NFC") throw new Error("Este teléfono no tiene NFC. Usa el QR o la lectura manual.");
  if (estado === "NFC_DISABLED") {
    await CapacitorNfc.showSettings().catch(() => {});
    throw new Error("El NFC está apagado. Actívalo en los ajustes del teléfono y vuelve a intentarlo.");
  }
  const lectura = await CapacitorNfc.addListener("nfcEvent", (e) => {
    const textos = (e.tag.ndefMessage ?? []).map(textoDeRegistroNdef).filter((t) => t !== "");
    if (textos.length === 0 && !o.admitirSinMensaje) return alError("La placa no trae un mensaje que OpskrOn entienda.");
    alTextos(textos, uidHex(e.tag.id));
  });
  const fin = await CapacitorNfc.addListener("nfcSessionEnd", (e) => {
    if (e.reason === "sessionTimeout") alError("Se agotó el tiempo. Vuelve a acercar la placa.");
  });
  await CapacitorNfc.startScanning({ invalidateAfterFirstRead: false, iosSessionType: "ndef", alertMessage: "Acerca la parte de arriba del teléfono a la placa" });
  return () => {
    void lectura.remove();
    void fin.remove();
    void CapacitorNfc.stopScanning().catch(() => {});
  };
}

async function escucharWeb(alTextos: AlLeer, alError: (m: string) => void, o: OpcionesEscucha): Promise<Parar> {
  const lector = new window.NDEFReader!();
  const parar = new AbortController();
  lector.addEventListener("reading", (e) => {
    const textos = (e as EventoWeb).message.records.map((r) => (r.data ? new TextDecoder(r.encoding || "utf-8").decode(r.data) : "")).filter((t) => t !== "");
    if (textos.length === 0 && !o.admitirSinMensaje) return alError("La placa no trae un mensaje que OpskrOn entienda.");
    const serie = (e as EventoWeb).serialNumber;
    alTextos(textos, serie ? serie.replace(/[:\s-]/g, "").toLowerCase() : null);
  });
  lector.addEventListener("readingerror", () => alError("No se pudo leer la placa. Acércala más y espera un segundo."));
  await lector.scan({ signal: parar.signal });
  return () => parar.abort();
}

/** Empieza a escuchar. Devuelve la función que para la escucha. Lanza si no hay NFC utilizable. */
export async function escucharPlacas(alTextos: AlLeer, alError: (m: string) => void, opciones: OpcionesEscucha = {}): Promise<Parar> {
  if (nativoActivo()) return escucharNativo(alTextos, alError, opciones);
  if (typeof window === "undefined" || !("NDEFReader" in window)) throw new Error("Este navegador no lee placas NFC. Usa el QR o la lectura manual.");
  return escucharWeb(alTextos, alError, opciones);
}
