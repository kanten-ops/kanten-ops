// Estado de una ronda en el teléfono: lo que se hace se aplica enseguida (sin esperar a la red) y se vuelve a calcular con lo
// que diga el servidor cuando llegue. Puro y sin DOM, para probarlo con node:test.
import type { LecturaResumen, MetodoPunto, PuntoRonda, RondaAgenda } from "./tipos.ts";

export interface LecturaLocal { id: string; punto: string; metodo: MetodoPunto; leida_en: string; pendiente: boolean }

export interface RondaLocal extends RondaAgenda {
  /** Lecturas y saltos hechos en este teléfono que el servidor aún no ha confirmado. */
  locales: LecturaLocal[];
  saltosLocales: { id: string; punto: string; motivo: string }[];
  cierrePendiente: boolean;
}

export function desdeServidor(r: RondaAgenda, anterior: RondaLocal | null): RondaLocal {
  const confirmadas = new Set(r.lecturas.filter((l) => l.valida).map((l) => l.id));
  return {
    ...r,
    locales: (anterior?.locales ?? []).filter((l) => !confirmadas.has(l.id) && !r.lecturas.some((x) => x.id === l.id)),
    saltosLocales: (anterior?.saltosLocales ?? []).filter((s) => !r.saltos.some((x) => x.punto === s.punto)),
    cierrePendiente: anterior?.cierrePendiente === true && r.estado === "en_curso",
  };
}

export const puntosResueltos = (r: RondaLocal): Set<string> => new Set([
  ...r.lecturas.filter((l) => l.valida && l.punto).map((l) => l.punto as string),
  ...r.locales.map((l) => l.punto),
  ...r.saltos.map((s) => s.punto),
  ...r.saltosLocales.map((s) => s.punto),
]);

/** Puntos que faltan, en el orden de la ruta. */
export function pendientes(r: RondaLocal): PuntoRonda[] {
  const hechos = puntosResueltos(r);
  return [...r.puntos].sort((a, b) => a.orden - b.orden).filter((p) => !hechos.has(p.punto));
}
/** El siguiente que toca (el primero que falta). Con orden libre, cualquiera vale y esto es solo una guía. */
export const siguiente = (r: RondaLocal): PuntoRonda | null => pendientes(r)[0] ?? null;

/** ¿Leer este punto ahora sería salirse del orden de la ruta? */
export function fueraDeOrden(r: RondaLocal, punto: string): boolean {
  const s = siguiente(r);
  return r.orden_estricto && s !== null && s.punto !== punto;
}

export function conLectura(r: RondaLocal, l: LecturaLocal): RondaLocal {
  if (r.locales.some((x) => x.id === l.id)) return r;
  return { ...r, estado: r.estado === "programada" ? "en_curso" : r.estado, locales: [...r.locales, l] };
}
export function conSalto(r: RondaLocal, s: { id: string; punto: string; motivo: string }): RondaLocal {
  if (r.saltosLocales.some((x) => x.id === s.id)) return r;
  return { ...r, estado: r.estado === "programada" ? "en_curso" : r.estado, saltosLocales: [...r.saltosLocales, s] };
}
export const avance = (r: RondaLocal): { hechos: number; total: number } => ({ hechos: puntosResueltos(r).size, total: r.puntos.length });

/** Lo que falta para dar la ronda por completa: los puntos obligatorios sin leer (uno saltado sigue faltando). */
export function obligatoriosSinLeer(r: RondaLocal): PuntoRonda[] {
  const leidos = new Set([...r.lecturas.filter((l) => l.valida && l.punto).map((l) => l.punto as string), ...r.locales.map((l) => l.punto)]);
  return r.puntos.filter((p) => p.obligatorio && !leidos.has(p.punto));
}
export const lecturaValida = (l: LecturaResumen): boolean => l.valida;

/** Tiempo para la siguiente ventana: texto corto de lo que queda hasta la hora prevista, o de lo que se ha pasado. */
export function textoPlazo(ahora: number, inicio: string, fin: string, estado: string): string {
  const i = Date.parse(inicio);
  const f = Date.parse(fin);
  const min = (ms: number) => Math.round(Math.abs(ms) / 60000);
  if (estado === "programada") return ahora < i ? `Empieza en ${min(i - ahora)} min` : `Debería haber empezado hace ${min(ahora - i)} min`;
  if (estado === "en_curso") return ahora <= f ? `Quedan ${min(f - ahora)} min` : `Pasó el plazo hace ${min(ahora - f)} min`;
  return "";
}
