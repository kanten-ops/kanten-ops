// Lectura de archivos de altas: CSV (PapaParse, MIT) y Excel .xlsx (lector propio de src/lib/xlsx.ts, el único motor de Excel de la app). Los dos devuelven
// la misma tabla de texto: una fila de cabeceras y las filas de datos. Nada se sube a ningún sitio:
// el archivo se lee en el navegador de quien administra.
//
// Casos que cubre, sacados de un exportador de contactos real: BOM de UTF-8, delimitador por coma,
// punto y coma o tabulador, comillas con saltos de línea dentro, filas más cortas o más largas que la
// cabecera, codificación Windows-1252 de Excel en español y celdas de Excel con fechas, fórmulas,
// hipervínculos o texto con formato.
import Papa from "papaparse";
import { leerXlsx as leerLibroXlsx, type Celda } from "../lib/xlsx.ts";
import { limpiar } from "./normalizar.ts";

export const MAX_FILAS = 5000;
export const MAX_BYTES = 15 * 1024 * 1024;

export class ErrorLectura extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorLectura";
  }
}

export interface TablaLeida {
  formato: "csv" | "xlsx";
  cabeceras: string[];
  filas: string[][];
  /** Hojas del libro de Excel (vacío en CSV) y la que se leyó. */
  hojas: string[];
  hoja: string | null;
  /** Avisos de lectura, en castellano. */
  avisos: string[];
}

function esZip(b: Uint8Array): boolean {
  return b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05) && (b[3] === 0x04 || b[3] === 0x06);
}
function esXlsAntiguo(b: Uint8Array): boolean {
  return b.length > 8 && b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;
}

function decodificar(b: Uint8Array): { texto: string; avisos: string[] } {
  const avisos: string[] = [];
  const conBom = b.length >= 3 && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf;
  const util = conBom ? b.subarray(3) : b;
  if (util.length >= 2 && ((util[0] === 0xff && util[1] === 0xfe) || (util[0] === 0xfe && util[1] === 0xff))) {
    return { texto: new TextDecoder(util[0] === 0xff ? "utf-16le" : "utf-16be").decode(util.subarray(2)), avisos };
  }
  try {
    return { texto: new TextDecoder("utf-8", { fatal: true }).decode(util), avisos };
  } catch {
    avisos.push("El archivo no está en UTF-8; se leyó como Windows-1252 (el formato de Excel en español).");
    return { texto: new TextDecoder("windows-1252").decode(util), avisos };
  }
}

function igualarAncho(cabeceras: string[], filas: string[][], avisos: string[]): void {
  const ancho = Math.max(cabeceras.length, ...filas.map((f) => f.length));
  if (filas.some((f) => f.length > cabeceras.length)) avisos.push("Alguna fila tiene más columnas que la cabecera; las sobrantes se ignoran salvo que les pongas nombre.");
  while (cabeceras.length < ancho) cabeceras.push(`Columna ${cabeceras.length + 1}`);
  for (const f of filas) while (f.length < ancho) f.push("");
}

function sinFilasVacias(matriz: string[][]): string[][] {
  return matriz.filter((f) => f.some((c) => limpiar(c) !== ""));
}

export function leerCsv(bytes: Uint8Array): TablaLeida {
  const { texto, avisos } = decodificar(bytes);
  const r = Papa.parse<string[]>(texto, { skipEmptyLines: "greedy", delimitersToGuess: [",", ";", "\t", "|"] });
  const graves = r.errors.filter((e) => e.type === "Quotes");
  if (graves.length > 0) avisos.push(`Hay comillas mal cerradas cerca de la fila ${(graves[0]?.row ?? 0) + 1}: revisa que esa fila se leyó bien.`);
  const matriz = sinFilasVacias(r.data.map((f) => f.map((c) => String(c ?? ""))));
  if (matriz.length === 0) throw new ErrorLectura("El archivo está vacío.");
  const cabeceras = matriz[0]!.map((c) => limpiar(c));
  const filas = matriz.slice(1);
  igualarAncho(cabeceras, filas, avisos);
  if (filas.length === 0) throw new ErrorLectura("El archivo solo tiene la cabecera, sin filas de datos.");
  if (filas.length > MAX_FILAS) throw new ErrorLectura(`El archivo tiene ${filas.length} filas y el máximo por importación es ${MAX_FILAS}. Divídelo en partes.`);
  return { formato: "csv", cabeceras, filas, hojas: [], hoja: null, avisos };
}

