// Geometría de la vista de línea de tiempo: pura y sin DOM. Estudiada de react-calendar-timeline
// (namespace-ee/react-calendar-timeline, MIT, src/lib/utility/calendar.tsx) y reescrita porque ese paquete exige
// moment, interactjs y React < 19. Se toman de allí las ideas de calculateXPositionForTime / calculateTimeForXPosition
// (relación lineal entre tiempo y píxeles), collision + groupStack (los elementos que se solapan en una fila se apilan
// en carriles, cada uno en el primero libre), iterateTimes (marcas de escala por unidad de tiempo) y
// calculateInteractionNewTimes (al arrastrar, el inicio se ajusta a un paso y la duración se conserva).
import { fechaLocal, instanteDe, sumarDias } from "../lib/tiempo.ts";

const HORA = 3_600_000;

export interface VistaTiempo { inicio: number; fin: number; ancho: number }

export const tiempoAX = (t: number, v: VistaTiempo): number => ((t - v.inicio) / (v.fin - v.inicio)) * v.ancho;
export const xATiempo = (x: number, v: VistaTiempo): number => v.inicio + (x / v.ancho) * (v.fin - v.inicio);
export const pxPorHora = (v: VistaTiempo): number => v.ancho / ((v.fin - v.inicio) / HORA);

/** Ajusta un instante al paso más cercano (minutos), contado desde el inicio de la vista. */
export function ajustarAPaso(t: number, v: VistaTiempo, pasoMin: number): number {
  const paso = pasoMin * 60_000;
  return v.inicio + Math.round((t - v.inicio) / paso) * paso;
}

/** Nuevo intervalo al arrastrar dxPx: el inicio se ajusta al paso y la duración se conserva. */
export function desplazarConAjuste(inicio: number, fin: number, dxPx: number, v: VistaTiempo, pasoMin: number): { inicio: number; fin: number } {
  const dur = fin - inicio;
  const nuevo = ajustarAPaso(inicio + (dxPx / v.ancho) * (v.fin - v.inicio), v, pasoMin);
  return { inicio: nuevo, fin: nuevo + dur };
}

export interface ElementoLinea { id: string; inicio: number; fin: number }

/** Apila en carriles los elementos que se solapan: cada uno va al primer carril cuyo último fin no pase de su inicio. */
export function apilarEnCarriles(elementos: ElementoLinea[]): { carril: Record<string, number>; carriles: number } {
  const orden = [...elementos].sort((a, b) => a.inicio - b.inicio || a.fin - b.fin || a.id.localeCompare(b.id));
  const finDeCarril: number[] = [];
  const carril: Record<string, number> = {};
  for (const e of orden) {
    let i = finDeCarril.findIndex((f) => f <= e.inicio);
    if (i < 0) { i = finDeCarril.length; finDeCarril.push(e.fin); } else finDeCarril[i] = e.fin;
    carril[e.id] = i;
  }
  return { carril, carriles: Math.max(1, finDeCarril.length) };
}

export interface Marca { t: number; x: number; etiqueta: string; mayor: boolean }

const PASOS_HORAS = [1, 2, 3, 6, 12, 24];

/** Marcas de escala: una por día (mayor, a medianoche local) y las horas intermedias que caben con pxMinimo de separación. */
export function marcasEscala(v: VistaTiempo, tz: string, pxMinimo = 44): Marca[] {
  const porHora = pxPorHora(v);
  const paso = PASOS_HORAS.find((h) => h * porHora >= pxMinimo) ?? 24;
  const primero = fechaLocal(new Date(v.inicio).toISOString(), tz);
  const ultimo = fechaLocal(new Date(v.fin - 1).toISOString(), tz);
  const out: Marca[] = [];
  for (let f = primero; f <= ultimo; f = sumarDias(f, 1)) {
    for (let h = 0; h < 24; h += paso) {
      const hh = `${String(h).padStart(2, "0")}:00`;
      const t = Date.parse(instanteDe(f, hh, tz));
      if (t < v.inicio || t >= v.fin) continue;
      out.push({ t, x: tiempoAX(t, v), etiqueta: h === 0 ? f.slice(8) + "/" + f.slice(5, 7) : hh, mayor: h === 0 });
    }
  }
  return out;
}

/** Índice de la fila que contiene la coordenada y, dadas las alturas de las filas; se acota a la primera y la última. */
export function filaDeY(y: number, alturas: number[]): number {
  let acum = 0;
  for (let i = 0; i < alturas.length; i++) {
    acum += alturas[i]!;
    if (y < acum) return i;
  }
  return Math.max(0, alturas.length - 1);
}

/** Vista de una semana (lunes a domingo, hora local) o de un día, como intervalo en ms. */
export function vistaDeDias(desde: string, dias: number, tz: string, ancho: number): VistaTiempo {
  return { inicio: Date.parse(instanteDe(desde, "00:00", tz)), fin: Date.parse(instanteDe(sumarDias(desde, dias), "00:00", tz)), ancho };
}
