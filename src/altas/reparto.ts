// Reparto de las filas de un archivo entre empresas y sedes: a cuál va cada fila o grupo de filas.
// Cuatro maneras, todas puras y probadas aparte de la pantalla:
//  - una:        todas las filas a un mismo destino;
//  - columna:    por el valor de una columna (por ejemplo, el país o la etiqueta), con un destino por valor;
//  - rangos:     por números de fila (de la fila 2 a la 500 a un destino, de la 501 a la 900 a otro);
//  - equitativo: por turnos entre varios destinos, una fila a cada uno en rotación.
// Una fila sin destino no se importa y se cuenta aparte (no es un error del archivo).
import type { TablaLeida } from "./lector.ts";
import { clave, limpiar } from "./normalizar.ts";

/** Empresa y sede de destino, por identificador. */
export interface Destino {
  empresa: string;
  sede: string;
}

export type Regla =
  | { tipo: "una"; destino: Destino | null }
  | { tipo: "columna"; columna: number; porValor: Record<string, Destino | null>; resto: Destino | null }
  | { tipo: "rangos"; rangos: { desde: number; hasta: number; destino: Destino | null }[]; resto: Destino | null }
  | { tipo: "equitativo"; destinos: Destino[] };

/** Clave de comparación de un valor de columna: sin acentos ni mayúsculas, y «(vacío)» si no hay nada. */
export const claveValor = (v: unknown): string => clave(limpiar(v)) || "(vacío)";

export function valoresDistintos(tabla: TablaLeida, columna: number, max = 100): { clave: string; texto: string; n: number }[] {
  const m = new Map<string, { texto: string; n: number }>();
  for (const f of tabla.filas) {
    const texto = limpiar(f[columna] ?? "");
    const k = claveValor(texto);
    const e = m.get(k);
    if (e) e.n++;
    else m.set(k, { texto: texto || "(vacío)", n: 1 });
  }
  return [...m.entries()].map(([k, v]) => ({ clave: k, ...v })).sort((a, b) => b.n - a.n || a.texto.localeCompare(b.texto)).slice(0, max);
}

/** Destino de cada fila de la tabla, en el orden de la tabla. */
export function asignarDestinos(tabla: TablaLeida, regla: Regla): (Destino | null)[] {
  const n = tabla.filas.length;
  switch (regla.tipo) {
    case "una":
      return Array.from({ length: n }, () => regla.destino);
    case "columna":
      return tabla.filas.map((f) => {
        const k = claveValor(f[regla.columna] ?? "");
        return Object.hasOwn(regla.porValor, k) ? (regla.porValor[k] ?? null) : regla.resto;
      });
    case "rangos":
      return Array.from({ length: n }, (_, i) => {
        const fila = i + 2;
        const r = regla.rangos.find((x) => fila >= x.desde && fila <= x.hasta);
        return r ? r.destino : regla.resto;
      });
    case "equitativo": {
      if (regla.destinos.length === 0) return Array.from({ length: n }, () => null);
      return Array.from({ length: n }, (_, i) => regla.destinos[i % regla.destinos.length] ?? null);
    }
  }
}

/** Problemas de una regla que impiden aplicarla (rangos solapados o al revés, equitativo sin destinos…). */
export function problemasDeRegla(regla: Regla, totalFilas: number): string[] {
  const p: string[] = [];
  if (regla.tipo === "rangos") {
    const ord = [...regla.rangos].sort((a, b) => a.desde - b.desde);
    for (const r of ord) {
      if (!Number.isInteger(r.desde) || !Number.isInteger(r.hasta) || r.desde < 2 || r.hasta < r.desde) p.push(`El rango ${r.desde}–${r.hasta} no es válido: las filas de datos empiezan en la 2 y «hasta» no puede ser menor que «desde».`);
      if (r.hasta > totalFilas + 1) p.push(`El rango ${r.desde}–${r.hasta} pasa de la última fila (${totalFilas + 1}).`);
    }
    for (let i = 1; i < ord.length; i++) if (ord[i]!.desde <= ord[i - 1]!.hasta) p.push(`Los rangos ${ord[i - 1]!.desde}–${ord[i - 1]!.hasta} y ${ord[i]!.desde}–${ord[i]!.hasta} se solapan.`);
  }
  if (regla.tipo === "equitativo" && regla.destinos.length === 0) p.push("Elige al menos un destino para el reparto equitativo.");
  return p;
}

/** Cuántas filas van a cada destino (clave «empresa/sede») y cuántas se quedan sin destino. */
export function contarPorDestino(destinos: readonly (Destino | null)[]): { porDestino: Map<string, number>; sinDestino: number } {
  const porDestino = new Map<string, number>();
  let sinDestino = 0;
  for (const d of destinos) {
    if (!d) { sinDestino++; continue; }
    const k = `${d.empresa}/${d.sede}`;
    porDestino.set(k, (porDestino.get(k) ?? 0) + 1);
  }
  return { porDestino, sinDestino };
}

// ---- Borrador de la pantalla de reparto ------------------------------------------------------------
// La pantalla guarda destinos como texto «empresa|sede» (vacío = sin destino) y aquí se convierten a Regla.

export const codificarDestino = (d: Destino | null): string => (d ? `${d.empresa}|${d.sede}` : "");
export function decodificarDestino(s: string): Destino | null {
  const i = s.indexOf("|");
  return s === "" || i < 0 ? null : { empresa: s.slice(0, i), sede: s.slice(i + 1) };
}

export type ModoReparto = "una" | "columna" | "rangos" | "equitativo";

export interface BorradorReparto {
  modo: ModoReparto;
  una: string;
  columna: number;
  porValor: Record<string, string>;
  resto: string;
  rangos: { desde: string; hasta: string; destino: string }[];
  equitativo: string[];
}

export const borradorInicial = (): BorradorReparto => ({ modo: "una", una: "", columna: 0, porValor: {}, resto: "", rangos: [{ desde: "2", hasta: "", destino: "" }], equitativo: [""] });

export function aRegla(b: BorradorReparto): Regla {
  switch (b.modo) {
    case "una":
      return { tipo: "una", destino: decodificarDestino(b.una) };
    case "columna":
      return { tipo: "columna", columna: b.columna, porValor: Object.fromEntries(Object.entries(b.porValor).map(([k, v]) => [k, decodificarDestino(v)])), resto: decodificarDestino(b.resto) };
    case "rangos":
      return { tipo: "rangos", rangos: b.rangos.map((r) => ({ desde: Number(r.desde), hasta: Number(r.hasta), destino: decodificarDestino(r.destino) })), resto: decodificarDestino(b.resto) };
    case "equitativo":
      return { tipo: "equitativo", destinos: b.equitativo.map(decodificarDestino).filter((d): d is Destino => d !== null) };
  }
}
