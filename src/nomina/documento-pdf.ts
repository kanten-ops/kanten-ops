// PDF de los documentos: el texto de un contrato hecho a partir de una plantilla y el «justificante de firmas»
// de un documento firmado por varias personas. Funciones puras de los datos guardados: lo que se imprime es lo
// que consta en la base. Se generan con pdfmake en el navegador.
import type { DocumentoCompleto, FirmanteCompleto } from "./tipos.ts";

export function definicionTexto(a: { titulo: string; empresa: string; texto: string }): Record<string, unknown> {
  const lineas = a.texto.split("\n");
  const contenido: unknown[] = [];
  let primero = true;
  for (const l of lineas) {
    if (l.trim() === "") { contenido.push({ text: " ", fontSize: 6 }); continue; }
    const esTitulo = primero || (l === l.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(l) && l.length < 80);
    contenido.push(esTitulo ? { text: l, bold: true, fontSize: primero ? 14 : 11, margin: [0, 4, 0, 2] } : { text: l, alignment: "justify", margin: [0, 0, 0, 2] });
    primero = false;
  }
  return {
    info: { title: a.titulo, author: a.empresa, subject: "Documento generado desde una plantilla" },
    pageSize: "A4", pageMargins: [56, 56, 56, 56], defaultStyle: { font: "Roboto", fontSize: 10.5 },
    content: contenido,
    footer: (pagina: number, total: number) => ({ text: `${a.empresa} · ${a.titulo} · página ${pagina} de ${total}`, alignment: "center", fontSize: 8, color: "#666666", margin: [0, 18, 0, 0] }),
  };
}

const ROL: Record<FirmanteCompleto["rol"], string> = { trabajador: "Persona", empresa: "Empresa" };
const ESTADO: Record<FirmanteCompleto["estado"], string> = { pendiente: "Pendiente", firmado: "Firmado", rechazado: "Rechazado" };

function fechaHora(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString("es-ES", { timeZone: "Europe/Madrid" }) : "—";
}

export function definicionJustificante(d: DocumentoCompleto): Record<string, unknown> {
  const filas: unknown[][] = [["Orden", "Rol", "Firmante", "Estado", "Fecha y hora", "Sello"].map((t) => ({ text: t, bold: true, fillColor: "#eef2f1" }))];
  for (const f of d.firmantes) {
    filas.push([String(f.orden), ROL[f.rol], f.nombre ?? "—", ESTADO[f.estado], fechaHora(f.firmado_en), f.sello ? `n.º ${f.sello.auditoria_seq}` : "—"]);
  }
  const firmas: unknown[] = [];
  for (const f of d.firmantes) {
    if (f.estado !== "firmado" || !f.firma_png_base64 || !f.sello) continue;
    firmas.push({
      margin: [0, 10, 0, 0], unbreakable: true,
      stack: [
        { text: `${f.orden}. ${ROL[f.rol]}: ${f.nombre ?? "—"}`, bold: true },
        { text: f.declaracion ?? "", italics: true, fontSize: 9 },
        { image: `data:image/png;base64,${f.firma_png_base64}`, width: 140, margin: [0, 2, 0, 2] },
        { text: `Firmado el ${fechaHora(f.firmado_en)} · apunte n.º ${f.sello.auditoria_seq} del libro inalterable`, fontSize: 8 },
        { text: `Huella anterior: ${f.hash_prev ?? "—"}`, fontSize: 7, color: "#555555" },
        { text: `Huella de esta firma: ${f.hash_firma ?? "—"}`, fontSize: 7, color: "#555555" },
        { text: `Huella del apunte: ${f.sello.hash}`, fontSize: 7, color: "#555555" },
      ],
    });
  }
  return {
    info: { title: `Justificante de firmas: ${d.titulo}`, author: d.empresa, subject: "Justificante de firmas" },
    pageSize: "A4", pageMargins: [40, 48, 40, 56], defaultStyle: { font: "Roboto", fontSize: 10 },
    content: [
      { columns: [{ text: "Justificante de firmas", fontSize: 18, bold: true }, { text: d.estado === "firmado" ? "FIRMADO POR TODAS LAS PARTES" : d.estado.toUpperCase(), alignment: "right", bold: true, color: d.estado === "firmado" ? "#0b7a6f" : "#8a4b00" }] },
      { text: d.empresa, margin: [0, 2, 0, 10], color: "#444444" },
      { table: { widths: [110, "*"], body: [
        ["Documento", d.titulo], ["Archivo", d.archivo_nombre], ["Tipo", d.tipo], ["Persona", d.nombre_persona ?? "—"],
        ["Publicado", fechaHora(d.publicado_en)], ["Firmado por todos", fechaHora(d.firmado_en)],
        ["Huella SHA-256 del archivo", { text: d.huella, fontSize: 8 }],
      ] }, layout: "lightHorizontalLines", margin: [0, 0, 0, 12] },
      { text: "Firmantes y orden", bold: true, margin: [0, 0, 0, 4] },
      { text: "Firman en orden de menor a mayor; los que tienen el mismo número firman en paralelo. Cada firma enlaza con la anterior mediante su huella y está sellada en la cadena de auditoría de la empresa.", fontSize: 9, margin: [0, 0, 0, 6] },
      { table: { headerRows: 1, widths: [34, 48, "*", 54, 96, 44], body: filas }, layout: "lightHorizontalLines", fontSize: 9 },
      ...firmas,
    ],
    footer: (pagina: number, total: number) => ({ text: `Documento ${d.id} · página ${pagina} de ${total} · Se verifica en la aplicación con «Verificar».`, alignment: "center", fontSize: 7, color: "#555555", margin: [40, 0, 40, 0] }),
  };
}
