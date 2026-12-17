// Geocerca en el navegador: solo sirve para avisar ANTES de fichar y para dibujar en la consola.
// La decisión que cuenta la toma el servidor (fich.evaluar_geocerca) con la posición del instante de
// fichar. Usa Turf.js (MIT): booleanPointInPolygon, distance, pointToLineDistance y polygonToLine.
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import distance from "@turf/distance";
import pointToLineDistance from "@turf/point-to-line-distance";
import { point, polygon, lineString } from "@turf/helpers";
import type { GeocercaVigente } from "./tipos.ts";

export type ResultadoGeocerca = "dentro" | "fuera" | "desconocida";

export function evaluarLocal(geo: GeocercaVigente | null, pos: { lat: number; lon: number; precisionM: number } | null, precisionMaxM = 150): { resultado: ResultadoGeocerca; distanciaM: number | null } {
  if (!geo || geo.tipo === null || !pos) return { resultado: "desconocida", distanciaM: null };
  const p = point([pos.lon, pos.lat]);
  let dentro: boolean;
  let d: number;
  if (geo.tipo === "circulo") {
    const dc = distance(p, point(geo.centro), { units: "meters" });
    dentro = dc <= geo.radio_m;
    d = Math.abs(dc - geo.radio_m);
  } else {
    dentro = booleanPointInPolygon(p, polygon([geo.anillo]));
    d = pointToLineDistance(p, lineString(geo.anillo), { units: "meters" });
  }
  let resultado: ResultadoGeocerca = "desconocida";
  if (pos.precisionM <= precisionMaxM) {
    if (dentro && d >= pos.precisionM) resultado = "dentro";
    else if (!dentro && d > pos.precisionM) resultado = "fuera";
  }
  return { resultado, distanciaM: Math.round(d) };
}

/** Círculo aproximado como polígono de 48 lados, para dibujarlo y editarlo igual que un polígono. */
export function circuloComoAnillo(centro: [number, number], radioM: number, lados = 48): [number, number][] {
  const out: [number, number][] = [];
  const [lon, lat] = centro;
  const R = 6371008.8;
  for (let i = 0; i < lados; i++) {
    const a = (2 * Math.PI * i) / lados;
    const dLat = ((radioM * Math.cos(a)) / R) * (180 / Math.PI);
    const dLon = ((radioM * Math.sin(a)) / (R * Math.cos((lat * Math.PI) / 180))) * (180 / Math.PI);
    out.push([Number((lon + dLon).toFixed(6)), Number((lat + dLat).toFixed(6))]);
  }
  out.push([...out[0]!] as [number, number]);
  return out;
}
