// Informes de rondas: Excel con src/lib/xlsx.ts (motor común, sin dependencias) y PDF con pdfmake (MIT, bpampuch/pdfmake).
// El contenido es el que guardó y firmó el servidor (api.ron_informe): aquí solo se presenta, no se recalcula.
import { escribirXlsx, type Celda, type HojaXlsx, type OpcionesHoja } from "../lib/xlsx.ts";
import { duracionTexto, fechaCorta, fechaHora, hora, huellaCorta } from "../activos/formato.ts";
import type { DefPdf } from "../activos/pdf.ts";
import { ROTULO_ESTADO, ROTULO_INCIDENCIA, ROTULO_MARCA, ROTULO_METODO, ROTULO_URGENCIA, motivoTexto } from "./textos.ts";
import type { ContenidoInforme, Verificacion } from "./tipos.ts";

type Nodo = Record<string, unknown> | string;
const GRIS = "#6B7280";
const TINTA = "#111827";
const LINEA = "#D9DEE5";
const marcas = (m: string[]): string => m.map((x) => ROTULO_MARCA[x] ?? x).join(", ");
const nombreDe = (nombres: Record<string, string>, ref: string | null | undefined): string => (ref ? nombres[ref] ?? "" : "");

export function hojasInforme(c: ContenidoInforme, nombres: Record<string, string> = {}): (HojaXlsx & OpcionesHoja)[] {
  const r = c.resumen;
  const resumen: Celda[][] = [
    ["Concepto", "Valor"],
    ["Empresa", c.empresa.nombre], ["Periodo", `${c.periodo.desde} a ${c.periodo.hasta}`], ["Sede", c.sede ?? "Todas"], ["Ruta", c.ruta ?? "Todas"],
    ["Rondas (sin canceladas)", r.rondas], ["Completadas", r.completadas], ["Incompletas", r.incompletas], ["Omitidas", r.omitidas], ["Canceladas", r.canceladas],
    ["Cumplimiento (completadas entre cerradas, %)", r.cumplimiento_pct], ["Puntos esperados", r.puntos_esperados], ["Puntos leídos", r.puntos_leidos],
    ["Lecturas fuera de orden", r.lecturas_fuera_de_orden], ["Lecturas fuera de la zona", r.lecturas_fuera_de_geocerca], ["Lecturas rechazadas", r.lecturas_rechazadas],
    ["Tiempo medio entre puntos (s)", r.intervalo_medio_s], ["Garantía media (0 a 5)", r.grado_medio], ["Rondas iniciadas tarde", r.rondas_iniciadas_tarde],
    ["Incidencias", r.incidencias], ["Alertas", r.alertas],
  ];
  const rondas: Celda[][] = [["Ronda", "Sede", "Prevista", "Fin previsto", "Estado", "Iniciada", "Cerrada", "Puntos leídos", "Puntos", "Persona", "Marcas"]];
  const lecturas: Celda[][] = [["Ronda", "Prevista", "Orden", "Código", "Punto", "Obligatorio", "Leído", "Hora de la lectura", "Método", "Garantía", "Zona", "Segundos desde el anterior", "Marcas", "Nota", "Huella de la lectura"]];
  const fuera: Celda[][] = [["Ronda", "Prevista", "Punto", "Hora", "Marcas"]];
  const incid: Celda[][] = [["Ronda", "Hora", "Tipo", "Urgencia", "Descripción"]];
  for (const q of c.rondas) {
    const leidos = q.puntos.filter((p) => p.leido).length;
    rondas.push([q.nombre, q.sede, fechaHora(q.inicio_previsto), fechaHora(q.fin_previsto), ROTULO_ESTADO[q.estado], fechaHora(q.iniciada_en), fechaHora(q.cerrada_en), leidos, q.puntos.length,
      nombreDe(nombres, q.worker_ref) || q.trabajador || "", marcas(q.marcas)]);
    for (const p of q.puntos) {
      lecturas.push([q.nombre, fechaHora(q.inicio_previsto), p.orden, p.codigo, p.nombre, p.obligatorio ? "Sí" : "No", p.leido ? "Sí" : p.saltado ? `Saltado: ${p.salto_motivo ?? ""}` : "No",
        fechaHora(p.leida_en), p.metodo ? ROTULO_METODO[p.metodo] : "", p.grado, p.geocerca ?? "", p.intervalo_s, marcas(p.marcas), p.nota ?? "", p.huella ?? ""]);
      if (p.marcas.includes("fuera_de_orden")) fuera.push([q.nombre, fechaHora(q.inicio_previsto), p.nombre, fechaHora(p.leida_en), marcas(p.marcas)]);
    }
    for (const x of q.rechazadas) lecturas.push([q.nombre, fechaHora(q.inicio_previsto), null, "", "Lectura rechazada", "", "No", fechaHora(x.leida_en), x.metodo, null, "", null, motivoTexto(x.motivo), "", x.huella]);
    for (const i of q.incidencias) incid.push([q.nombre, fechaHora(i.declarada_en), ROTULO_INCIDENCIA[i.tipo], ROTULO_URGENCIA[i.urgencia], i.descripcion]);
  }
  for (const i of c.incidencias) incid.push(["(sin ronda)", fechaHora(i.declarada_en), ROTULO_INCIDENCIA[i.tipo], ROTULO_URGENCIA[i.urgencia], i.descripcion]);
  return [
    { nombre: "Resumen", filas: resumen, anchos: [46, 32], cabeceras: [1], congelar: 1 },
    { nombre: "Rondas", filas: rondas, anchos: [28, 20, 18, 18, 12, 18, 18, 12, 8, 20, 36], cabeceras: [1], congelar: 1 },
    { nombre: "Lecturas", filas: lecturas, anchos: [28, 18, 7, 10, 26, 11, 20, 18, 16, 9, 12, 12, 36, 30, 66], cabeceras: [1], congelar: 1 },
    { nombre: "Fuera de orden", filas: fuera, anchos: [28, 18, 26, 18, 40], cabeceras: [1], congelar: 1 },
    { nombre: "Incidencias", filas: incid, anchos: [28, 18, 22, 10, 70], cabeceras: [1], congelar: 1 },
  ];
}
export const xlsxInforme = (c: ContenidoInforme, nombres: Record<string, string> = {}): Uint8Array => escribirXlsx(hojasInforme(c, nombres));

