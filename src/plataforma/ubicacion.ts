// Posición puntual, solo en el instante de fichar o de medir una sede. Sin seguimiento ni segundo plano. En el contenedor usa
// @capacitor/geolocation (MIT) detrás del interruptor «geolocalizacion»; en la web, la API del navegador. El permiso se pide
// al llamar a esta función (es decir, al tocar «fichar»), nunca al abrir la app. Si la persona lo niega, o falla, devuelve
// null: se ficha igualmente, sin posición (regla de tienda de Apple: no se puede exigir la ubicación).
import { Capacitor } from "@capacitor/core";
import { capacidadActiva } from "./capacidades.ts";

export interface PosicionPlano { latitud: number; longitud: number; precisionM: number }

function porNavegador(esperaMs: number, antiguedadMs: number): Promise<PosicionPlano | null> {
  return new Promise((resolver) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolver(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolver({ latitud: p.coords.latitude, longitud: p.coords.longitude, precisionM: Math.round(p.coords.accuracy) }),
      () => resolver(null),
      { enableHighAccuracy: true, timeout: esperaMs, maximumAge: antiguedadMs },
    );
  });
}

async function porCapacitor(esperaMs: number, antiguedadMs: number): Promise<PosicionPlano | null> {
  try {
    const { Geolocation } = await import("@capacitor/geolocation");
    let permiso = await Geolocation.checkPermissions();
    if (permiso.location !== "granted" && permiso.coarseLocation !== "granted") {
      if (permiso.location === "denied") return null;
      permiso = await Geolocation.requestPermissions({ permissions: ["location"] });
    }
    if (permiso.location !== "granted" && permiso.coarseLocation !== "granted") return null;
    const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: esperaMs, maximumAge: antiguedadMs });
    return { latitud: p.coords.latitude, longitud: p.coords.longitude, precisionM: Math.round(p.coords.accuracy) };
  } catch {
    return null;
  }
}

export function posicionPuntual(esperaMs = 8000, antiguedadMs = 30_000): Promise<PosicionPlano | null> {
  if (Capacitor.isNativePlatform() && capacidadActiva("geolocalizacion")) return porCapacitor(esperaMs, antiguedadMs);
  return porNavegador(esperaMs, antiguedadMs);
}
