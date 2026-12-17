// Exportación de las variables de nómina a CSV y Excel según un perfil editable por empresa. La lógica
// es pura (tabla de celdas) para poder probarla sin navegador; el Excel se genera con exceljs (MIT, paquete de navegador,
// exceljs/exceljs) y se carga solo cuando se pide. Ningún formato de un programa de nómina concreto
// está «cableado»: lo que cambia entre a3innuva, A3Nom, Sage o ContaSol son las columnas, los códigos
// de concepto y el separador del perfil, que la empresa edita.
import { cargarExcelJS } from "../altas/exceljs.ts";
import type { Concepto, FormatoCantidad, InformeNomina, LineaInforme, PerfilExport } from "./tipos.ts";

export type Celda = string | number | null;
export interface Tabla {
  cabecera: string[];
  filas: Celda[][];
  /** Formato numérico de cada columna, para el Excel. */
  formatos: (FormatoCantidad | "texto")[];
}

const CAMPO_MIN: Record<string, (v: LineaInforme["variables"]) => number> = {
  trabajadas: (v) => v.minutos.trabajados,
  ordinarias: (v) => v.minutos.ordinarios,
  extra: (v) => v.minutos.extra,
  extra_pagar: (v) => v.minutos.extra_pagar,
  extra_recuperar: (v) => v.minutos.extra_recuperar,
  nocturnas: (v) => v.minutos.nocturnos,
  festivas: (v) => v.minutos.festivos,
  retraso_min: (v) => v.retraso_min,
  descuento_retraso_min: (v) => v.descuento_retraso_min,
  salida_anticipada_min: (v) => v.salida_anticipada_min,
  descuento_salida_min: (v) => v.descuento_salida_min,
  equivalentes_recargo: (v) => v.minutos_equivalentes_recargo,
};
const CAMPO_NUM: Record<string, (v: LineaInforme["variables"]) => number> = {
  dias_trabajados: (v) => v.dias_trabajados,
  turnos_sin_fichaje: (v) => v.turnos_sin_fichaje,
};

/** Cantidad del campo para una línea, y si viene en minutos o es un número sin unidad de tiempo. */
export function cantidadCampo(l: LineaInforme, campo: string): { valor: number; unidad: "min" | "num" } {
  const v = l.variables;
  if (campo in CAMPO_MIN) return { valor: CAMPO_MIN[campo]!(v), unidad: "min" };
  if (campo in CAMPO_NUM) return { valor: CAMPO_NUM[campo]!(v), unidad: "num" };
  const [tipo, codigo] = campo.split(":");
  if (tipo === "ausencia" && codigo) return { valor: Number(v.ausencias[codigo] ?? 0), unidad: "num" };
  if (tipo === "plus" && codigo) return { valor: Number(v.plus[codigo]?.cantidad ?? 0), unidad: "num" };
  if (tipo === "recargo" && codigo) return { valor: Number(v.recargos[codigo]?.minutos ?? 0), unidad: "min" };
  return { valor: 0, unidad: "num" };
}

