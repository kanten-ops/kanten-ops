// Posición del teléfono solo en el instante pedido (llegada, foto): sin seguimiento continuo. Si el permiso
// no está dado, o tarda, el resultado es «desconocida» y la visita sigue adelante.
import { evaluarGeocerca, type Posicion, type ResultadoGeocerca } from "../lib/geocerca.ts";

export function obtenerPosicion(esperaMs = 6000, antiguedadMs = 30_000): Promise<Posicion | null> {
  return new Promise((resolver) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolver(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolver({ latitud: p.coords.latitude, longitud: p.coords.longitude, precisionM: Math.round(p.coords.accuracy) }),
      () => resolver(null),
      { enableHighAccuracy: true, timeout: esperaMs, maximumAge: antiguedadMs },
    );
  });
}

export interface Medicion { geocerca: ResultadoGeocerca; posicion: Posicion | null }

export async function medirContraInmueble(inm: { latitud: number | null; longitud: number | null; radio_m: number }): Promise<Medicion> {
  const posicion = await obtenerPosicion();
  const zona = inm.latitud !== null && inm.longitud !== null ? { latitud: inm.latitud, longitud: inm.longitud, radioM: inm.radio_m } : null;
  return { posicion, geocerca: evaluarGeocerca(posicion, zona) };
}
