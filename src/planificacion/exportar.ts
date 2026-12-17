// Exportación del informe del periodo a CSV y Excel. CSV propio con las reglas de papaparse (comillas, saltos de línea
// y protección frente a fórmulas: escapeFormulae) y Excel con exceljs (MIT), cargado solo al exportar para no engordar
// la aplicación. Puro: construye bytes; descargarlos es cosa de la pantalla.
import type { Informe } from "./tipos.ts";

export type Celda = string | number | boolean | null;
export interface Tabla { nombre: string; cabecera: string[]; filas: Celda[][] }

const horas = (min: number | null | undefined): number | null => (min === null || min === undefined ? null : Math.round((min / 60) * 100) / 100);

/** Tablas del informe: una fila por persona, una por persona y semana, y una por persona y tipo de ausencia. */
export function tablasInforme(inf: Informe): { resumen: Tabla; semanas: Tabla; ausencias: Tabla } {
  const resumen: Tabla = {
    nombre: "Resumen",
    cabecera: ["Persona", "Horas de contrato a la semana", "Horas planificadas", "Horas fichadas", "Horas de ausencia", "Horas objetivo", "Desfase (h)", "Movimientos de bolsa (h)", "Saldo de bolsa (h)"],
    filas: inf.personas.map((p) => [
      p.nombre ?? p.worker_ref, p.contrato?.horas_semana ?? null, horas(p.totales.planificado_min), horas(p.totales.fichado_min), horas(p.totales.ausencia_min),
      horas(p.totales.objetivo_min), horas(p.totales.desfase_min), horas(p.bolsa.movimientos_periodo_min), horas(p.bolsa.saldo_actual_min ?? null),
    ]),
  };
  const semanas: Tabla = {
    nombre: "Semanas",
    cabecera: ["Persona", "Desde", "Hasta", "Horas planificadas", "Horas fichadas", "Horas de ausencia", "Horas objetivo"],
    filas: inf.personas.flatMap((p) => p.semanas.map((s) => [p.nombre ?? p.worker_ref, s.desde, s.hasta, horas(s.planificado_min), horas(s.fichado_min), horas(s.ausencia_min), horas(s.objetivo_min)])),
  };
  const ausencias: Tabla = {
    nombre: "Ausencias",
    cabecera: ["Persona", "Tipo", "Categoría de exportación", "Días", "Horas"],
    filas: inf.personas.flatMap((p) => p.ausencias.map((a) => [p.nombre ?? p.worker_ref, a.tipo, a.exportacion, a.dias, horas(a.minutos)])),
  };
  return { resumen, semanas, ausencias };
}

/** Celdas de texto que un programa de hojas de cálculo interpretaría como fórmula se anteponen con una comilla. */
export function protegerFormula(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

/** CSV para Excel en castellano: separador «;», decimales con coma, BOM UTF-8 y fin de línea CRLF. */
export function aCsv(t: Tabla, o: { separador?: string; decimalComa?: boolean } = {}): string {
  const sep = o.separador ?? ";";
  const coma = o.decimalComa ?? sep === ";";
  const celda = (c: Celda): string => {
    if (c === null || c === undefined) return "";
    let s = typeof c === "number" ? (coma ? String(c).replace(".", ",") : String(c)) : typeof c === "boolean" ? (c ? "sí" : "no") : protegerFormula(c);
    if (s.includes('"') || s.includes(sep) || /[\r\n]/.test(s)) s = `"${s.replaceAll('"', '""')}"`;
    return s;
  };
  return "\uFEFF" + [t.cabecera, ...t.filas].map((f) => f.map(celda).join(sep)).join("\r\n") + "\r\n";
}

export interface MetaExportacion { titulo: string; sede: string; desde: string; hasta: string; estado: string; huella: string | null }

/** Libro de Excel con las tres tablas y una hoja de datos del informe (periodo, estado y huella del cierre). */
export async function aXlsx(tablas: Tabla[], meta: MetaExportacion): Promise<Uint8Array> {
  const mod = await import("exceljs");
  const ExcelJS = (mod as unknown as { default?: typeof import("exceljs") }).default ?? mod;
  const libro = new ExcelJS.Workbook();
  libro.creator = "Kanten Ops";
  libro.created = new Date();
  const info = libro.addWorksheet("Informe");
  info.addRows([
    ["Informe", meta.titulo], ["Sede", meta.sede], ["Desde", meta.desde], ["Hasta", meta.hasta], ["Estado", meta.estado],
    ["Huella SHA-256 del cierre", meta.huella ?? "El periodo no está cerrado"],
  ]);
  info.getColumn(1).font = { bold: true };
  info.getColumn(1).width = 28;
  info.getColumn(2).width = 80;
  for (const t of tablas) {
    const hoja = libro.addWorksheet(t.nombre);
    hoja.addRow(t.cabecera).font = { bold: true };
    // Los textos que parecen fórmula se escriben como texto: exceljs ya los guarda como cadenas, la comilla se omite.
    for (const f of t.filas) hoja.addRow(f);
    hoja.views = [{ state: "frozen", ySplit: 1 }];
    t.cabecera.forEach((h, i) => {
      const ancho = Math.max(h.length, ...t.filas.map((f) => String(f[i] ?? "").length));
      hoja.getColumn(i + 1).width = Math.min(48, Math.max(10, ancho + 2));
    });
  }
  const buf = await libro.xlsx.writeBuffer();
  return new Uint8Array(buf as ArrayBuffer);
}

export function nombreArchivo(inf: Pick<Informe, "sede" | "desde" | "hasta">, ext: "csv" | "xlsx"): string {
  const limpio = inf.sede.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return `informe-${limpio || "sede"}-${inf.desde}-${inf.hasta}.${ext}`;
}

/** Descarga en el navegador. Solo se llama desde una pantalla. */
export function descargar(nombre: string, mime: string, datos: string | Uint8Array): void {
  const blob = new Blob([datos as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