function hhmm(min: number): string {
  const s = min < 0 ? "-" : "";
  const m = Math.abs(Math.round(min));
  return `${s}${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

/** Valor de una celda de cantidad según el formato del concepto. */
export function formatearCantidad(valor: number, unidad: "min" | "num", formato: FormatoCantidad): number | string {
  if (unidad === "num") return Math.round(valor * 100) / 100;
  switch (formato) {
    case "horas_hhmm": return hhmm(valor);
    case "minutos": return Math.round(valor);
    case "numero": return Math.round(valor * 100) / 100;
    default: return Math.round((valor / 60) * 100) / 100;
  }
}

function fija(l: LineaInforme, campo: string, inf: InformeNomina): Celda {
  switch (campo) {
    case "codigo_empleado": return l.variables.ficha.codigo_empleado;
    case "nombre": return l.nombre;
    case "centro_coste": return l.variables.ficha.centro_coste;
    case "sede": return l.sede;
    case "worker_ref": return l.worker_ref;
    case "periodo": return inf.periodo.etiqueta;
    case "periodo_desde": return inf.periodo.desde;
    case "periodo_hasta": return inf.periodo.hasta;
    default: return null;
  }
}

/** Protege del «CSV injection»: una celda de texto que empieza por = + - @ se interpretaría como fórmula. */
export function textoSeguro(s: string): string {
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function celdaTexto(c: Celda): Celda {
  return typeof c === "string" ? textoSeguro(c) : c;
}

/** Construye la tabla del perfil: una fila por empleado, o una por empleado y concepto (formato largo). */
export function construirTabla(perfil: PerfilExport, inf: InformeNomina): Tabla {
  const fijas = perfil.columnas_fijas;
  if (perfil.filas === "por_concepto") {
    const t = perfil.titulos_largo;
    const cabecera = [...fijas.map((f) => f.titulo), t.concepto ?? "Código concepto", t.descripcion ?? "Concepto", t.cantidad ?? "Cantidad"];
    const filas: Celda[][] = [];
    for (const l of inf.lineas) {
      for (const c of perfil.conceptos) {
        const { valor, unidad } = cantidadCampo(l, c.campo);
        if (valor === 0) continue;
        filas.push([...fijas.map((f) => celdaTexto(fija(l, f.campo, inf))), c.codigo ?? "", c.titulo,
          formatearCantidad(valor, unidad, c.formato ?? "horas_decimal")]);
      }
    }
    return { cabecera, filas, formatos: [...fijas.map(() => "texto" as const), "texto", "texto", "numero"] };
  }
  const cabecera = [...fijas.map((f) => f.titulo), ...perfil.conceptos.map((c: Concepto) => c.titulo)];
  const filas = inf.lineas.map((l) => [
    ...fijas.map((f) => celdaTexto(fija(l, f.campo, inf))),
    ...perfil.conceptos.map((c) => {
      const { valor, unidad } = cantidadCampo(l, c.campo);
      return formatearCantidad(valor, unidad, c.formato ?? "horas_decimal");
    }),
  ]);
  return { cabecera, filas, formatos: [...fijas.map(() => "texto" as const), ...perfil.conceptos.map((c) => c.formato ?? "horas_decimal")] };
}

function citar(s: string, sep: string): string {
  return s.includes(sep) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV con el separador y el decimal del perfil, saltos CRLF y, si se pide, marca de orden de bytes UTF-8. */
export function aCsv(t: Tabla, perfil: Pick<PerfilExport, "separador" | "decimal_sep" | "codificacion" | "con_cabecera">): string {
  const sep = perfil.separador;
  const texto = (c: Celda): string => {
    if (c === null) return "";
    if (typeof c === "number") return perfil.decimal_sep === "," ? String(c).replace(".", ",") : String(c);
    return citar(c, sep);
  };
  const lineas: string[] = [];
  if (perfil.con_cabecera) lineas.push(t.cabecera.map((c) => citar(c, sep)).join(sep));
  for (const f of t.filas) lineas.push(f.map(texto).join(sep));
  return (perfil.codificacion === "utf-8-bom" ? "\uFEFF" : "") + lineas.join("\r\n") + "\r\n";
}

/** Excel con una hoja. Los números son números (no texto), con dos decimales cuando hace falta. */
export async function aXlsx(t: Tabla, perfil: Pick<PerfilExport, "con_cabecera">, titulo: string): Promise<Uint8Array> {
  const ExcelJS = await cargarExcelJS();
  const libro = new ExcelJS.Workbook();
  libro.creator = "Kanten Ops";
  const hoja = libro.addWorksheet(titulo.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Nómina");
  if (perfil.con_cabecera) {
    const cab = hoja.addRow(t.cabecera);
    cab.font = { bold: true };
    cab.alignment = { vertical: "middle" };
    hoja.views = [{ state: "frozen", ySplit: 1 }];
  }
  for (const f of t.filas) hoja.addRow(f);
  t.formatos.forEach((fm, i) => {
    const col = hoja.getColumn(i + 1);
    if (fm === "horas_decimal" || fm === "numero") col.numFmt = "0.00";
    else if (fm === "minutos") col.numFmt = "0";
    const anchoCab = (t.cabecera[i] ?? "").length;
    const anchoMax = t.filas.reduce((m, f) => Math.max(m, String(f[i] ?? "").length), anchoCab);
    col.width = Math.min(48, Math.max(10, anchoMax + 2));
  });
  const buf = await libro.xlsx.writeBuffer();
  return new Uint8Array(buf as ArrayBuffer);
}

export async function sha256Hex(bytes: Uint8Array | string): Promise<string> {
  const datos = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  const h = await crypto.subtle.digest("SHA-256", datos as BufferSource);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function nombreArchivo(inf: InformeNomina, perfil: Pick<PerfilExport, "nombre">, ext: "xlsx" | "csv"): string {
  const limpio = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
  return `nomina_${inf.periodo.desde}_${inf.periodo.hasta}_${limpio(perfil.nombre) || "perfil"}${inf.provisional ? "_provisional" : ""}.${ext}`;
}

export interface Archivo { nombre: string; bytes: Uint8Array; mime: string; filas: number }

/** Genera el archivo del perfil en el formato pedido. */
export async function generarArchivo(perfil: PerfilExport, inf: InformeNomina, ext: "xlsx" | "csv"): Promise<Archivo> {
  const t = construirTabla(perfil, inf);
  if (ext === "csv") {
    return { nombre: nombreArchivo(inf, perfil, "csv"), bytes: new TextEncoder().encode(aCsv(t, perfil)), mime: "text/csv;charset=utf-8", filas: t.filas.length };
  }
  return {
    nombre: nombreArchivo(inf, perfil, "xlsx"), bytes: await aXlsx(t, perfil, perfil.nombre),
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", filas: t.filas.length,
  };
}

/** Descarga un archivo en el navegador (sin servidor). */
export function descargar(a: Archivo): void {
  const url = URL.createObjectURL(new Blob([a.bytes as BlobPart], { type: a.mime }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = a.nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
