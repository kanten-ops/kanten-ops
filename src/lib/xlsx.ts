// ÚNICO lector y escritor de hojas de cálculo .xlsx de Kanten Ops (inventario, nómina e informe de horas). Lector y escritor mínimo de hojas de cálculo .xlsx (Office Open XML) sin dependencias: un ZIP con partes
// XML. La lectura descomprime con DecompressionStream (navegador y Node 18 o posterior), de modo que el
// inventario se importa sin red y sin añadir una librería de cientos de kilobytes a la app. La escritura
// guarda las partes sin comprimir (método 0), que Excel, LibreOffice y Google Hojas abren sin problema.
// Alcance: celdas de texto, número y lógicas; cadenas compartidas, en línea y de fórmula (valor guardado).
// No se interpretan estilos ni fórmulas.

export type Celda = string | number | boolean | null;
export interface HojaXlsx { nombre: string; filas: Celda[][] }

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
  if (fin < 0) throw new Error("El archivo no es un .xlsx válido (sin directorio central).");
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

function leerHoja(xml: string, compartidas: string[]): Celda[][] {
  const filas: Celda[][] = [];
  for (const fm of xml.matchAll(/<row\b[^>]*?(?:\sr="(\d+)")?[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const idx = fm[1] ? parseInt(fm[1], 10) - 1 : filas.length;
    const fila: Celda[] = [];
    for (const cm of (fm[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1] ?? "";
      const ref = /\br="([A-Z]+)[0-9]+"/.exec(attrs)?.[1];
      const tipo = /\bt="([a-zA-Z]+)"/.exec(attrs)?.[1] ?? "n";
      const cuerpo = cm[2] ?? "";
      const col = ref ? columnaANumero(ref) : fila.length;
      const v = /<v>([\s\S]*?)<\/v>/.exec(cuerpo)?.[1];
      let valor: Celda = null;
      if (tipo === "s" && v !== undefined) valor = compartidas[parseInt(v, 10)] ?? null;
      else if (tipo === "inlineStr") valor = textosDe(cuerpo);
      else if (tipo === "str" && v !== undefined) valor = desescapar(v);
      else if (tipo === "b" && v !== undefined) valor = v === "1";
      else if (tipo === "e") valor = null;
      else if (v !== undefined && v !== "") { const num = Number(v); valor = Number.isFinite(num) ? num : desescapar(v); }
      while (fila.length < col) fila.push(null);
      fila[col] = valor;
    }
    while (filas.length < idx) filas.push([]);
    filas[idx] = fila;
  }
  return filas;
}

/** Lee todas las hojas de un .xlsx. */
export async function leerXlsx(bytes: Uint8Array): Promise<HojaXlsx[]> {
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
  const hojas: HojaXlsx[] = [];
  for (const m of libro.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const a = m[1] ?? "";
    const nombre = desescapar(/\bname="([^"]*)"/.exec(a)?.[1] ?? "");
    const rid = /\br:id="([^"]+)"/.exec(a)?.[1] ?? /\bid="([^"]+)"/.exec(a)?.[1];
    const ruta = rid ? destinos.get(rid) : undefined;
    const xml = ruta ? await texto(ruta) : null;
    if (xml) hojas.push({ nombre, filas: leerHoja(xml, compartidas) });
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
