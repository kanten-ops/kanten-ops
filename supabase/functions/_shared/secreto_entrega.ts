// Comprobaciones de secretos de las funciones de entrega y gestión de webhooks. Probado en secreto_entrega.test.ts.
import { timingSafeEqual } from 'node:crypto';

const enc = new TextEncoder();

async function sha256(s: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
}

/**
 * Compara el secreto recibido con el esperado sin revelar su longitud ni medir el tiempo de la comparación: se comparan los SHA-256 de ambos,
 * que miden siempre lo mismo, con timingSafeEqual (revisión de seguridad 19-12-2026, B-2). Un secreto esperado vacío no valida nada.
 */
export async function secretoValido(recibido: string, esperado: string): Promise<boolean> {
  if (!esperado) return false;
  const [a, b] = await Promise.all([sha256(recibido), sha256(esperado)]);
  return timingSafeEqual(a, b);
}

/** La clave de envoltura de los secretos de webhook son 64 cifras hexadecimales (32 bytes), como OPS_KEK_SDM. */
export function kekWebhookValida(k: string | undefined | null): k is string {
  return typeof k === 'string' && /^[0-9a-f]{64}$/.test(k);
}
