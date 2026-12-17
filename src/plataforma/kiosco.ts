// Modo kiosco de Android (@capgo/capacitor-android-kiosk, MPL-2.0, sin modificar). INERTE por defecto: solo actúa con el
// interruptor «kiosco» encendido y en Android. Da pantalla inmersiva y bloqueo de teclas; NO es el bloqueo de tarea de Android
// (lock task), que exige un DPC propio y aprovisionar el aparato (nota T_apps_nativas, sección 5.2). Sin eso la persona
// puede salir si sabe cómo: no es una barrera de seguridad. En iPad se usa «Acceso guiado» del sistema.
import { Capacitor } from "@capacitor/core";
import { capacidadActiva } from "./capacidades.ts";

export const kioscoDisponible = (): boolean => Capacitor.getPlatform() === "android" && capacidadActiva("kiosco");

export async function estadoKiosco(): Promise<{ disponible: boolean; activo: boolean }> {
  if (!kioscoDisponible()) return { disponible: false, activo: false };
  const { CapacitorAndroidKiosk } = await import("@capgo/capacitor-android-kiosk");
  return { disponible: true, activo: (await CapacitorAndroidKiosk.isInKioskMode()).isInKioskMode };
}

export async function entrarEnKiosco(): Promise<boolean> {
  if (!kioscoDisponible()) return false;
  const { CapacitorAndroidKiosk } = await import("@capgo/capacitor-android-kiosk");
  await CapacitorAndroidKiosk.enterKioskMode({ restoreAfterReboot: false });
  return true;
}

export async function salirDelKiosco(): Promise<boolean> {
  if (!kioscoDisponible()) return false;
  const { CapacitorAndroidKiosk } = await import("@capgo/capacitor-android-kiosk");
  await CapacitorAndroidKiosk.exitKioskMode();
  return true;
}