export interface OpcionesPdf { titulo: string; hash: string; verificacion: Verificacion; urlVerificacion?: string; imagenes?: Record<string, string>; nombres?: Record<string, string> }

export function docInformeRondas(c: ContenidoInforme, o: OpcionesPdf): DefPdf {
  const r = c.resumen;
  const color = c.empresa.color || "#0B7A6F";
  const etq = (t: string): Nodo => ({ text: t.toUpperCase(), fontSize: 7.5, bold: true, color: GRIS, characterSpacing: 1.2, margin: [0, 0, 0, 3] });
  const sep = (m: [number, number, number, number] = [0, 6, 0, 6]): Nodo => ({ canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.7, lineColor: LINEA }], margin: m });
  const cifra = (t: string, v: string | number | null, ancho: number | string = "*"): Nodo => ({ stack: [etq(t), { text: v === null ? "—" : String(v), fontSize: 15, bold: true }], width: ancho });
  const contenido: Nodo[] = [
    { columns: [{ text: c.empresa.nombre, bold: true, fontSize: 13, width: "*" }, { text: "Informe de rondas", fontSize: 9, bold: true, color, alignment: "right", width: "auto" }] },
    sep([0, 8, 0, 8]),
    { text: o.titulo, fontSize: 19, bold: true },
    { text: [c.sede ? `Sede: ${c.sede}` : "Todas las sedes", c.ruta ? `Ruta: ${c.ruta}` : null, `Del ${fechaCorta(c.periodo.desde)} al ${fechaCorta(c.periodo.hasta)}`].filter(Boolean).join("  ·  "), fontSize: 9, color: GRIS, margin: [0, 3, 0, 0] },
    sep([0, 10, 0, 8]),
    { columns: [cifra("Cumplimiento", r.cumplimiento_pct === null ? null : `${r.cumplimiento_pct} %`), cifra("Rondas", r.rondas), cifra("Completadas", r.completadas), cifra("Incompletas", r.incompletas), cifra("Omitidas", r.omitidas)], columnGap: 8 },
    { columns: [cifra("Puntos leídos", `${r.puntos_leidos} de ${r.puntos_esperados}`), cifra("Fuera de orden", r.lecturas_fuera_de_orden), cifra("Rechazadas", r.lecturas_rechazadas), cifra("Incidencias", r.incidencias), cifra("Tiempo medio", r.intervalo_medio_s === null ? null : duracionTexto(Math.round(r.intervalo_medio_s / 60)))], columnGap: 8, margin: [0, 8, 0, 0] },
  ];
  contenido.push({ text: "Rondas", fontSize: 11, bold: true, margin: [0, 14, 0, 4] });
  if (c.rondas.length === 0) contenido.push({ text: "No hay rondas en este periodo.", color: GRIS, fontSize: 9 });
  for (const q of c.rondas) {
    const filas: Nodo[][] = [[{ text: "Punto", bold: true, fontSize: 7.5, color: GRIS }, { text: "Hora", bold: true, fontSize: 7.5, color: GRIS }, { text: "Método", bold: true, fontSize: 7.5, color: GRIS }, { text: "Gar.", bold: true, fontSize: 7.5, color: GRIS }, { text: "Observaciones", bold: true, fontSize: 7.5, color: GRIS }]];
    for (const p of q.puntos) {
      filas.push([{ text: `${p.orden}. ${p.nombre}${p.obligatorio ? "" : " (opcional)"}`, fontSize: 8.5 }, { text: p.leido ? hora(p.leida_en) : "—", fontSize: 8.5 },
        { text: p.metodo ? ROTULO_METODO[p.metodo] : "", fontSize: 8 }, { text: p.grado === null ? "" : String(p.grado), fontSize: 8.5 },
        { text: p.leido ? marcas(p.marcas) : p.saltado ? `Saltado: ${p.salto_motivo}` : "No leído", fontSize: 8, color: p.leido && p.marcas.length === 0 ? GRIS : p.leido ? "#B45309" : "#B91C1C" }]);
    }
    contenido.push({
      stack: [
        { columns: [{ text: `${q.nombre} · ${fechaHora(q.inicio_previsto)}`, bold: true, fontSize: 9.5, width: "*" }, { text: ROTULO_ESTADO[q.estado], bold: true, fontSize: 9, color: q.estado === "completada" ? "#0F7B55" : q.estado === "en_curso" || q.estado === "programada" ? GRIS : "#B91C1C", alignment: "right", width: "auto" }], margin: [0, 0, 0, 3] },
        { table: { headerRows: 1, widths: ["*", 36, 70, 22, 150], body: filas as never }, layout: { hLineColor: () => LINEA, vLineWidth: () => 0, hLineWidth: () => 0.5 } },
        ...q.rechazadas.map((x): Nodo => ({ text: `Lectura rechazada a las ${hora(x.leida_en)}: ${motivoTexto(x.motivo)}`, fontSize: 8, color: "#B91C1C", margin: [0, 2, 0, 0] })),
        ...q.incidencias.map((i): Nodo => ({ text: `Incidencia ${ROTULO_URGENCIA[i.urgencia].toLowerCase()} (${ROTULO_INCIDENCIA[i.tipo]}): ${i.descripcion}`, fontSize: 8.5, margin: [0, 3, 0, 0] })),
        ...q.incidencias.filter((i) => i.foto && o.imagenes?.[i.foto]).map((i): Nodo => ({ image: o.imagenes![i.foto!]!, fit: [110, 110], margin: [0, 3, 0, 0] })),
      ],
      margin: [0, 0, 0, 10], unbreakable: q.puntos.length < 12,
    });
  }
  if (c.incidencias.length) {
    contenido.push({ text: "Incidencias fuera de una ronda", fontSize: 11, bold: true, margin: [0, 8, 0, 4] },
      ...c.incidencias.map((i): Nodo => ({ text: `${fechaHora(i.declarada_en)} · ${ROTULO_URGENCIA[i.urgencia]} · ${ROTULO_INCIDENCIA[i.tipo]}: ${i.descripcion}`, fontSize: 9, margin: [0, 0, 0, 3] })));
  }
  const v = o.verificacion;
  contenido.push({ text: "", pageBreak: "before" }, etq("Verificación"), sep([0, 0, 0, 10]),
    { text: v.integro ? `Integridad comprobada contra el libro y contra ${v.lecturas_verificadas} lecturas · huella ${huellaCorta(v.hash)}` : `No coincide con el libro (${(v.motivos ?? []).join(", ")})`, fontSize: 10, color: v.integro ? "#0F7B55" : "#B91C1C", bold: true, margin: [0, 0, 0, 8] },
    { text: "Huella SHA-256 del informe", fontSize: 7.5, color: GRIS }, { text: v.hash, fontSize: 7.5, margin: [0, 0, 0, 6] },
    { text: `Anotada en el libro inalterable del cliente (registro nº ${v.ancla_seq}${v.ancla_fecha ? `, ${fechaHora(v.ancla_fecha)}` : ""}). Cada lectura citada lleva su propia huella y su método con su grado de garantía: 4 placa NFC firmada, 3 QR dinámico, 2 QR impreso, 1 manual con foto; más uno si la posición cae dentro de la zona del punto.`, fontSize: 8, color: GRIS });
  if (o.urlVerificacion) contenido.push({ qr: o.urlVerificacion, fit: 90, margin: [0, 10, 0, 0] }, { text: o.urlVerificacion, fontSize: 8, color });
  return {
    pageSize: "A4", pageMargins: [40, 40, 40, 55],
    info: { title: o.titulo, author: c.empresa.nombre, creator: "Kanten Ops", producer: "pdfmake", creationDate: new Date(c.generado_en) },
    defaultStyle: { font: "Roboto", fontSize: 10, color: TINTA },
    footer: (pagina: number, total: number) => ({ columns: [{ text: `Generado por Kanten Ops · ${fechaCorta(c.generado_en)}`, fontSize: 7.5, color: GRIS }, { text: `Página ${pagina} / ${total}`, fontSize: 7.5, color: GRIS, alignment: "right" }], margin: [40, 18, 40, 0] }),
    content: contenido,
  };
}

