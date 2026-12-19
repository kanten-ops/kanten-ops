// Exportación de las variables de nómina a CSV y Excel según un perfil editable por empresa. La lógica
// es pura (tabla de celdas) para poder probarla sin navegador; el Excel se genera con el escritor común `src/lib/xlsx.ts`. Ningún formato de un programa de nómina concreto
// está «cableado»: lo que cambia entre a3innuva, A3Nom, Sage o ContaSol son las columnas, los códigos
// de concepto y el separador del perfil, que la empresa edita.
import { escribirXlsx, type FormatoColumna } from "../lib/xlsx.ts";
import { codificarTexto } from "./formatos/codificacion.ts";
import { formatearFecha, partesFecha } from "./formatos/fechas.ts";
import type { ColumnaPlantilla, Concepto, FormatoCantidad, InformeNomina, LineaInforme, PerfilExport } from "./tipos.ts";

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

/** Valor de una celda de cantidad según el formato del concepto. `decimales` redondea a ese número de decimales (por defecto 2). */
export function formatearCantidad(valor: number, unidad: "min" | "num", formato: FormatoCantidad, decimales = 2): number | string {
  const k = 10 ** decimales;
  const redondear = (x: number) => Math.round(x * k) / k;
  if (unidad === "num") return redondear(valor);
  switch (formato) {
    case "horas_hhmm": return hhmm(valor);
    case "minutos": return Math.round(valor);
    case "numero": return redondear(valor);
    default: return redondear(valor / 60);
  }
}

