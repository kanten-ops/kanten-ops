// Descarga del PDF de una hoja: lee el contenido guardado, lo dibuja con pdfmake, calcula la huella
// del PDF en el navegador, la registra en la base (la primera de cada fase) y lo descarga.
import type { ClienteKanten } from "../lib/supabase.ts";
import { hojas } from "./api-nomina.ts";
import { sha256Hex, descargar } from "./exportar.ts";
import { generarPdfHoja } from "./hoja-pdf.ts";
import type { HojaCompleta } from "./tipos.ts";

export function nombrePdf(h: HojaCompleta): string {
  const ref = h.contenido.trabajador.codigo_empleado ?? h.worker_ref.slice(0, 8);
  return `hoja_horas_${h.desde}_${h.hasta}_${ref.replace(/[^A-Za-z0-9_-]+/g, "_")}${h.estado === "firmada" ? "_firmada" : ""}.pdf`;
}

export async function descargarPdfHoja(c: ClienteKanten, id: string, hoja?: HojaCompleta): Promise<{ sha256: string }> {
  const h = hoja ?? await hojas.obtener(c, id);
  const bytes = await generarPdfHoja(h);
  const sha256 = await sha256Hex(bytes);
  if (h.estado === "firmada") await hojas.registrarPdf(c, h.id, "firmado", sha256);
  else if (h.estado !== "borrador") await hojas.registrarPdf(c, h.id, "sin_firma", sha256).catch(() => false);
  descargar({ nombre: nombrePdf(h), bytes, mime: "application/pdf", filas: 0 });
  return { sha256 };
}
