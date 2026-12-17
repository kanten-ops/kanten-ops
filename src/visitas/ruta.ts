// Ruta del día del trabajador ordenada por cercanía. Vecino más próximo desde la posición actual (o desde
// la primera visita si no se conoce) y mejora con 2-opt sobre el recorrido abierto. Distancia en línea
// recta (semiverseno): sin red y sin servicio de mapas, lo que basta para ordenar paradas de una jornada.
// Las visitas sin coordenadas van al final, por hora. Determinista: a igual distancia gana la que figura antes.
// Criterio tomado de estudiar el planificador de rutas de gauzy (AGPL, solo estudio; reimplementado).
import { distanciaM } from "../lib/geocerca.ts";

export interface Punto { latitud: number; longitud: number }
export interface ParadaRuta { id: string; punto: Punto | null; hora: string | null }
export interface RutaOrdenada { orden: string[]; tramosM: (number | null)[]; totalM: number }

const d = (a: Punto, b: Punto) => distanciaM(a, b);

function longitud(origen: Punto | null, ps: Punto[]): number {
  let t = 0;
  let prev = origen;
  for (const p of ps) { if (prev) t += d(prev, p); prev = p; }
  return t;
}

export function ordenarPorCercania(paradas: ParadaRuta[], origen: Punto | null): RutaOrdenada {
  const con = paradas.filter((p): p is ParadaRuta & { punto: Punto } => p.punto !== null);
  const sin = paradas.filter((p) => p.punto === null).sort((a, b) => (a.hora ?? "99").localeCompare(b.hora ?? "99"));
  let ruta: (ParadaRuta & { punto: Punto })[] = [];
  const resto = [...con];
  let actual: Punto | null = origen;
  while (resto.length) {
    let mejor = 0;
    if (actual) {
      let dm = Infinity;
      resto.forEach((p, i) => { const x = d(actual as Punto, p.punto); if (x < dm - 1e-9) { dm = x; mejor = i; } });
    }
    const [sig] = resto.splice(mejor, 1);
    ruta.push(sig!);
    actual = sig!.punto;
  }
  // 2-opt: se invierte un tramo mientras acorte el recorrido (el origen queda fijo).
  let mejora = ruta.length > 2;
  let pasos = 0;
  while (mejora && pasos++ < 50) {
    mejora = false;
    for (let i = 0; i < ruta.length - 1; i++) {
      for (let j = i + 1; j < ruta.length; j++) {
        const cand = [...ruta.slice(0, i), ...ruta.slice(i, j + 1).reverse(), ...ruta.slice(j + 1)];
        if (longitud(origen, cand.map((p) => p.punto)) < longitud(origen, ruta.map((p) => p.punto)) - 1e-6) { ruta = cand; mejora = true; }
      }
    }
  }
  const ordenados = [...ruta, ...sin];
  const tramosM: (number | null)[] = [];
  let prev: Punto | null = origen;
  for (const p of ordenados) {
    tramosM.push(p.punto && prev ? Math.round(d(prev, p.punto)) : null);
    if (p.punto) prev = p.punto;
  }
  return { orden: ordenados.map((p) => p.id), tramosM, totalM: tramosM.reduce<number>((s, x) => s + (x ?? 0), 0) };
}

export function ordenarPorHora(paradas: ParadaRuta[]): string[] {
  return [...paradas].sort((a, b) => (a.hora ?? "99:99").localeCompare(b.hora ?? "99:99")).map((p) => p.id);
}

export function textoDistancia(m: number | null): string {
  return m === null ? "" : m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}
