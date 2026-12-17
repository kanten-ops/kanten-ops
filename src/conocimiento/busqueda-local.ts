// Búsqueda de texto en el dispositivo, sin red. Sirve a la biblioteca descargada y al contenido propio
// ya leído. Es una aproximación a la búsqueda de la base (que usa la configuración kb.es de PostgreSQL):
// ignora mayúsculas y acentos, recorta sufijos habituales del español y puntúa más el título que el
// resumen y más el resumen que los pasos. No pretende dar el mismo orden que el servidor.
import type { Procedimiento, Resultado } from "./tipos.ts";
import { aResultado } from "./tipos.ts";

export function normalizar(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const VACIAS = new Set(["a", "al", "con", "de", "del", "el", "en", "es", "la", "las", "lo", "los", "me", "mi", "para", "por", "que", "se", "su", "un", "una", "y", "o", "como", "cuando", "donde"]);

/** Raíz aproximada: quita plurales y terminaciones frecuentes para que «limpiar» encuentre «limpieza». */
export function raiz(palabra: string): string {
  let p = palabra;
  if (p.length > 4 && p.endsWith("es")) p = p.slice(0, -2);
  else if (p.length > 3 && p.endsWith("s")) p = p.slice(0, -1);
  for (const suf of ["amiento", "acion", "adora", "ador", "ando", "iendo", "ados", "adas", "ado", "ada", "eza", "ar", "er", "ir"]) {
    if (p.length - suf.length >= 4 && p.endsWith(suf)) { p = p.slice(0, -suf.length); break; }
  }
  if (p.length > 4 && /[aeiou]$/.test(p)) p = p.slice(0, -1);
  return p;
}

export function palabras(t: string): string[] {
  return normalizar(t).split(/[^a-z0-9ñ]+/).filter((x) => x.length > 1 && !VACIAS.has(x));
}

function conjuntoRaices(t: string): Set<string> {
  return new Set(palabras(t).map(raiz));
}

export interface OpcionesBusqueda {
  sector?: string | null;
  limite?: number;
}

export function buscarLocal(lista: readonly Procedimiento[], consulta: string, opciones: OpcionesBusqueda = {}): Resultado[] {
  const limite = Math.min(Math.max(opciones.limite ?? 20, 1), 100);
  const candidatos = opciones.sector ? lista.filter((p) => p.sectores.includes(opciones.sector as string)) : [...lista];
  const q = palabras(consulta).map(raiz);
  if (q.length === 0) {
    return candidatos.sort((a, b) => a.titulo.localeCompare(b.titulo, "es")).slice(0, limite).map(aResultado);
  }
  const puntuados: { p: Procedimiento; punto: number }[] = [];
  for (const p of candidatos) {
    const titulo = conjuntoRaices(p.titulo);
    const resumen = conjuntoRaices(p.resumen);
    const etiquetas = conjuntoRaices([...p.oficios, ...p.tareas, ...p.sectores].join(" "));
    const pasos = conjuntoRaices(p.pasos.join(" "));
    let punto = 0;
    let todas = true;
    for (const r of q) {
      const t = titulo.has(r) ? 8 : 0;
      const s = resumen.has(r) ? 4 : 0;
      const e = etiquetas.has(r) ? 3 : 0;
      const d = pasos.has(r) ? 1 : 0;
      const subcadena = !t && !s && !e && !d && normalizar(p.titulo).includes(r) ? 2 : 0;
      const suma = t + s + e + d + subcadena;
      if (suma === 0) todas = false;
      punto += suma;
    }
    // Como la búsqueda de la base, exige todas las palabras (la consulta es una conjunción).
    if (todas) puntuados.push({ p, punto: punto + (p.origen === "plataforma" ? 0 : 0.5) });
  }
  puntuados.sort((a, b) => b.punto - a.punto || a.p.titulo.localeCompare(b.p.titulo, "es"));
  return puntuados.slice(0, limite).map((x) => aResultado(x.p));
}
