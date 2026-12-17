// Escritor mínimo de libros de Excel (.xlsx) sin dependencias. Un .xlsx es un zip de ficheros XML; aquí se escribe
// con entradas sin comprimir («stored»), que cualquier lector de Excel, LibreOffice u openpyxl abre sin problema.
// Se hizo propio (en vez de usar exceljs) porque una dependencia transitiva de exceljs (buffers) no declara licencia
// y el control de licencias del proyecto no admite paquetes sin licencia. Ver D-REJ-10. Puro: devuelve bytes.

export type CeldaX = string | number | boolean | null;
export interface HojaX { nombre: string; cabecera: string[]; filas: CeldaX[][]; anchos?: number[]; congelarCabecera?: boolean }

const TABLA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(datos: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of datos) c = TABLA_CRC[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const texto = (s: string) => new TextEncoder().encode(s);

/** Zip con entradas sin comprimir y nombres en UTF-8. */
export function zipSinComprimir(ficheros: { nombre: string; datos: Uint8Array }[]): Uint8Array {
  const FECHA = ((2026 - 1980) << 9) | (1 << 5) | 1; // 1-1-2026, hora 00:00: la fecha no aporta nada y así el resultado es reproducible
  const partes: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let pos = 0;
  const u16 = (v: number) => [v & 0xff, (v >>> 8) & 0xff];
  const u32 = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
  for (const f of ficheros) {
    const nombre = texto(f.nombre);
    const crc = crc32(f.datos);
    const cab = Uint8Array.from([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(FECHA), ...u32(crc), ...u32(f.datos.length), ...u32(f.datos.length), ...u16(nombre.length), ...u16(0)]);
    partes.push(cab, nombre, f.datos);
    central.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(FECHA), ...u32(crc), ...u32(f.datos.length), ...u32(f.datos.length), ...u16(nombre.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(pos)]), nombre);
    pos += cab.length + nombre.length + f.datos.length;
  }
  const tamCentral = central.reduce((n, p) => n + p.length, 0);
  const fin = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(ficheros.length), ...u16(ficheros.length), ...u32(tamCentral), ...u32(pos), ...u16(0)]);
  const todo = [...partes, ...central, fin];
  const salida = new Uint8Array(todo.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of todo) { salida.set(p, o); o += p.length; }
  return salida;
}

/** Lee las entradas de un zip sin comprimir (para las pruebas y para comprobar lo escrito). */
export function leerZipSinComprimir(bytes: Uint8Array): Map<string, Uint8Array> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const salida = new Map<string, Uint8Array>();
  let fin = bytes.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error("No es un zip");
  const n = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  for (let i = 0; i < n; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("Directorio central dañado");
    const crc = v.getUint32(p + 16, true), tam = v.getUint32(p + 24, true), ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
    const nombre = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + ln));
    const datos = bytes.subarray(local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true) + tam);
    if (crc32(datos) !== crc) throw new Error(`CRC incorrecto en ${nombre}`);
    salida.set(nombre, datos);
    p += 46 + ln + le + lc;
  }
  return salida;
}

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;
const esc = (s: string) => s.replace(CONTROL, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const col = (i: number) => { let s = ""; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

function celda(c: CeldaX, ref: string, estilo: number): string {
  const s = estilo ? ` s="${estilo}"` : "";
  if (c === null || c === undefined) return "";
  if (typeof c === "number") return Number.isFinite(c) ? `<c r="${ref}"${s}><v>${c}</v></c>` : "";
  if (typeof c === "boolean") return `<c r="${ref}"${s} t="b"><v>${c ? 1 : 0}</v></c>`;
  // Siempre como texto en línea: un texto que parece fórmula (=, +, -, @) no se evalúa.
  return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>`;
}

function xmlHoja(h: HojaX): string {
  const todas = [h.cabecera, ...h.filas];
  const filas = todas.map((f, r) => `<row r="${r + 1}">${f.map((c, i) => celda(c, `${col(i)}${r + 1}`, r === 0 ? 1 : 0)).join("")}</row>`).join("");
  const anchos = h.anchos ?? h.cabecera.map((t, i) => Math.min(48, Math.max(10, Math.max(t.length, ...h.filas.map((f) => String(f[i] ?? "").length)) + 2)));
  const cols = anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const vista = h.congelarCabecera === false ? `<sheetViews><sheetView workbookViewId="0"/></sheetViews>` : `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${vista}<cols>${cols}</cols><sheetData>${filas}</sheetData></worksheet>`;
}

/** Libro con una hoja por tabla. La primera fila de cada hoja va en negrita y fija. */
export function crearXlsx(hojas: HojaX[], autor = "Kanten Ops"): Uint8Array {
  const nombres = hojas.map((h) => h.nombre.replace(/[[\]:*?/\\]/g, " ").slice(0, 31));
  const f = (nombre: string, xml: string) => ({ nombre, datos: texto(xml) });
  const cab = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  return zipSinComprimir([
    f("[Content_Types].xml", `${cab}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`),
    f("_rels/.rels", `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`),
    f("docProps/core.xml", `${cab}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>${esc(autor)}</dc:creator></cp:coreProperties>`),
    f("xl/workbook.xml", `${cab}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nombres.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`),
    f("xl/_rels/workbook.xml.rels", `${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    f("xl/styles.xml", `${cab}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`),
    ...hojas.map((h, i) => f(`xl/worksheets/sheet${i + 1}.xml`, xmlHoja(h))),
  ]);
}
