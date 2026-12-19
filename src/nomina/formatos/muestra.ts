// Lectura de un archivo de ejemplo que entrega la gestoría (el que exporta o descarga de su propio programa de nómina). Es el camino
// honesto para los programas que no publican el diseño de su importación: en lugar de inventar un formato, OpskrOn lee el de la
// gestoría, deduce separador, decimal, fechas y codificación, propone qué columna es cada variable y la persona lo confirma.
import { leerXlsx } from "../../lib/xlsx.ts";
import type { ColumnaPlantilla, FormatoCantidad, FormatoFechaPerfil, PerfilExport } from "../tipos.ts";
import { decodificarTexto, type Codificacion } from "./codificacion.ts";
import { leerCsv } from "./csv-lector.ts";
import { detectarFormatoFecha } from "./fechas.ts";

export type Separador = "," | ";" | "\t" | "|";
const SEPARADORES: Separador[] = [";", ",", "\t", "|"];

export interface AnalisisMuestra {
  origen: "csv" | "xlsx";
  codificacion: Codificacion;
  separador: Separador | null;
  fin_linea: "crlf" | "lf";
  decimal: "," | "." | null;
  formato_fecha: FormatoFechaPerfil | null;
  con_cabecera: boolean;
  cabecera: string[];
  ejemplo: string[][];
  n_columnas: number;
  avisos: string[];
}

function cuentaFuera(linea: string, s: string): number {
  let n = 0;
  let entre = false;
  for (const c of linea) { if (c === '"') entre = !entre; else if (!entre && c === s) n++; }
  return n;
}

/** Separador con más apariciones y las mismas en todas las líneas leídas; null si ninguno es consistente. */
export function detectarSeparador(texto: string): Separador | null {
  const lineas = texto.split(/\r\n|\n|\r/).filter((l) => l.length > 0).slice(0, 20);
  if (lineas.length === 0) return null;
  let mejor: { s: Separador; n: number } | null = null;
  for (const s of SEPARADORES) {
    const cuentas = lineas.map((l) => cuentaFuera(l, s));
    const n = cuentas[0]!;
    if (n === 0 || cuentas.some((x) => x !== n)) continue;
    if (!mejor || n > mejor.n) mejor = { s, n };
  }
  return mejor?.s ?? null;
}

function esNumero(t: string): boolean { return /^-?\d+([.,]\d+)?$/.test(t.trim()); }

export function analizarMuestra(bytes: Uint8Array): AnalisisMuestra {
  const { texto, codificacion } = decodificarTexto(bytes);
  const avisos: string[] = [];
  if (texto.trim() === "") throw new Error("El archivo de ejemplo está vacío");
  const fin_linea = texto.includes("\r\n") ? "crlf" : "lf";
  const separador = detectarSeparador(texto);
  if (!separador) avisos.push("No se pudo deducir el separador: ninguna de las opciones aparece el mismo número de veces en todas las líneas.");
  let filas: string[][] = [];
  try { filas = leerCsv(texto, separador ?? ";"); } catch (e) { avisos.push(`El archivo no es un CSV bien formado: ${(e as Error).message}.`); }
  return resumir("csv", filas, { codificacion, separador, fin_linea, avisos });
}

export async function analizarMuestraXlsx(bytes: Uint8Array): Promise<AnalisisMuestra> {
  const hojas = await leerXlsx(bytes);
  const h = hojas[0];
  if (!h) throw new Error("El libro de ejemplo no tiene hojas");
  const filas = h.filas.map((f) => f.map((c) => (c === null || c === undefined ? "" : String(c))));
  return resumir("xlsx", filas, { codificacion: "utf-8", separador: null, fin_linea: "crlf", avisos: [] });
}

