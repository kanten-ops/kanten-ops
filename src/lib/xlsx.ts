// ÚNICO lector y escritor de hojas de cálculo .xlsx de Kanten Ops (inventario, nómina e informe de horas). Lector y escritor mínimo de hojas de cálculo .xlsx (Office Open XML) sin dependencias: un ZIP con partes
// XML. La lectura descomprime con DecompressionStream (navegador y Node 18 o posterior), de modo que el
// inventario se importa sin red y sin añadir una librería de cientos de kilobytes a la app. La escritura
// guarda las partes sin comprimir (método 0), que Excel, LibreOffice y Google Hojas abren sin problema.
// Alcance: celdas de texto, número y lógicas; cadenas compartidas, en línea y de fórmula (valor guardado).
// No se interpretan estilos ni fórmulas.

export type Celda = string | number | boolean | null;
export interface HojaXlsx { nombre: string; filas: Celda[][]; /** Solo al leer: la hoja está oculta en el libro. */ oculta?: boolean }

/** Opciones de lectura. Con las de origen (todas apagadas) la lectura es la de siempre. */
export interface OpcionesLectura {
  /** Las celdas con formato de fecha u hora salen como texto ISO («2026-12-31», «2026-12-31T08:30») y no como número de serie. */
  fechas?: boolean;
  /** Una celda combinada deja su valor en todas las celdas del rango (lo normal al leer tablas); si no, solo en la primera. */
  rellenarCombinadas?: boolean;
}

const dec = new TextDecoder();
const enc = new TextEncoder();

// ---- ZIP (lectura) ------------------------------------------------------------------------------

interface EntradaZip { nombre: string; metodo: number; tamComprimido: number; tamReal: number; offset: number }

function leerEntradas(b: Uint8Array): EntradaZip[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let fin = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  }
  if (fin < 0) {
    if (b.length > 8 && b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0) throw new Error("El archivo está protegido con contraseña o es un Excel antiguo (.xls), no un .xlsx.");
    throw new Error("El archivo no es un .xlsx válido (sin directorio central).");
  }
  const n = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  const salida: EntradaZip[] = [];
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("El archivo .xlsx está dañado.");
    const metodo = v.getUint16(p + 10, true);
    const tamComprimido = v.getUint32(p + 20, true);
    const tamReal = v.getUint32(p + 24, true);
    const lNombre = v.getUint16(p + 28, true);
    const lExtra = v.getUint16(p + 30, true);
    const lCom = v.getUint16(p + 32, true);
    const offset = v.getUint32(p + 42, true);
    salida.push({ nombre: dec.decode(b.subarray(p + 46, p + 46 + lNombre)), metodo, tamComprimido, tamReal, offset });
    p += 46 + lNombre + lExtra + lCom;
  }
  return salida;
}

async function inflar(datos: Uint8Array): Promise<Uint8Array> {
  const flujo = new Blob([datos as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

async function leerParte(b: Uint8Array, e: EntradaZip): Promise<Uint8Array> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const inicio = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
  const crudo = b.subarray(inicio, inicio + e.tamComprimido);
  if (e.metodo === 0) return crudo;
  if (e.metodo === 8) return inflar(crudo);
  throw new Error(`Método de compresión no admitido (${e.metodo}).`);
}

// ---- XML ----------------------------------------------------------------------------------------

function desescapar(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as Record<string, string>)[e] ?? "";
  });
}
const escapar = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

function textosDe(xml: string): string {
  let t = "";
  for (const m of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t\s*\/>/g)) t += desescapar(m[1] ?? "");
  return t;
}

