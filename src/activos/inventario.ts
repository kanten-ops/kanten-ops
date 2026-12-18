// Importación y exportación del inventario en el formato de la hoja de Excel de un cliente real (tres hojas:
// «Inventario», «Movimientos y Préstamos» y «Seguimiento Mensual»). Solo se toma el formato: columnas,
// estados y orden. Ningún dato de ese cliente forma parte del repositorio.
import { escribirXlsx, leerXlsx, type Celda, type HojaXlsx } from "../lib/xlsx.ts";
import { ROTULO_ESTADO, type ActivoFila, type FilaSeguimiento, type MovimientoFila, ROTULO_MOVIMIENTO } from "./tipos.ts";

export interface FilaImportada {
  categoria: string; descripcion: string; marca: string; estado: string; cantidad: string; ubicacion: string; responsable: string; observaciones: string;
  /** Código AC-000123 si el Excel lo trae (lo escribe la exportación de OpskrOn): sirve para reconocer lo que ya existe. */
  codigo: string;
}
export interface ResultadoLectura { hoja: string; filas: FilaImportada[]; avisos: string[] }

export const normalizar = (s: unknown): string => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const VACIOS = new Set(["", "-", "--", "—", "——", "n/a", "sin marca visible", "sin marca"]);
const texto = (c: Celda | undefined): string => {
  const t = c === null || c === undefined ? "" : String(c).trim();
  return VACIOS.has(t.toLowerCase()) ? "" : t;
};

const COLUMNAS: [keyof FilaImportada, RegExp][] = [
  ["codigo", /^codigo$/], ["categoria", /^categoria$/], ["descripcion", /^(descripcion( del elemento)?|elemento|nombre)$/], ["marca", /^marca( \/ modelo)?$|^modelo$/],
  ["estado", /^estado$/], ["cantidad", /^cant(idad|\.)?$/], ["ubicacion", /^ubicacion$/], ["responsable", /^(resp\.? entrega|responsable)$/],
  ["observaciones", /^observaciones( \/ incidencias)?$/],
];

/** Busca la hoja de inventario (la que tiene una fila de cabecera con «descripción») y devuelve sus filas. */
export function leerInventario(hojas: HojaXlsx[]): ResultadoLectura {
  for (const h of hojas) {
    const idx = h.filas.findIndex((f) => f.some((c) => /^descripcion/.test(normalizar(c))) && f.some((c) => /^estado$/.test(normalizar(c))));
    if (idx < 0) continue;
    const cab = h.filas[idx] ?? [];
    const col = new Map<keyof FilaImportada, number>();
    cab.forEach((c, i) => {
      const n = normalizar(c);
      for (const [campo, re] of COLUMNAS) if (!col.has(campo) && re.test(n)) col.set(campo, i);
    });
    const filas: FilaImportada[] = [];
    const avisos: string[] = [];
    for (const f of h.filas.slice(idx + 1)) {
      if (f.every((c) => c === null || String(c).trim() === "")) continue;
      const d = (k: keyof FilaImportada) => texto(f[col.get(k) ?? -1]);
      // La fila de totales y las notas del final no tienen descripción: se saltan.
      if (!d("descripcion")) { if (f.some((c) => c !== null && String(c).trim() !== "")) avisos.push(`Fila sin descripción omitida: «${String(f.find((c) => c !== null) ?? "").slice(0, 50)}»`); continue; }
      filas.push({
        categoria: d("categoria"), descripcion: d("descripcion"), marca: d("marca"), estado: d("estado") || "Bueno",
        cantidad: d("cantidad") || "1", ubicacion: d("ubicacion"), responsable: d("responsable"), observaciones: d("observaciones"), codigo: d("codigo").toUpperCase(),
      });
    }
    return { hoja: h.nombre, filas, avisos };
  }
  throw new Error("No encuentro la hoja de inventario: busco una fila con las columnas «Descripción del elemento» y «Estado».");
}

export async function leerInventarioDeArchivo(bytes: Uint8Array): Promise<ResultadoLectura> {
  return leerInventario(await leerXlsx(bytes));
}

// ---- Hoja «Movimientos y Préstamos» -----------------------------------------------------------------------------

export interface FilaMovimiento {
  fecha: string; tipo: string; herramienta: string; cantidad: string; quien: string; autoriza: string; fecha_devolucion: string; estado_devolver: string; observaciones: string;
}
export interface LecturaMovimientos { hoja: string; filas: FilaMovimiento[]; avisos: string[] }

