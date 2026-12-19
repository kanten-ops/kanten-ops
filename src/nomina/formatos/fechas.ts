// Formato de las fechas de los archivos de exportación. Las fechas del informe son siempre «AAAA-MM-DD» (fecha civil de la sede,
// sin hora ni zona), de modo que dar formato es reordenar sus tres partes y nunca pasa por un objeto Date (que movería el día con
// la zona horaria del navegador).
import type { FormatoFechaPerfil } from "../tipos.ts";

export const FORMATOS_FECHA: { id: FormatoFechaPerfil; titulo: string; ejemplo: string }[] = [
  { id: "iso", titulo: "Año-mes-día", ejemplo: "2026-11-30" },
  { id: "dd/mm/yyyy", titulo: "Día/mes/año", ejemplo: "30/11/2026" },
  { id: "dd-mm-yyyy", titulo: "Día-mes-año", ejemplo: "30-11-2026" },
  { id: "ddmmyyyy", titulo: "Día mes año pegados", ejemplo: "30112026" },
  { id: "yyyymmdd", titulo: "Año mes día pegados", ejemplo: "20261130" },
];

const FECHA = /^(\d{4})-(\d{2})-(\d{2})/;

export function partesFecha(iso: string): { a: string; m: string; d: string } {
  const r = FECHA.exec(iso);
  if (!r) throw new Error(`Fecha no válida: «${iso}»`);
  return { a: r[1]!, m: r[2]!, d: r[3]! };
}

export function formatearFecha(iso: string, formato: FormatoFechaPerfil = "iso"): string {
  const { a, m, d } = partesFecha(iso);
  switch (formato) {
    case "dd/mm/yyyy": return `${d}/${m}/${a}`;
    case "dd-mm-yyyy": return `${d}-${m}-${a}`;
    case "ddmmyyyy": return `${d}${m}${a}`;
    case "yyyymmdd": return `${a}${m}${d}`;
    default: return `${a}-${m}-${d}`;
  }
}

/** Formato en que está escrita una fecha de un archivo de ejemplo, o null si no se reconoce. */
export function detectarFormatoFecha(texto: string): FormatoFechaPerfil | null {
  const t = texto.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return "iso";
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(t)) return "dd/mm/yyyy";
  if (/^\d{2}-\d{2}-\d{4}$/.test(t)) return "dd-mm-yyyy";
  if (/^\d{8}$/.test(t)) {
    // Ocho cifras seguidas: es fecha solo si el trozo tiene forma de año y mes/día posibles; si ambos órdenes valen, no se decide.
    const aMD = Number(t.slice(0, 4)) >= 1900 && Number(t.slice(4, 6)) <= 12 && Number(t.slice(6, 8)) <= 31;
    const dMA = Number(t.slice(4, 8)) >= 1900 && Number(t.slice(2, 4)) <= 12 && Number(t.slice(0, 2)) <= 31;
    if (aMD && !dMA) return "yyyymmdd";
    if (dMA && !aMD) return "ddmmyyyy";
  }
  return null;
}
