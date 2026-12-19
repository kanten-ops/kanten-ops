// Piezas puras de la evidencia de un fichaje, iguales en el teléfono y en el servidor
// (supabase/migrations/20261221000100_metodos_de_fichaje.sql). Si una cambia, cambia la otra: lo
// comprueban src/fichaje/evidencia.test.ts y la prueba pgTAP 09.

async function sha256Hex(texto: string | Uint8Array): Promise<string> {
  const bytes = typeof texto === "string" ? new TextEncoder().encode(texto) : texto;
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
  return Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
}
export { sha256Hex };

/** Compromiso de posición del evento: ata la posición enviada aparte al evento firmado. */
export function compromisoPosicion(eventId: string, lat: number, lon: number, precisionM: number): Promise<string> {
  return sha256Hex(`${eventId}:${lat.toFixed(6)}:${lon.toFixed(6)}:${Math.round(precisionM)}`);
}

/**
 * ¿Toca foto en este fichaje? Determinista por evento: los primeros 32 bits del SHA-256 del
 * identificador, módulo 100, frente al porcentaje de la política (0 nunca, 100 siempre).
 */
export async function fotoRequerida(eventId: string, pct: number): Promise<boolean> {
  if (pct <= 0) return false;
  if (pct >= 100) return true;
  const h = await sha256Hex(eventId);
  return parseInt(h.slice(0, 8), 16) % 100 < pct;
}

export function rutaFirma(tenantId: string, sedeId: string, eventId: string): string {
  return `${tenantId}/${sedeId}/${eventId}.firma.png`;
}

export function rutaFoto(tenantId: string, sedeId: string, eventId: string): string {
  return `${tenantId}/${sedeId}/${eventId}.jpg`;
}

/** Grado de garantía que el teléfono declara; el servidor lo recalcula con la misma regla (fich.grado). */
export function gradoLocal(metodo: string, verificacionUsuario: boolean, refuerzo: boolean, dentro: boolean): number {
  const base = metodo === "sesion_app" ? 1 : metodo === "pin_kiosco" ? 1 : metodo === "qr_dinamico" ? 2 : metodo === "nfc_sdm" || metodo === "tarjeta_terminal" ? 3 : metodo === "passkey" ? (verificacionUsuario ? 4 : 3) : 0;
  return Math.min(5, base + (refuerzo ? 1 : 0) + (dentro ? 1 : 0));
}