const COLUMNAS_MOV: [keyof FilaMovimiento, RegExp][] = [
  ["fecha", /^fecha$/], ["tipo", /^tipo( de movimiento)?$/], ["herramienta", /^(herramienta|elemento)/], ["cantidad", /^cant/],
  ["quien", /^quien/], ["autoriza", /^autorizado/], ["fecha_devolucion", /^fecha (de )?dev/], ["estado_devolver", /^estado al dev/], ["observaciones", /^observ/],
];

/** Fecha de una celda de Excel como AAAA-MM-DD: texto DD/MM/AAAA, ISO o número de serie de Excel. Vacío si no se entiende. */
export function fechaIso(c: Celda | undefined): string {
  if (c === null || c === undefined || c === "") return "";
  if (typeof c === "number") {
    if (c < 20000 || c > 80000) return "";
    return new Date(Math.round((c - 25569) * 86_400_000)).toISOString().slice(0, 10);
  }
  const t = String(c).trim();
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t);
  if (m) {
    const a = m[3]!.length === 2 ? `20${m[3]}` : m[3]!;
    const d = new Date(Date.UTC(Number(a), Number(m[2]) - 1, Number(m[1])));
    return d.getUTCDate() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 ? d.toISOString().slice(0, 10) : "";
  }
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}

/** Busca la hoja de movimientos (cabecera con «tipo de movimiento» y «herramienta») y devuelve sus filas. Null si no hay. */
export function leerMovimientos(hojas: HojaXlsx[]): LecturaMovimientos | null {
  for (const h of hojas) {
    const idx = h.filas.findIndex((f) => f.some((c) => /^tipo( de movimiento)?$/.test(normalizar(c))) && f.some((c) => /^(herramienta|elemento)/.test(normalizar(c))));
    if (idx < 0) continue;
    const col = new Map<keyof FilaMovimiento, number>();
    (h.filas[idx] ?? []).forEach((c, i) => {
      const n = normalizar(c);
      for (const [campo, re] of COLUMNAS_MOV) if (!col.has(campo) && re.test(n)) col.set(campo, i);
    });
    const filas: FilaMovimiento[] = [];
    const avisos: string[] = [];
    for (const f of h.filas.slice(idx + 1)) {
      const d = (k: keyof FilaMovimiento) => texto(f[col.get(k) ?? -1]);
      if (!d("tipo") && !d("herramienta")) continue; // fila en blanco o de relleno («——»)
      filas.push({
        fecha: fechaIso(f[col.get("fecha") ?? -1]), tipo: d("tipo"), herramienta: d("herramienta"), cantidad: d("cantidad") || "1", quien: d("quien"),
        autoriza: d("autoriza"), fecha_devolucion: fechaIso(f[col.get("fecha_devolucion") ?? -1]), estado_devolver: d("estado_devolver"), observaciones: d("observaciones"),
      });
    }
    return { hoja: h.nombre, filas, avisos };
  }
  return null;
}

// ---- Hoja «Seguimiento Mensual» ----------------------------------------------------------------------------------

export interface FilaSeguimientoImportada { herramienta: string; requiere_accion: string; accion: string; atendido: string; observaciones: string }
export interface LecturaSeguimiento { hoja: string; /** AAAA-MM-01 si la hoja trae el mes. */ mes: string | null; filas: FilaSeguimientoImportada[]; avisos: string[] }

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** «03 / 2025», «3/25», «marzo 2025», «Marzo / 2025» o una fecha: devuelve AAAA-MM-01, o null (la plantilla en blanco trae «__ / 20__»). */
export function mesDeTexto(c: Celda | undefined): string | null {
  if (c === null || c === undefined) return null;
  if (typeof c === "number") { const f = fechaIso(c); return f ? `${f.slice(0, 7)}-01` : null; }
  const t = normalizar(c);
  let m = /^(\d{1,2})\s*[/.-]\s*(\d{4}|\d{2})$/.exec(t);
  if (m) {
    const mes = Number(m[1]);
    return mes >= 1 && mes <= 12 ? `${m[2]!.length === 2 ? `20${m[2]}` : m[2]}-${String(mes).padStart(2, "0")}-01` : null;
  }
  m = /^([a-z]+)\s*[/.-]?\s*(\d{4}|\d{2})$/.exec(t);
  if (m) {
    const i = MESES.findIndex((x) => x.startsWith(m![1]!.slice(0, 3)) && m![1]!.length >= 3);
    if (i >= 0) return `${m[2]!.length === 2 ? `20${m[2]}` : m[2]}-${String(i + 1).padStart(2, "0")}-01`;
  }
  const f = fechaIso(String(c));
  return f ? `${f.slice(0, 7)}-01` : null;
}

