// Notificaciones. Locales (@capacitor/local-notifications, MIT) detrás del interruptor «notificacionesLocales»: sirven para
// recordar un turno o un fichaje pendiente y no necesitan servidor. Remotas (@capacitor/push-notifications, MIT) detrás
// de «notificacionesPush», APAGADO por defecto: sin proyecto de Firebase (Android) ni clave de APNs (iPhone) no hay nada que
// registrar, y pedir el permiso sin poder enviar nada solo molestaría. Con el interruptor apagado ni se carga el plugin.
import { Capacitor } from "@capacitor/core";
import { capacidadActiva } from "./capacidades.ts";

export type ResultadoNotificacion = "programada" | "sin_permiso" | "no_disponible";

/** Programa un aviso local dentro de `enSegundos`. Pide el permiso la primera vez, al tocar el botón que lo origina. */
export async function notificarLocal(o: { titulo: string; cuerpo: string; enSegundos?: number; id?: number }): Promise<ResultadoNotificacion> {
  if (!Capacitor.isNativePlatform() || !capacidadActiva("notificacionesLocales")) return "no_disponible";
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    let permiso = (await LocalNotifications.checkPermissions()).display;
    if (permiso !== "granted") permiso = (await LocalNotifications.requestPermissions()).display;
    if (permiso !== "granted") return "sin_permiso";
    await LocalNotifications.schedule({
      notifications: [{ id: o.id ?? Math.floor(Date.now() % 2_000_000_000), title: o.titulo, body: o.cuerpo, schedule: { at: new Date(Date.now() + (o.enSegundos ?? 1) * 1000), allowWhileIdle: true } }],
    });
    return "programada";
  } catch {
    return "no_disponible";
  }
}

export type ResultadoPush = "inerte" | "registrada" | "sin_permiso" | "error";

/**
 * Registro de notificaciones remotas. Inerte mientras no se encienda «notificacionesPush». Devuelve el token del dispositivo
 * para que el servidor lo guarde cuando exista la configuración (no hay tabla ni función de envío todavía).
 */
export async function registrarPush(alToken: (token: string) => void): Promise<ResultadoPush> {
  if (!Capacitor.isNativePlatform() || !capacidadActiva("notificacionesPush")) return "inerte";
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    let permiso = (await PushNotifications.checkPermissions()).receive;
    if (permiso !== "granted") permiso = (await PushNotifications.requestPermissions()).receive;
    if (permiso !== "granted") return "sin_permiso";
    await PushNotifications.addListener("registration", (t) => alToken(t.value));
    await PushNotifications.register();
    return "registrada";
  } catch {
    return "error";
  }
}
