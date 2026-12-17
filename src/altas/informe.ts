// Informe descargable de las filas que no entraron: las mismas columnas del archivo original, más
// el número de fila, el estado y el motivo, para que se corrijan y se vuelvan a subir. La
// descarga se genera en el navegador; con «escapeFormulae» PapaParse neutraliza las celdas que
// empiezan por = + - @ (inyección de fórmulas al abrir en Excel).
import Papa from "papaparse";
import { escribirXlsx } from "../lib/xlsx.ts";
import type { TablaLeida } from "./lector.ts";
import { AVISOS, MOTIVOS } from "./textos.ts";
import type { ResultadoFila } from "./validar.ts";

const COLUMNAS_EXTRA = ["Fila", "Estado", "Motivo"] as const;

export function filasDelInforme(tabla: TablaLeida, resultados: readonly ResultadoFila[], incluirAvisos = false): string[][] {
  const salida: string[][] = [];
  for (const r of resultados) {
    const conAviso = incluirAvisos && r.estado === "valida" && r.avisos.length > 0;
    if (r.estado === "omitida") continue;
    if (r.estado === "valida" && !conAviso) continue;
    const crudo = tabla.filas[r.fila - 2] ?? [];
    const estado = r.estado === "rechazada" ? "Rechazada" : r.estado === "duplicada" ? "Duplicada" : "Con aviso";
    const motivos = (r.estado === "valida" ? r.avisos.map((a) => AVISOS[a] ?? a) : r.motivos.map((m) => MOTIVOS[m] ?? m));
    if (r.duplicadaDe) motivos.push(`Primera aparición: fila ${r.duplicadaDe}.`);
    salida.push([String(r.fila), estado, motivos.join(" "), ...tabla.cabeceras.map((_, i) => crudo[i] ?? "")]);
  }
  return salida;
}

/** CSV con BOM (Excel lo abre en UTF-8) y coma como separador. */
export function informeCsv(tabla: TablaLeida, resultados: readonly ResultadoFila[], incluirAvisos = false): string {
  const fields = [...COLUMNAS_EXTRA, ...tabla.cabeceras];
  const data = filasDelInforme(tabla, resultados, incluirAvisos);
  return "\uFEFF" + Papa.unparse({ fields, data }, { escapeFormulae: true, newline: "\r\n" });
}

export async function informeExcel(tabla: TablaLeida, resultados: readonly ResultadoFila[], incluirAvisos = false): Promise<Uint8Array> {
  const cabecera = [...COLUMNAS_EXTRA, ...tabla.cabeceras];
  // Las celdas de texto se guardan como texto: Excel no interpreta como fórmula un valor que empieza por «=».
  return escribirXlsx([{
    nombre: "Filas con problemas",
    filas: [cabecera, ...filasDelInforme(tabla, resultados, incluirAvisos)],
    cabeceras: [1], congelar: 1,
    anchos: cabecera.map((_, i) => (i === 2 ? 60 : i < 2 ? 12 : 18)),
  }]);
}

export function nombreInforme(archivo: string): string {
  return `${archivo.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_")}-filas-con-problemas.csv`;
}