/** Busca la hoja de seguimiento mensual y devuelve el mes (si trae) y las filas con algo que importar. Null si no hay. */
export function leerSeguimiento(hojas: HojaXlsx[]): LecturaSeguimiento | null {
  for (const h of hojas) {
    const idx = h.filas.findIndex((f) => f.some((c) => /^requiere accion$/.test(normalizar(c))) && f.some((c) => /^(herramienta|elemento)/.test(normalizar(c))));
    if (idx < 0) continue;
    const col = new Map<string, number>();
    const pares: [string, RegExp][] = [["herramienta", /^(herramienta|elemento)/], ["requiere", /^requiere accion$/], ["accion", /^accion/], ["atendido", /^atendido/], ["observaciones", /^observ/]];
    (h.filas[idx] ?? []).forEach((c, i) => { const n = normalizar(c); for (const [k, re] of pares) if (!col.has(k) && re.test(n)) col.set(k, i); });
    let mes: string | null = null;
    for (const f of h.filas.slice(0, idx)) {
      if (/^mes\b/.test(normalizar(f[0]))) { for (const c of f.slice(1)) { const m = mesDeTexto(c); if (m) { mes = m; break; } } }
    }
    const filas: FilaSeguimientoImportada[] = [];
    for (const f of h.filas.slice(idx + 1)) {
      const d = (k: string) => texto(f[col.get(k) ?? -1]);
      if (!d("herramienta")) continue;
      const requiere = d("requiere");
      // Una fila que solo trae «No» y rayas no dice nada: no se importa.
      if (normalizar(requiere) !== "si" && !d("accion") && !d("observaciones")) continue;
      filas.push({ herramienta: d("herramienta"), requiere_accion: requiere, accion: d("accion"), atendido: d("atendido"), observaciones: d("observaciones") });
    }
    return { hoja: h.nombre, mes, filas, avisos: [] };
  }
  return null;
}

export interface LibroLeido { inventario: ResultadoLectura | null; movimientos: LecturaMovimientos | null; seguimiento: LecturaSeguimiento | null }

/** Lee las tres hojas del Excel del cliente que haya en el libro (cualquiera puede faltar). */
export function leerLibro(hojas: HojaXlsx[]): LibroLeido {
  let inventario: ResultadoLectura | null = null;
  try { inventario = leerInventario(hojas); } catch { inventario = null; }
  const l: LibroLeido = { inventario, movimientos: leerMovimientos(hojas), seguimiento: leerSeguimiento(hojas) };
  if (!l.inventario && !l.movimientos && !l.seguimiento) throw new Error("No encuentro ninguna hoja conocida: busco «Inventario», «Movimientos y Préstamos» o «Seguimiento Mensual».");
  return l;
}
export async function leerLibroDeArchivo(bytes: Uint8Array): Promise<LibroLeido> {
  return leerLibro(await leerXlsx(bytes));
}

/** Filas en el formato que entiende api.act_importar. */
export const filasParaImportar = (r: ResultadoLectura) => r.filas.map((f) => ({ ...f }));

const fecha = (iso: string | null | undefined, zona = "Europe/Madrid") => (iso ? new Intl.DateTimeFormat("es-ES", { timeZone: zona, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso)) : "");

export interface DatosExportacion {
  empresa: string; sede: string; ubicacionTexto?: string; fecha: Date; activos: ActivoFila[]; movimientos: MovimientoFila[]; seguimiento: FilaSeguimiento[]; mes: string;
}