/** Referencia de columna A, B, ..., AA a número (A = 0). */
export function columnaANumero(ref: string): number {
  let n = 0;
  for (const c of ref.replace(/[0-9]/g, "")) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

// ---- Fechas y estilos ----------------------------------------------------------------------------

/** Formatos de fecha u hora incorporados en Excel (el resto de los números de formato son numéricos o de texto). */
const FORMATOS_FECHA_INCORPORADOS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

function esFormatoFecha(codigo: string): boolean {
  // Se quitan los textos entre comillas, los colores/condiciones entre corchetes (salvo [h], [m], [s]) y los escapes.
  const limpio = codigo.replace(/"[^"]*"/g, "").replace(/\\./g, "").replace(/\[(?![hms]\])[^\]]*\]/gi, "").replace(/_./g, "");
  return /[dmyhs]/i.test(limpio.replace(/General/gi, "")) && !/^[#0?.,%\s$€E+-]*$/.test(limpio);
}

/** Para cada formato de celda (atributo s), si es de fecha. */
function estilosDeFecha(xml: string | null): boolean[] {
  if (!xml) return [];
  const personalizados = new Map<number, string>();
  for (const m of xml.matchAll(/<numFmt\b([^>]*)\/?>/g)) {
    const id = /\bnumFmtId="(\d+)"/.exec(m[1] ?? "")?.[1];
    const cod = /\bformatCode="([^"]*)"/.exec(m[1] ?? "")?.[1];
    if (id && cod !== undefined) personalizados.set(parseInt(id, 10), desescapar(cod));
  }
  const bloque = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml)?.[1] ?? "";
  return [...bloque.matchAll(/<xf\b([^>]*)\/?>/g)].map((m) => {
    const id = parseInt(/\bnumFmtId="(\d+)"/.exec(m[1] ?? "")?.[1] ?? "0", 10);
    const cod = personalizados.get(id);
    return cod !== undefined ? esFormatoFecha(cod) : FORMATOS_FECHA_INCORPORADOS.has(id);
  });
}

/** Número de serie de Excel a texto ISO. Base 1900 (con el error histórico del 29/02/1900) o 1904. */
export function serieAFecha(serie: number, base1904 = false): string {
  const dias = Math.floor(serie);
  // Excel cuenta un 29/02/1900 que no existió: antes del 1/3/1900 la serie 1 es el 1/1/1900.
  const ms = base1904 ? Date.UTC(1904, 0, 1) + dias * 86_400_000 : Date.UTC(1899, 11, 30) + (dias < 60 ? dias + 1 : dias) * 86_400_000;
  const fraccion = Math.round((serie - dias) * 86_400);
  const d = new Date(ms + fraccion * 1000);
  const f = d.toISOString();
  return dias === 0 && !base1904 ? f.slice(11, 16) : fraccion === 0 ? f.slice(0, 10) : f.slice(0, 16);
}

