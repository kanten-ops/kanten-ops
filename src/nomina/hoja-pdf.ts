// PDF de la hoja de horas con pdfmake (MIT, bpampuch/pdfmake). La definición del documento es una
// función pura del contenido guardado en la base, de modo que lo que se imprime es exactamente lo que
// el trabajador firma. El PDF lleva la huella SHA-256 del contenido, la firma manuscrita (si la hay) y
// el sello del libro inalterable (número de apunte y huella de la cadena de auditoría del cliente).
import type { ContenidoHoja, HojaCompleta } from "./tipos.ts";

const DIAS = ["", "lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

export function formatoFecha(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

export function formatoHoras(min: number): string {
  const m = Math.round(min);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

function etiquetaEstado(h: HojaCompleta): string {
  switch (h.estado) {
    case "firmada": return "FIRMADA";
    case "rechazada": return "RECHAZADA POR EL TRABAJADOR";
    case "anulada": return "ANULADA";
    case "borrador": return "BORRADOR";
    default: return "PENDIENTE DE FIRMA";
  }
}

function filasDias(c: ContenidoHoja): unknown[][] {
  const cab = c.modo_jornada === "horas"
    ? ["Fecha", "Día", "Entrada", "Salida", "Tiempo", "Observaciones"]
    : ["Fecha", "Día", "Jornada", "Observaciones"];
  const estilo = (t: string) => ({ text: t, bold: true, fillColor: "#eef2f1" });
  const filas: unknown[][] = [cab.map(estilo)];
  for (const d of c.dias) {
    const obs = [d.festivo ? "Festivo" : "", d.ausencia ? `Ausencia: ${d.ausencia.replace(/_/g, " ")}` : ""].filter(Boolean).join(". ");
    if (c.modo_jornada === "horas") {
      filas.push([formatoFecha(d.fecha), DIAS[d.dia_semana] ?? "", d.entrada ?? "", d.salida ?? "", d.minutos > 0 ? formatoHoras(d.minutos) : "", obs]);
    } else {
      filas.push([formatoFecha(d.fecha), DIAS[d.dia_semana] ?? "", d.presente ? "Día trabajado" : "", obs]);
    }
  }
  return filas;
}

/** Definición del documento de pdfmake para una hoja (con o sin firma). */
export function definicionHoja(h: HojaCompleta): Record<string, unknown> {
  const c = h.contenido;
  const ancho = c.modo_jornada === "horas" ? [62, 30, 48, 48, 78, "*"] : [62, 30, 90, "*"];
  const t = c.totales;
  const totales = c.modo_jornada === "horas"
    ? `Total del periodo: ${formatoHoras(t.minutos)}${t.extra_min > 0 ? ` (de ellas, ${formatoHoras(t.extra_min)} por encima de la jornada ordinaria)` : ""}.`
    : `Total del periodo: ${t.dias_trabajados} días trabajados.`;
  const ausencias = Object.entries(t.ausencias ?? {}).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v} d`).join(", ");
  const firma = h.firma;
  const bloqueFirma: unknown[] = firma
    ? [
        { text: firma.declaracion, margin: [0, 14, 0, 4], italics: true },
        { image: `data:image/png;base64,${firma.png_base64}`, width: 150, margin: [0, 2, 0, 2] },
        { text: `Firmado por ${c.trabajador.nombre ?? "el trabajador"} el ${new Date(firma.firmada_en).toLocaleString("es-ES", { timeZone: c.zona_horaria })}`, fontSize: 9 },
        { text: `Sello del libro inalterable: apunte n.º ${firma.sello.auditoria_seq}`, fontSize: 8, margin: [0, 6, 0, 0] },
        { text: `Huella del apunte: ${firma.sello.hash}`, fontSize: 7, color: "#555555" },
        { text: `Huella de la firma: ${firma.hash_firma}`, fontSize: 7, color: "#555555" },
      ]
    : [{ text: h.estado === "firmada" ? "" : "Sin firma todavía. El trabajador la firma desde la aplicación.", margin: [0, 14, 0, 0], italics: true, color: "#8a4b00" }];
  return {
    info: {
      title: `Hoja de horas ${formatoFecha(c.periodo.desde)} a ${formatoFecha(c.periodo.hasta)}`,
      author: c.empresa,
      subject: "Hoja de horas",
      creationDate: new Date(h.firmada_en ?? h.enviada_en ?? h.creada_en),
    },
    pageSize: "A4",
    pageMargins: [40, 48, 40, 56],
    defaultStyle: { font: "Roboto", fontSize: 10 },
    content: [
      { columns: [
        { text: "Hoja de horas", fontSize: 18, bold: true },
        { text: etiquetaEstado(h), alignment: "right", bold: true, color: h.estado === "firmada" ? "#0b7a6f" : "#8a4b00" },
      ] },
      { text: c.empresa, margin: [0, 2, 0, 10], color: "#444444" },
      { table: { widths: [90, "*"], body: [
        ["Trabajador", c.trabajador.nombre ?? "—"],
        ["Código de empleado", c.trabajador.codigo_empleado ?? "—"],
        ["Centro", c.sede ?? "—"],
        ["Periodo", `${formatoFecha(c.periodo.desde)} a ${formatoFecha(c.periodo.hasta)} (${h.periodicidad})`],
        ["Jornada", c.modo_jornada === "horas" ? "Registrada por horas" : "Registrada por días"],
      ] }, layout: "lightHorizontalLines", margin: [0, 0, 0, 10] },
      { table: { headerRows: 1, widths: ancho, body: filasDias(c) }, layout: "lightHorizontalLines", fontSize: 9 },
      { text: totales, bold: true, margin: [0, 10, 0, 0] },
      ...(ausencias ? [{ text: `Ausencias del periodo: ${ausencias}.`, margin: [0, 2, 0, 0] }] : []),
      ...bloqueFirma,
    ],
    footer: (pagina: number, total: number) => ({
      margin: [40, 0, 40, 0],
      stack: [
        { text: `Huella SHA-256 del contenido: ${h.hash_contenido}`, fontSize: 7, color: "#555555" },
        { text: `Hoja ${h.id} · página ${pagina} de ${total} · Se verifica en la aplicación con «Verificar».`, fontSize: 7, color: "#555555" },
      ],
    }),
  };
}

/** Genera el PDF en el navegador. pdfmake y sus fuentes se cargan solo en este momento. */
export async function generarPdfHoja(h: HojaCompleta): Promise<Uint8Array> {
  const pdfMake = (await import("pdfmake/build/pdfmake")).default;
  const vfs = (await import("pdfmake/build/vfs_fonts")).default;
  pdfMake.addVirtualFileSystem(vfs);
  return pdfMake.createPdf(definicionHoja(h)).getBuffer();
}