/** Libro con el mismo formato de tres hojas. */
export function inventarioAXlsx(d: DatosExportacion): Uint8Array {
  const f = fecha(d.fecha.toISOString());
  const inv: Celda[][] = [
    [`INVENTARIO DE HERRAMIENTAS Y EQUIPOS — ${d.empresa}, ${d.sede}`],
    [`Fecha del inventario: ${f}`],
    ["Responsable del puesto:", null, null, null, ""],
    ["Empresa:", null, null, null, d.empresa],
    ["Sede:", null, null, null, d.sede],
    ["#", "CATEGORÍA", "DESCRIPCIÓN DEL ELEMENTO", "MARCA / MODELO", "ESTADO", "CANT.", "FECHA INVENTARIO", "UBICACIÓN", "CÓDIGO", "ACTIVO", "OBSERVACIONES / INCIDENCIAS"],
    ...d.activos.map((a, i): Celda[] => [i + 1, a.categoria ?? "", a.nombre, [a.marca, a.modelo].filter(Boolean).join(" ") || "", ROTULO_ESTADO[a.estado], a.cantidad, f, a.ubicacion ?? "", a.codigo, a.archivado_en ? "No" : "Sí", a.observaciones ?? ""]),
    [],
    [`TOTAL DE ELEMENTOS INVENTARIADOS: ${d.activos.length} referencias  |  Fecha: ${f}`],
    ["LEYENDA DE ESTADOS: BUENO = funciona correctamente | REGULAR = funciona con limitaciones | AVERÍA = fuera de servicio | MANTENIMIENTO = en taller o reparación programada"],
  ];
  const mov: Celda[][] = [
    ["REGISTRO DE MOVIMIENTOS — PRÉSTAMOS, DEVOLUCIONES, BAJAS Y COMPRAS"],
    ["Cada movimiento queda anotado de forma inalterable en el libro (columna HUELLA)."],
    [],
    ["FECHA", "TIPO DE MOVIMIENTO", "HERRAMIENTA / EQUIPO", "CANT.", "QUIÉN LO LLEVA / DEVUELVE", "AUTORIZADO POR", "FECHA DEVOLUCIÓN", "ESTADO AL DEVOLVER", "OBSERVACIONES / MOTIVO", "HUELLA"],
    ...d.movimientos.map((m): Celda[] => [fecha(m.fecha), ROTULO_MOVIMIENTO[m.tipo] ?? m.tipo, `${m.codigo} ${m.activo}`, m.cantidad, m.nombre ?? m.nombre_externo ?? "", m.autoriza ?? "", m.prevista ? fecha(m.prevista) : "", m.tipo === "devolucion" ? ROTULO_ESTADO[m.estado_despues as keyof typeof ROTULO_ESTADO] ?? "" : "", m.nota ?? m.destino ?? "", m.hash.slice(0, 16)]),
  ];
  const seg: Celda[][] = [
    [`SEGUIMIENTO MENSUAL DEL ESTADO DE EQUIPOS — ${d.empresa}, ${d.sede}`],
    ["Detecta deterioro antes de que se convierta en avería. Estados sacados del historial de movimientos."],
    ["Mes / Año:", null, null, null, d.mes],
    ["HERRAMIENTA / EQUIPO", "ESTADO INICIO MES", "ESTADO FIN MES", "CAMBIO DETECTADO", "REQUIERE ACCIÓN", "ACCIÓN SOLICITADA", "ATENDIDO (Sí/No)", "OBSERVACIONES"],
    ...d.seguimiento.map((s): Celda[] => [`${s.codigo} ${s.nombre}`, s.estado_inicio ? ROTULO_ESTADO[s.estado_inicio as keyof typeof ROTULO_ESTADO] ?? s.estado_inicio : "—", ROTULO_ESTADO[s.estado_fin as keyof typeof ROTULO_ESTADO] ?? s.estado_fin, s.cambio ?? "—", s.requiere_accion ? "Sí" : "No", s.accion ?? "—", s.requiere_accion ? (s.atendido ? "Sí" : "No") : "—", s.observaciones ?? "—"]),
  ];
  return escribirXlsx([
    { nombre: "Inventario", filas: inv, cabeceras: [6], anchos: [5, 20, 38, 26, 12, 7, 16, 24, 12, 8, 46] },
    { nombre: "Movimientos y Préstamos", filas: mov, cabeceras: [4], anchos: [12, 22, 40, 7, 26, 20, 16, 18, 46, 18] },
    { nombre: "Seguimiento Mensual", filas: seg, cabeceras: [4], anchos: [44, 18, 18, 24, 15, 30, 15, 36] },
  ]);
}

const comillas = (v: unknown) => { const s = String(v ?? ""); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** CSV con punto y coma y BOM, que Excel en castellano abre con las tildes bien. */
export function inventarioACsv(activos: ActivoFila[]): string {
  const cab = ["Código", "Categoría", "Descripción", "Marca", "Modelo", "Nº de serie", "Estado", "Cantidad", "Fuera", "Disponible", "Ubicación", "Observaciones"];
  const filas = activos.map((a) => [a.codigo, a.categoria, a.nombre, a.marca, a.modelo, a.num_serie, ROTULO_ESTADO[a.estado], a.cantidad, a.fuera, a.disponible, a.ubicacion, a.observaciones]);
  return "\uFEFF" + [cab, ...filas].map((f) => f.map(comillas).join(";")).join("\r\n") + "\r\n";
}