function resumir(origen: "csv" | "xlsx", filas: string[][], base: Pick<AnalisisMuestra, "codificacion" | "separador" | "fin_linea" | "avisos">): AnalisisMuestra {
  const avisos = [...base.avisos];
  const n = Math.max(0, ...filas.map((f) => f.length));
  if (filas.some((f) => f.length !== n)) avisos.push("Las filas no tienen todas el mismo número de columnas.");
  // Hay cabecera si la primera fila tiene texto y ninguna celda es un número ni una fecha.
  const primera = filas[0] ?? [];
  const con_cabecera = primera.some((c) => c.trim() !== "") && primera.every((c) => !esNumero(c) && detectarFormatoFecha(c) === null);
  const datos = con_cabecera ? filas.slice(1) : filas;
  let comas = 0;
  let puntos = 0;
  let formato_fecha: FormatoFechaPerfil | null = null;
  for (const f of datos.slice(0, 50)) {
    for (const c of f) {
      if (/^-?\d+,\d+$/.test(c.trim())) comas++;
      else if (/^-?\d+\.\d+$/.test(c.trim())) puntos++;
      formato_fecha = formato_fecha ?? detectarFormatoFecha(c);
    }
  }
  const decimal = comas > puntos ? "," : puntos > comas ? "." : null;
  if (decimal === null && datos.length > 0) avisos.push("No hay números con decimales en el ejemplo: no se pudo deducir el separador decimal.");
  return {
    origen, codificacion: base.codificacion, separador: base.separador, fin_linea: base.fin_linea, decimal, formato_fecha, con_cabecera,
    cabecera: con_cabecera ? primera : primera.map((_, i) => `Columna ${i + 1}`), ejemplo: datos.slice(0, 5), n_columnas: n, avisos,
  };
}

// ---------------------------------------------------------------------------------------------
// Qué es cada columna: sugerencia a partir del título, siempre revisable por la persona
// ---------------------------------------------------------------------------------------------

export function normalizar(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9:]+/g, " ").trim();
}

export interface SugerenciaColumna {
  indice: number;
  titulo: string;
  tipo: "fija" | "concepto" | null;
  campo: string | null;
  formato: FormatoCantidad | null;
  confianza: "alta" | "media" | "ninguna";
}

const REGLAS: { re: RegExp; tipo: "fija" | "concepto"; campo: string; confianza: "alta" | "media" }[] = [
  { re: /\b(centro de coste|centro coste|cc)\b/, tipo: "fija", campo: "centro_coste", confianza: "alta" },
  { re: /\b(cod(igo)?|n(um(ero)?)?|id)\b.*\b(empleado|trabajador|operario|persona|personal)\b|^(empleado|trabajador|operario)$|^cod(igo)?$/, tipo: "fija", campo: "codigo_empleado", confianza: "alta" },
  { re: /\b(nombre|apellidos)\b/, tipo: "fija", campo: "nombre", confianza: "alta" },
  { re: /^(sede|centro|centro de trabajo|lugar de trabajo)$/, tipo: "fija", campo: "sede", confianza: "media" },
  { re: /\b(fecha )?(desde|inicio)\b/, tipo: "fija", campo: "periodo_desde", confianza: "media" },
  { re: /\b(fecha )?(hasta|fin)\b/, tipo: "fija", campo: "periodo_hasta", confianza: "media" },
  { re: /^(ano|ejercicio)$/, tipo: "fija", campo: "periodo_anio", confianza: "alta" },
  { re: /^mes$/, tipo: "fija", campo: "periodo_mes", confianza: "alta" },
  { re: /^periodo$/, tipo: "fija", campo: "periodo", confianza: "alta" },
  { re: /\bextras?\b.*\b(pagar|abon)/, tipo: "concepto", campo: "extra_pagar", confianza: "alta" },
  { re: /\bextras?\b.*\b(recuper|compens)/, tipo: "concepto", campo: "extra_recuperar", confianza: "alta" },
  { re: /\b(extras?|complementarias)\b/, tipo: "concepto", campo: "extra", confianza: "alta" },
  { re: /\bnocturn/, tipo: "concepto", campo: "nocturnas", confianza: "alta" },
  { re: /\bfestiv/, tipo: "concepto", campo: "festivas", confianza: "alta" },
  { re: /\bordinari/, tipo: "concepto", campo: "ordinarias", confianza: "alta" },
  { re: /\bdias? (trabajad|efectiv)/, tipo: "concepto", campo: "dias_trabajados", confianza: "alta" },
  { re: /\b(retraso|tardanza)s?\b/, tipo: "concepto", campo: "retraso_min", confianza: "alta" },
  { re: /\bvacacion/, tipo: "concepto", campo: "ausencia:vacaciones", confianza: "alta" },
  { re: /\basuntos propios\b/, tipo: "concepto", campo: "ausencia:asuntos_propios", confianza: "alta" },
  { re: /\bpermiso/, tipo: "concepto", campo: "ausencia:permiso_retribuido", confianza: "media" },
  { re: /\b(baja|incapacidad)\b/, tipo: "concepto", campo: "ausencia:baja", confianza: "media" },
  { re: /\bausencia/, tipo: "concepto", campo: "ausencia:ausencia_justificada", confianza: "media" },
  { re: /\bhoras?\b.*\b(trabajad|total|normales|reales)|\b(total|horas) horas?\b|^horas$/, tipo: "concepto", campo: "trabajadas", confianza: "alta" },
];

