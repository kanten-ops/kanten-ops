// Comparación de la posición del teléfono con la zona de la sede. Se hace en el dispositivo y solo
// el resultado (dentro, fuera o desconocida) y la precisión viajan en el evento: el servidor no
// recibe la posición en claro y no hay seguimiento continuo (CLAUDE.md, secciones 2 y 5).
export type ResultadoGeocerca = "dentro" | "fuera" | "desconocida";

export interface Posicion { latitud: number; longitud: number; precisionM: number }
export interface ZonaSede { latitud: number; longitud: number; radioM: number }

/** Distancia entre dos puntos en metros (fórmula del semiverseno, radio medio de la Tierra). */
export function distanciaM(a: { latitud: number; longitud: number }, b: { latitud: number; longitud: number }): number {
  const R = 6_371_008.8;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.latitud - a.latitud);
  const dLon = rad(b.longitud - a.longitud);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitud)) * Math.cos(rad(b.latitud)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Dentro si el círculo de incertidumbre cabe entero en la zona; fuera si queda entero fuera;
 * desconocida si la precisión no permite decidir o no hay posición.
 */
export function evaluarGeocerca(pos: Posicion | null, zona: ZonaSede | null): ResultadoGeocerca {
  if (!pos || !zona) return "desconocida";
  const d = distanciaM(pos, zona);
  if (d + pos.precisionM <= zona.radioM) return "dentro";
  if (d - pos.precisionM > zona.radioM) return "fuera";
  return "desconocida";
}