function leerHoja(xml: string, compartidas: string[], op: OpcionesLectura = {}, fechas: boolean[] = [], base1904 = false): Celda[][] {
  const filas: Celda[][] = [];
  for (const fm of xml.matchAll(/<row\b[^>]*?(?:\sr="(\d+)")?[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const idx = fm[1] ? parseInt(fm[1], 10) - 1 : filas.length;
    const fila: Celda[] = [];
    for (const cm of (fm[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1] ?? "";
      const ref = /\br="([A-Z]+)[0-9]+"/.exec(attrs)?.[1];
      const tipo = /\bt="([a-zA-Z]+)"/.exec(attrs)?.[1] ?? "n";
      const estilo = parseInt(/\bs="(\d+)"/.exec(attrs)?.[1] ?? "0", 10);
      const cuerpo = cm[2] ?? "";
      const col = ref ? columnaANumero(ref) : fila.length;
      const v = /<v>([\s\S]*?)<\/v>/.exec(cuerpo)?.[1];
      let valor: Celda = null;
      if (tipo === "s" && v !== undefined) valor = compartidas[parseInt(v, 10)] ?? null;
      else if (tipo === "inlineStr") valor = textosDe(cuerpo);
      else if (tipo === "str" && v !== undefined) valor = desescapar(v);
      else if (tipo === "b" && v !== undefined) valor = v === "1";
      else if (tipo === "e") valor = null;
      else if (tipo === "d" && v !== undefined) valor = desescapar(v).slice(0, 16).replace(/T00:00$/, "");
      else if (v !== undefined && v !== "") {
        const num = Number(v);
        valor = !Number.isFinite(num) ? desescapar(v) : op.fechas && fechas[estilo] ? serieAFecha(num, base1904) : num;
      }
      while (fila.length < col) fila.push(null);
      fila[col] = valor;
    }
    while (filas.length < idx) filas.push([]);
    filas[idx] = fila;
  }
  return filas;
}

/** Deja el valor de cada celda combinada en todo su rango (los rangos vienen como «A1:C2»). */
function rellenarCombinadas(filas: Celda[][], xml: string): void {
  for (const m of xml.matchAll(/<mergeCell\b[^>]*\bref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)) {
    const c1 = columnaANumero(m[1]!), c2 = columnaANumero(m[3]!), r1 = parseInt(m[2]!, 10) - 1, r2 = parseInt(m[4]!, 10) - 1;
    const valor = filas[r1]?.[c1] ?? null;
    if (valor === null || r2 - r1 > 5000 || c2 - c1 > 200) continue;
    for (let r = r1; r <= r2; r++) {
      while (filas.length <= r) filas.push([]);
      const fila = filas[r]!;
      for (let c = c1; c <= c2; c++) { while (fila.length < c) fila.push(null); if (fila[c] === undefined || fila[c] === null) fila[c] = valor; }
    }
  }
}

/** Lee todas las hojas de un .xlsx. Un archivo dañado lanza un error claro en castellano. */
export async function leerXlsx(bytes: Uint8Array, opciones: OpcionesLectura = {}): Promise<HojaXlsx[]> {
  try {
    return await leerXlsxInterno(bytes, opciones);
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (/protegido|válido|dañado|no parece|compresión/.test(m)) throw e;
    throw new Error("El archivo .xlsx está dañado o incompleto y no se pudo leer.");
  }
}

async function leerXlsxInterno(bytes: Uint8Array, opciones: OpcionesLectura): Promise<HojaXlsx[]> {
  const entradas = leerEntradas(bytes);
  const texto = async (nombre: string) => {
    const e = entradas.find((x) => x.nombre === nombre);
    return e ? dec.decode(await leerParte(bytes, e)) : null;
  };
  const libro = await texto("xl/workbook.xml");
  if (!libro) throw new Error("El archivo no parece un libro de Excel (.xlsx).");
  const rels = (await texto("xl/_rels/workbook.xml.rels")) ?? "";
  const destinos = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = /\bId="([^"]+)"/.exec(m[1] ?? "")?.[1];
    const dest = /\bTarget="([^"]+)"/.exec(m[1] ?? "")?.[1];
    if (id && dest) destinos.set(id, dest.startsWith("/") ? dest.slice(1) : `xl/${dest}`);
  }
  const comp = await texto("xl/sharedStrings.xml");
  const compartidas = comp ? [...comp.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>|<si\s*\/>/g)].map((m) => textosDe(m[1] ?? "")) : [];
  const fechas = opciones.fechas ? estilosDeFecha(await texto("xl/styles.xml")) : [];
  const base1904 = /<workbookPr\b[^>]*\bdate1904="(1|true)"/.test(libro);
  const hojas: HojaXlsx[] = [];
  for (const m of libro.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const a = m[1] ?? "";
    const nombre = desescapar(/\bname="([^"]*)"/.exec(a)?.[1] ?? "");
    const rid = /\br:id="([^"]+)"/.exec(a)?.[1] ?? /\bid="([^"]+)"/.exec(a)?.[1];
    const ruta = rid ? destinos.get(rid) : undefined;
    const xml = ruta ? await texto(ruta) : null;
    if (xml) {
      const filas = leerHoja(xml, compartidas, opciones, fechas, base1904);
      if (opciones.rellenarCombinadas) rellenarCombinadas(filas, xml);
      hojas.push({ nombre, filas, ...(/\bstate="(hidden|veryHidden)"/.test(a) ? { oculta: true } : {}) });
    }
  }
  return hojas;
}

// ---- ZIP (escritura) ----------------------------------------------------------------------------

