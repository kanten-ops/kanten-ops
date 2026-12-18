// Finiquito parcial: el informe de una sola línea que reutiliza los perfiles de exportación y el PDF con la
// relación de conceptos a favor y a cargo (la idea de la «Full and Final Statement» de frappe/hrms, MIT).
import type { ConceptoFiniquito, FiniquitoCompleto, InformeNomina } from "./tipos.ts";

/** Convierte un finiquito en un informe de nómina de una línea para generar el archivo de la gestoría. */
export function informeDeFiniquito(f: FiniquitoCompleto): InformeNomina {
  const s = f.snapshot;
  const v = s.variables;
  return {
    periodo: { id: f.id, desde: f.desde, hasta: f.hasta, etiqueta: `Finiquito ${s.trabajador.codigo_empleado ?? s.trabajador.nombre ?? f.worker_ref.slice(0, 8)}`, estado: "cerrado" },
    congelado: true,
    provisional: f.anulado,
    cierre: null,
    config: {},
    lineas: [{
      worker_ref: f.worker_ref, sede_id: s.trabajador.sede_id, sede: s.trabajador.sede, nombre: s.trabajador.nombre,
      // En un finiquito no hay tiempo para recuperar horas: todas las extra se pagan.
      variables: { ...v, minutos: { ...v.minutos, extra_pagar: v.minutos.extra, extra_recuperar: 0 } },
    }],
  };
}

const UNIDAD: Record<ConceptoFiniquito["unidad"], string> = { horas: "h", dias: "días", eur: "€", unidades: "uds" };

export function textoCantidad(c: ConceptoFiniquito): string {
  return `${c.cantidad.toLocaleString("es-ES")} ${UNIDAD[c.unidad]}`;
}

export function definicionFiniquito(f: FiniquitoCompleto): Record<string, unknown> {
  const s = f.snapshot;
  const euros = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("es-ES", { style: "currency", currency: "EUR" }));
  const fila = (c: ConceptoFiniquito) => [c.descripcion, textoCantidad(c), euros(c.importe_eur)];
  const cab = ["Concepto", "Cantidad", "Importe"].map((t) => ({ text: t, bold: true, fillColor: "#eef2f1" }));
  const favor = s.conceptos.filter((c) => c.sentido === "a_favor").map(fila);
  const cargo = s.conceptos.filter((c) => c.sentido === "a_cargo").map(fila);
  const t = s.totales ?? { a_favor_eur: 0, a_cargo_eur: 0, neto_eur: 0 };
  const m = s.variables.minutos;
  const h = (min: number) => `${Math.floor(min / 60)} h ${String(Math.round(min) % 60).padStart(2, "0")} min`;
  return {
    info: { title: `Finiquito parcial ${s.trabajador.nombre ?? ""}`, author: f.empresa, subject: "Finiquito parcial" },
    pageSize: "A4", pageMargins: [40, 48, 40, 56], defaultStyle: { font: "Roboto", fontSize: 10 },
    content: [
      { columns: [{ text: "Finiquito parcial", fontSize: 18, bold: true }, { text: f.anulado ? "ANULADO" : "CERRADO", alignment: "right", bold: true, color: f.anulado ? "#a02020" : "#2f6b08" }] },
      { text: f.empresa, margin: [0, 2, 0, 10], color: "#444444" },
      { table: { widths: [120, "*"], body: [
        ["Persona", s.trabajador.nombre ?? "—"], ["Código de empleado", s.trabajador.codigo_empleado ?? "—"], ["Sede", s.trabajador.sede ?? "—"],
        ["Fecha de baja", f.fecha_baja.split("-").reverse().join("/")], ["Tramo calculado", `${f.desde.split("-").reverse().join("/")} a ${f.hasta.split("-").reverse().join("/")}`],
        ["Motivo", f.motivo],
      ] }, layout: "lightHorizontalLines", margin: [0, 0, 0, 10] },
      { text: "Variables del tramo", bold: true, margin: [0, 0, 0, 3] },
      { text: `Trabajadas ${h(m.trabajados)} (ordinarias ${h(m.ordinarios)}, extra ${h(m.extra)}, nocturnas ${h(m.nocturnos)}, festivas ${h(m.festivos)}). Días trabajados: ${s.variables.dias_trabajados}.`, fontSize: 9, margin: [0, 0, 0, 8] },
      { text: "A favor de la persona", bold: true, margin: [0, 4, 0, 3] },
      favor.length ? { table: { headerRows: 1, widths: ["*", 90, 80], body: [cab, ...favor] }, layout: "lightHorizontalLines" } : { text: "Ningún concepto.", italics: true },
      { text: "A cargo de la persona", bold: true, margin: [0, 10, 0, 3] },
      cargo.length ? { table: { headerRows: 1, widths: ["*", 90, 80], body: [cab, ...cargo] }, layout: "lightHorizontalLines" } : { text: "Ningún concepto.", italics: true },
      { text: `Total con importe: a favor ${euros(t.a_favor_eur)}, a cargo ${euros(t.a_cargo_eur)}, neto ${euros(t.neto_eur)}.`, bold: true, margin: [0, 10, 0, 0] },
      { text: "Los conceptos sin importe los valora la gestoría. Este documento recoge lo que consta en el registro de presencia y ausencias; no es una liquidación fiscal ni de seguridad social.", fontSize: 8, color: "#555555", margin: [0, 6, 0, 0] },
      ...(s.bolsa_liquidada_min ? [{ text: `Se liquidó la bolsa de horas (${h(Math.abs(s.bolsa_liquidada_min))}).`, fontSize: 9, margin: [0, 4, 0, 0] }] : []),
    ],
    footer: (pagina: number, total: number) => ({
      margin: [40, 0, 40, 0],
      stack: [
        { text: `Huella SHA-256 del finiquito: ${f.hash}`, fontSize: 7, color: "#555555" },
        { text: `Finiquito ${f.id} · apunte n.º ${f.auditoria_seq} del libro inalterable · página ${pagina} de ${total}`, fontSize: 7, color: "#555555" },
      ],
    }),
  };
}
