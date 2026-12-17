// Atestación del dispositivo (@capgo/capacitor-app-attest, MPL-2.0, sin modificar): App Attest en iPhone y Play Integrity
// en Android. INERTE por defecto (interruptor «atestacion» apagado). Hoy solo permite preguntar si el aparato la soporta:
// generar y enviar atestaciones exige la función de borde que las verifica en el servidor (supabase/functions/atestacion,
// no existe) y, en Android, el número de proyecto de Google Cloud. No se pide ni se escribe ningún secreto aquí.
import { Capacitor } from "@capacitor/core";
import { capacidadActiva } from "./capacidades.ts";

export interface SoporteAtestacion { activa: boolean; soportada: boolean; formato: string | null }

export async function soporteAtestacion(): Promise<SoporteAtestacion> {
  if (!Capacitor.isNativePlatform() || !capacidadActiva("atestacion")) return { activa: false, soportada: false, formato: null };
  try {
    const { AppAttest } = await import("@capgo/capacitor-app-attest");
    const r = await AppAttest.isSupported();
    return { activa: true, soportada: r.isSupported, formato: r.format };
  } catch {
    return { activa: true, soportada: false, formato: null };
  }
}