function formatoSugerido(titulo: string, campo: string): FormatoCantidad {
  const t = normalizar(titulo);
  if (campo === "dias_trabajados" || campo.startsWith("ausencia:") || campo.startsWith("plus:")) return "numero";
  if (/\bmin(utos?)?\b/.test(t) || campo.endsWith("_min")) return "minutos";
  if (/\b(hh ?mm|h mm)\b/.test(t)) return "horas_hhmm";
  return "horas_decimal";
}

export function sugerirColumnas(cabecera: string[]): SugerenciaColumna[] {
  const usados = new Set<string>();
  return cabecera.map((titulo, indice) => {
    const t = normalizar(titulo);
    const r = REGLAS.find((x) => x.re.test(t) && !usados.has(x.campo));
    if (!r) return { indice, titulo, tipo: null, campo: null, formato: null, confianza: "ninguna" as const };
    usados.add(r.campo);
    return { indice, titulo, tipo: r.tipo, campo: r.campo, formato: r.tipo === "concepto" ? formatoSugerido(titulo, r.campo) : null, confianza: r.confianza };
  });
}

/** Plantilla de columnas a partir de lo que la persona confirmó. Las columnas sin asignar quedan como texto vacío fijo, para respetar el orden. */
export function plantillaDesdeSugerencias(cab: string[], sug: SugerenciaColumna[], constantes: Record<number, string> = {}): ColumnaPlantilla[] {
  return cab.map((titulo, i): ColumnaPlantilla => {
    const s = sug[i];
    if (constantes[i] !== undefined) return { tipo: "const", valor: constantes[i]!, titulo };
    if (s?.tipo === "fija" && s.campo) return { tipo: "fija", campo: s.campo, titulo };
    if (s?.tipo === "concepto" && s.campo) return { tipo: "concepto", campo: s.campo, titulo, formato: s.formato ?? "horas_decimal" };
    return { tipo: "const", valor: "", titulo };
  });
}

/** Perfil completo a partir del análisis del ejemplo y de la plantilla confirmada. Sale sin verificar hasta que la gestoría lo dé por bueno. */
export function perfilDesdeMuestra(a: AnalisisMuestra, columnas: ColumnaPlantilla[], nombre: string): Omit<PerfilExport, "id"> {
  const conceptos = columnas.flatMap((c) => (c.tipo === "concepto" ? [{ campo: c.campo, titulo: c.titulo, codigo: "", formato: c.formato ?? "horas_decimal" }] : []));
  return {
    nombre, plantilla_origen: "plantilla_gestoria", formato: a.origen === "xlsx" ? "xlsx" : "csv", separador: a.separador ?? ";", decimal_sep: a.decimal ?? ",",
    codificacion: a.codificacion, con_cabecera: a.con_cabecera, filas: "por_empleado", columnas_fijas: [], conceptos,
    titulos_largo: { concepto: "Código concepto", descripcion: "Concepto", cantidad: "Cantidad" }, verificado: false, activo: true,
    notas: `Copiado de un archivo de ejemplo de la gestoría. Sin verificar hasta que la gestoría confirme que su programa acepta el archivo generado.`,
    columnas, fecha_formato: a.formato_fecha ?? "iso", fin_linea: a.fin_linea, comillas: "cuando_necesario",
  };
}