function fija(l: LineaInforme, campo: string, inf: InformeNomina, ff: PerfilExport["fecha_formato"]): Celda {
  switch (campo) {
    case "codigo_empleado": return l.variables.ficha.codigo_empleado;
    case "nombre": return l.nombre;
    case "centro_coste": return l.variables.ficha.centro_coste;
    case "sede": return l.sede;
    case "worker_ref": return l.worker_ref;
    case "periodo": return inf.periodo.etiqueta;
    case "periodo_desde": return formatearFecha(inf.periodo.desde, ff);
    case "periodo_hasta": return formatearFecha(inf.periodo.hasta, ff);
    case "periodo_anio": return partesFecha(inf.periodo.desde).a;
    case "periodo_mes": return partesFecha(inf.periodo.desde).m;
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

/** Plantilla de columnas equivalente a los ajustes clásicos del perfil (fijas y después conceptos, o el formato largo). */
export function columnasPorDefecto(perfil: PerfilExport): ColumnaPlantilla[] {
  const fijas: ColumnaPlantilla[] = perfil.columnas_fijas.map((f) =>
    f.campo.startsWith("const:") ? { tipo: "const", valor: f.campo.slice(6), titulo: f.titulo } : { tipo: "fija", campo: f.campo, titulo: f.titulo });
  if (perfil.filas === "por_concepto") {
    const t = perfil.titulos_largo;
    return [...fijas,
      { tipo: "largo", campo: "codigo", titulo: t.concepto ?? "Código concepto" },
      { tipo: "largo", campo: "descripcion", titulo: t.descripcion ?? "Concepto" },
      { tipo: "largo", campo: "cantidad", titulo: t.cantidad ?? "Cantidad" }];
  }
  return [...fijas, ...perfil.conceptos.map((c: Concepto): ColumnaPlantilla => ({ tipo: "concepto", campo: c.campo, titulo: c.titulo, formato: c.formato ?? "horas_decimal" }))];
}

/** Problemas que impiden o ensucian una exportación con este perfil: se muestran antes de descargar. */
export function problemasDelPerfil(perfil: PerfilExport): string[] {
  const p: string[] = [];
  const cols = perfil.columnas ?? columnasPorDefecto(perfil);
  if (cols.length === 0) p.push("El perfil no tiene ninguna columna.");
  if (perfil.filas === "por_concepto") {
    if (perfil.conceptos.length === 0) p.push("El perfil no tiene conceptos que exportar.");
    if (cols.some((c) => c.tipo === "concepto")) p.push("En «una fila por persona y concepto» no caben columnas de tipo concepto.");
    const sinCodigo = perfil.conceptos.filter((c) => !(c.codigo ?? "").trim());
    if (cols.some((c) => c.tipo === "largo" && c.campo === "codigo") && sinCodigo.length > 0) {
      p.push(`Faltan los códigos de concepto de: ${sinCodigo.map((c) => c.titulo).join(", ")}.`);
    }
  } else if (cols.some((c) => c.tipo === "largo")) {
    p.push("En «una fila por persona» no caben columnas de tipo código, descripción o cantidad de concepto.");
  }
  if (perfil.comillas === "nunca" && perfil.separador === ",") p.push("Con la coma como separador no conviene quitar las comillas: un texto con coma rompería la fila.");
  return p;
}

/** Construye la tabla del perfil: una fila por empleado, o una por empleado y concepto (formato largo). */
export function construirTabla(perfil: PerfilExport, inf: InformeNomina): Tabla {
  const cols = perfil.columnas ?? columnasPorDefecto(perfil);
  const ff = perfil.fecha_formato ?? "iso";
  const dec = perfil.decimales ?? 2;
  const largo = perfil.filas === "por_concepto";
  const cabecera = cols.map((c) => c.titulo);
  const formatoDe = (c: ColumnaPlantilla): Tabla["formatos"][number] =>
    c.tipo === "concepto" ? (c.formato ?? "horas_decimal") : c.tipo === "largo" && c.campo === "cantidad" ? "numero" : "texto";
  const formatos = cols.map(formatoDe);
  const filas: Celda[][] = [];
  const texto = (c: ColumnaPlantilla, l: LineaInforme): Celda =>
    c.tipo === "fija" ? celdaTexto(fija(l, c.campo, inf, ff)) : c.tipo === "const" ? celdaTexto(c.valor) : null;
  if (largo) {
    for (const l of inf.lineas) {
      for (const k of perfil.conceptos) {
        const { valor, unidad } = cantidadCampo(l, k.campo);
        if (valor === 0) continue;
        filas.push(cols.map((c) => {
          if (c.tipo !== "largo") return texto(c, l);
          if (c.campo === "codigo") return k.codigo ?? "";
          if (c.campo === "descripcion") return k.titulo;
          return formatearCantidad(valor, unidad, k.formato ?? c.formato ?? "horas_decimal", dec);
        }));
      }
    }
    return { cabecera, filas, formatos };
  }
  for (const l of inf.lineas) {
    filas.push(cols.map((c) => {
      if (c.tipo !== "concepto") return texto(c, l);
      const { valor, unidad } = cantidadCampo(l, c.campo);
      return formatearCantidad(valor, unidad, c.formato ?? "horas_decimal", dec);
    }));
  }
  if (perfil.fila_totales && filas.length > 0) {
    // El total se suma sobre el valor sin redondear de cada persona y se redondea una sola vez, como la suma de la base.
    const primeraTexto = cols.findIndex((c) => c.tipo !== "concepto");
    filas.push(cols.map((c, i) => {
      if (c.tipo !== "concepto") return i === primeraTexto ? "Total" : null;
      let suma = 0;
      let unidad: "min" | "num" = "num";
      for (const l of inf.lineas) { const r = cantidadCampo(l, c.campo); suma += r.valor; unidad = r.unidad; }
      return formatearCantidad(suma, unidad, c.formato ?? "horas_decimal", dec);
    }));
  }
  return { cabecera, filas, formatos };
}

/** Texto de una celda para el CSV, con el separador, el decimal y las comillas del perfil. */
function celdaCsv(c: Celda, perfil: Pick<PerfilExport, "separador" | "decimal_sep" | "decimales" | "comillas">, formato?: Tabla["formatos"][number]): string {
  const sep = perfil.separador;
  if (c === null) return "";
  if (typeof c === "number") {
    const t = perfil.decimales === undefined || formato === "minutos" ? String(c) : c.toFixed(perfil.decimales);
    return perfil.decimal_sep === "," ? t.replace(".", ",") : t;
  }
  return citar(c, sep, perfil.comillas ?? "cuando_necesario");
}

function citar(s: string, sep: string, modo: "cuando_necesario" | "siempre" | "nunca" = "cuando_necesario"): string {
  if (modo === "siempre") return `"${s.replace(/"/g, '""')}"`;
  if (modo === "nunca") return s.split(sep).join(" ").replace(/["\r\n]+/g, " ");
  return s.includes(sep) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV con el separador y el decimal del perfil y, si se pide, marca de orden de bytes UTF-8. Latin-1 se codifica en `generarArchivo`. */
export function aCsv(t: Tabla, perfil: Pick<PerfilExport, "separador" | "decimal_sep" | "codificacion" | "con_cabecera"> &
  Partial<Pick<PerfilExport, "fin_linea" | "comillas" | "decimales">>): string {
  const sep = perfil.separador;
  const eol = perfil.fin_linea === "lf" ? "\n" : "\r\n";
  const lineas: string[] = [];
  if (perfil.con_cabecera) lineas.push(t.cabecera.map((c) => citar(c, sep, perfil.comillas)).join(sep));
  for (const f of t.filas) lineas.push(f.map((c, i) => celdaCsv(c, perfil, t.formatos[i])).join(sep));
  return (perfil.codificacion === "utf-8-bom" ? "\uFEFF" : "") + lineas.join(eol) + eol;
}

/** Excel con una hoja. Los números son números (no texto), con dos decimales cuando hace falta. */
export async function aXlsx(t: Tabla, perfil: Pick<PerfilExport, "con_cabecera">, titulo: string): Promise<Uint8Array> {
  const anchos = t.cabecera.map((h, i) => Math.min(48, Math.max(10, t.filas.reduce((m, f) => Math.max(m, String(f[i] ?? "").length), h.length) + 2)));
  const formatos = t.formatos.map((fm): FormatoColumna => (fm === "horas_decimal" || fm === "numero" ? "decimal2" : fm === "minutos" ? "entero" : "general"));
  const filas = perfil.con_cabecera ? [t.cabecera, ...t.filas] : t.filas;
  const nombre = titulo.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Nómina";
  return escribirXlsx([{ nombre, filas, anchos, formatos, ...(perfil.con_cabecera ? { cabeceras: [1], congelar: 1 } : {}) }]);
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

export interface Archivo { nombre: string; bytes: Uint8Array; mime: string; filas: number; sustituidos?: number }

/** Genera el archivo del perfil en el formato pedido. */
export async function generarArchivo(perfil: PerfilExport, inf: InformeNomina, ext: "xlsx" | "csv"): Promise<Archivo> {
  const t = construirTabla(perfil, inf);
  if (ext === "csv") {
    const texto = aCsv(t, perfil);
    const c = perfil.codificacion === "latin1" ? codificarTexto(texto, "latin1") : { bytes: new TextEncoder().encode(texto), sustituidos: 0 };
    return {
      nombre: nombreArchivo(inf, perfil, "csv"), bytes: c.bytes, filas: t.filas.length, sustituidos: c.sustituidos,
      mime: `text/csv;charset=${perfil.codificacion === "latin1" ? "iso-8859-1" : "utf-8"}`,
    };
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