/** Texto de una celda de Excel, tal como la vería la persona (las fechas ya llegan como texto ISO). */
export function celdaATexto(v: Celda | undefined): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return Number.isInteger(v) ? v.toFixed(0) : String(v);
  return v ? "Sí" : "No";
}

export async function leerXlsx(bytes: Uint8Array, hojaPedida?: string): Promise<TablaLeida> {
  let libro;
  try {
    libro = await leerLibroXlsx(bytes, { fechas: true, rellenarCombinadas: true });
  } catch (e) {
    throw new ErrorLectura(`${(e as Error).message} Comprueba que no esté protegido con contraseña ni dañado, o guárdalo de nuevo como .xlsx o CSV.`);
  }
  const hojas = libro.filter((h) => !h.oculta).map((h) => h.nombre);
  const tieneDatos = (h: { filas: Celda[][] }) => h.filas.some((f) => f.some((c) => celdaATexto(c).trim() !== ""));
  const hoja = (hojaPedida ? libro.find((h) => h.nombre === hojaPedida) : undefined) ?? libro.find((h) => !h.oculta && tieneDatos(h));
  if (!hoja) throw new ErrorLectura("El libro de Excel no tiene ninguna hoja con datos.");
  const ancho = Math.max(0, ...hoja.filas.map((f) => f.length));
  const matriz = hoja.filas.map((f) => Array.from({ length: ancho }, (_, c) => celdaATexto(f[c])));
  const limpia = sinFilasVacias(matriz);
  if (limpia.length === 0) throw new ErrorLectura("La hoja está vacía.");
  const avisos: string[] = [];
  if (hojas.length > 1) avisos.push(`El libro tiene ${hojas.length} hojas; se leyó «${hoja.nombre}».`);
  const cabeceras = limpia[0]!.map((c) => limpiar(c));
  const filas = limpia.slice(1);
  igualarAncho(cabeceras, filas, avisos);
  if (filas.length === 0) throw new ErrorLectura("La hoja solo tiene la cabecera, sin filas de datos.");
  if (filas.length > MAX_FILAS) throw new ErrorLectura(`La hoja tiene ${filas.length} filas y el máximo por importación es ${MAX_FILAS}. Divídela en partes.`);
  return { formato: "xlsx", cabeceras, filas, hojas, hoja: hoja.nombre, avisos };
}

/** Lee CSV o xlsx por su contenido (no por la extensión, que Excel y los exportadores falsean). */
export async function leerTabla(datos: ArrayBuffer | Uint8Array, nombre: string, hoja?: string): Promise<TablaLeida> {
  const bytes = datos instanceof Uint8Array ? datos : new Uint8Array(datos);
  if (bytes.length === 0) throw new ErrorLectura("El archivo está vacío.");
  if (bytes.length > MAX_BYTES) throw new ErrorLectura("El archivo pesa más de 15 MB.");
  if (esXlsAntiguo(bytes)) throw new ErrorLectura("Es un Excel antiguo (.xls). Ábrelo y guárdalo como .xlsx o como CSV.");
  if (esZip(bytes)) return leerXlsx(bytes, hoja);
  if (/\.(xlsx|xlsm)$/i.test(nombre)) throw new ErrorLectura("El archivo no es un Excel válido.");
  return leerCsv(bytes);
}
