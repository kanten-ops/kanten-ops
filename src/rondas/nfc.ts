// Lectura de la placa NFC con Web NFC (Chrome en Android, HTTPS y gesto del usuario). Chrome documenta NDEFReader.scan() y
// el evento «reading» con message.records (GoogleChrome/samples, web-nfc, Apache-2.0): se estudió, no se copió.
// La placa NTAG 424 DNA lleva una URL con el mensaje SDM (PICCData cifrado y MAC); el móvil no puede verificarlo, así que lo guarda
// tal cual y el servidor lo verifica al sincronizar. Aquí solo se extrae «picc:mac» del texto leído.

const HEX32 = /^[0-9a-f]{32}$/i;
const HEX16 = /^[0-9a-f]{16}$/i;

/** «picc:mac» desde la URL de la placa (parámetros e y m, o picc_data y cmac, o picc y mac) o desde el propio «picc:mac». */
export function sdmDeTexto(texto: string): string | null {
  const t = texto.trim();
  if (/^[0-9a-f]{32}:[0-9a-f]{16}$/i.test(t)) return t.toLowerCase();
  let params: URLSearchParams;
  try { params = new URL(t).searchParams; } catch {
    const i = t.indexOf("?");
    if (i < 0) return null;
    params = new URLSearchParams(t.slice(i + 1));
  }
  const picc = params.get("e") ?? params.get("picc_data") ?? params.get("picc");
  const mac = params.get("m") ?? params.get("cmac") ?? params.get("mac");
  return picc && mac && HEX32.test(picc) && HEX16.test(mac) ? `${picc}:${mac}`.toLowerCase() : null;
}

interface RegistroNdef { recordType: string; data?: DataView; encoding?: string }
interface EventoNdef extends Event { message: { records: RegistroNdef[] } }
interface LectorNdef extends EventTarget { scan(o?: { signal?: AbortSignal }): Promise<void> }
declare global { interface Window { NDEFReader?: new () => LectorNdef } }

export const soportaWebNfc = (): boolean => typeof window !== "undefined" && "NDEFReader" in window;

function textoDeRegistro(r: RegistroNdef): string {
  if (!r.data) return "";
  const dec = new TextDecoder(r.encoding || (r.recordType === "text" ? "utf-8" : "utf-8"));
  return dec.decode(r.data);
}

/** Empieza a escuchar. Devuelve una función que para la escucha. Si la placa no trae un mensaje SDM, avisa por alError. */
export async function escucharNfc(alLeer: (sdm: string) => void, alError: (mensaje: string) => void): Promise<() => void> {
  if (!soportaWebNfc()) throw new Error("Este navegador no lee placas NFC. Usa el QR o la lectura manual.");
  const lector = new window.NDEFReader!();
  const parar = new AbortController();
  lector.addEventListener("reading", (e) => {
    for (const r of (e as EventoNdef).message.records) {
      const sdm = sdmDeTexto(textoDeRegistro(r));
      if (sdm) return alLeer(sdm);
    }
    alError("La placa no trae un mensaje firmado de Kanten.");
  });
  lector.addEventListener("readingerror", () => alError("No se pudo leer la placa. Acércala más y espera un segundo."));
  await lector.scan({ signal: parar.signal });
  return () => parar.abort();
}