/** Etiquetas imprimibles de los puntos: QR, código, nombre y método, dos por fila. */
export function docEtiquetasPuntos(puntos: { codigo: string; nombre: string; qr: string; metodo: string; sede?: string }[], empresa: string): DefPdf {
  const celda = (p: (typeof puntos)[number] | undefined): Nodo => p ? {
    table: { widths: [86, "*"], body: [[{ qr: p.qr, fit: 82, margin: [2, 2, 2, 2] }, { stack: [{ text: p.codigo, bold: true, fontSize: 14 }, { text: p.nombre, fontSize: 9, margin: [0, 2, 0, 0] }, { text: p.sede ?? "", fontSize: 7.5, color: GRIS }, { text: `Punto de ronda · ${p.metodo}`, fontSize: 7, color: GRIS, margin: [0, 6, 0, 0] }, { text: empresa, fontSize: 6.5, color: GRIS, margin: [0, 2, 0, 0] }], margin: [4, 6, 2, 2] }]] },
    layout: { hLineColor: () => "#9CA3AF", vLineColor: () => "#9CA3AF", hLineWidth: () => 0.6, vLineWidth: () => 0.6 },
  } : { text: "" };
  const filas: Nodo[] = [];
  for (let k = 0; k < puntos.length; k += 2) filas.push({ columns: [celda(puntos[k]), celda(puntos[k + 1])], columnGap: 12, margin: [0, 0, 0, 10], unbreakable: true });
  return { pageSize: "A4", pageMargins: [36, 36, 36, 36], info: { title: "Etiquetas de puntos de ronda", creator: "Kanten Ops", producer: "pdfmake" }, defaultStyle: { font: "Roboto" }, content: filas };
}
