// Rastro de navegación en memoria para el botón «Volver»: la página en la que estabas antes de esta.
// Vive solo mientras la pestaña no se recarga y no escribe nada en el navegador. Tras una recarga o
// una entrada directa no hay rastro y el botón no aparece.
export type Previa = { ruta: string; titulo: string };

let actual: Previa | null = null;
let previa: Previa | null = null;
const oyentes = new Set<() => void>();

export function registrarPagina(ruta: string, titulo: string): void {
  if (actual && actual.ruta !== ruta) previa = actual;
  actual = { ruta, titulo };
  oyentes.forEach((o) => o());
}

export function leerPrevia(ruta: string): Previa | null {
  return previa && previa.ruta !== ruta ? previa : null;
}

export function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}