let tablaCrc: Uint32Array | null = null;
export function crc32(d: Uint8Array): number {
  if (!tablaCrc) {
    tablaCrc = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; tablaCrc[n] = c >>> 0; }
  }
  let c = 0xffffffff;
  for (const x of d) c = (tablaCrc[(c ^ x) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(partes: { nombre: string; datos: Uint8Array }[]): Uint8Array {
  const trozos: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const p of partes) {
    const nombre = enc.encode(p.nombre);
    const crc = crc32(p.datos);
    const loc = new Uint8Array(30 + nombre.length);
    const v = new DataView(loc.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
    v.setUint16(10, 0, true); v.setUint16(12, 0x21, true);
    v.setUint32(14, crc, true); v.setUint32(18, p.datos.length, true); v.setUint32(22, p.datos.length, true); v.setUint16(26, nombre.length, true);
    loc.set(nombre, 30);
    const cen = new Uint8Array(46 + nombre.length);
    const c = new DataView(cen.buffer);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, p.datos.length, true); c.setUint32(24, p.datos.length, true);
    c.setUint16(28, nombre.length, true); c.setUint32(42, offset, true);
    cen.set(nombre, 46);
    trozos.push(loc, p.datos);
    central.push(cen);
    offset += loc.length + p.datos.length;
  }
  const tamCentral = central.reduce((s, x) => s + x.length, 0);
  const fin = new Uint8Array(22);
  const f = new DataView(fin.buffer);
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, partes.length, true); f.setUint16(10, partes.length, true);
  f.setUint32(12, tamCentral, true); f.setUint32(16, offset, true);
  const total = new Uint8Array(offset + tamCentral + 22);
  let p = 0;
  for (const x of [...trozos, ...central, fin]) { total.set(x, p); p += x.length; }
  return total;
}

function refCol(n: number): string {
  let s = "";
  for (let k = n + 1; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + ((k - 1) % 26)) + s;
  return s;
}

export type FormatoColumna = "general" | "entero" | "decimal2";
export interface OpcionesHoja {
  anchos?: number[];
  /** Filas (desde 1) que se pintan como cabecera en negrita. */
  cabeceras?: number[];
  /** Número de filas que se inmovilizan arriba (1 deja fija la cabecera). */
  congelar?: number;
  /** Formato numérico por columna: «entero» (0) y «decimal2» (0.00). */
  formatos?: FormatoColumna[];
}

/** Escribe un libro con las hojas dadas. */
export function escribirXlsx(hojas: (HojaXlsx & OpcionesHoja)[]): Uint8Array {
  const partes: { nombre: string; datos: Uint8Array }[] = [];
  const xml = (s: string) => enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${s}`);
  partes.push({ nombre: "[Content_Types].xml", datos: xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`) });
  partes.push({ nombre: "_rels/.rels", datos: xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`) });
  partes.push({ nombre: "xl/workbook.xml", datos: xml(`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${escapar(h.nombre.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`) });
  partes.push({ nombre: "xl/_rels/workbook.xml.rels", datos: xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`) });
  partes.push({ nombre: "xl/styles.xml", datos: xml(`<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCEFEC"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`) });
  hojas.forEach((h, i) => {
    const cab = new Set(h.cabeceras ?? []);
    const cols = h.anchos ? `<cols>${h.anchos.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : "";
    const filas = h.filas.map((fila, r) => {
      const celdas = fila.map((c, k) => {
        if (c === null || c === undefined || c === "") return "";
        const ref = `${refCol(k)}${r + 1}`;
        const f = h.formatos?.[k];
        const s = cab.has(r + 1) ? ' s="1"' : typeof c === "number" && f === "entero" ? ' s="2"' : typeof c === "number" && f === "decimal2" ? ' s="3"' : "";
        if (typeof c === "number") return `<c r="${ref}"${s}><v>${c}</v></c>`;
        if (typeof c === "boolean") return `<c r="${ref}" t="b"${s}><v>${c ? 1 : 0}</v></c>`;
        return `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${escapar(c)}</t></is></c>`;
      }).join("");
      return `<row r="${r + 1}">${celdas}</row>`;
    }).join("");
    const vista = h.congelar ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${h.congelar}" topLeftCell="A${h.congelar + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : "";
    partes.push({ nombre: `xl/worksheets/sheet${i + 1}.xml`, datos: xml(`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${vista}${cols}<sheetData>${filas}</sheetData></worksheet>`) });
  });
  return zip(partes);
}
