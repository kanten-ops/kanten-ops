// Exportación del informe de rentabilidad: Excel con el motor común src/lib/xlsx.ts (sin dependencias) y PDF con pdfmake
// (MIT, bpampuch/pdfmake; ya lo usan la hoja de horas y los informes de rondas). Lo que se exporta es lo que el servidor devolvió: si
// quien exporta no tiene permiso de importes, el archivo no los lleva.
import { escribirXlsx, type Celda, type HojaXlsx, type OpcionesHoja } from "../lib/xlsx.ts";
import { agrupar, dinero, horasTxt, pctTxt, ROTULO_ALERTA, totales, ventasPorMes, mesTxt } from "./calculo.ts";
import type { InformeHoras } from "./tipos.ts";

type DefPdf = Record<string, unknown>;
type Nodo = Record<string, unknown> | string;
const GRIS = "#6B7280";
const TINTA = "#111827";
const LINEA = "#D9DEE5";

const nombreSede = (sedes: Record<string, string>, id: string | null) => (id ? sedes[id] ?? "" : "");

export function hojasRentabilidad(inf: InformeHoras, sedes: Record<string, string> = {}): (HojaXlsx & OpcionesHoja)[] {
  const din = inf.permisos.margen;
  const t = totales(inf.servicios, din);
  const cab = (c: string[]) => c;
  const resumen: Celda[][] = [
    ["Concepto", "Valor"], ["Periodo", `${inf.periodo.desde} a ${inf.periodo.hasta}`], ["Moneda", inf.moneda],
    ["Base de las horas", inf.base_horas === "fichajes" ? "Fichajes" : inf.base_horas === "turnos" ? "Turnos terminados" : "Fichajes o, si no hay, turnos terminados"],
    ["Horas contratadas", t.horas_contratadas], ["Horas planificadas", t.horas_planificadas], ["Horas trabajadas", t.horas_trabajadas],
  ];
  if (din) resumen.push(["Coste de personal", t.coste ?? 0], ["Ingreso por tarifa", t.ingreso ?? 0], ["Margen", t.margen ?? 0], ["Margen (%)", t.margen_pct ?? null],
    ["Facturado cargado", t.facturado ?? null], ["Coste sobre ventas (%)", t.coste_sobre_ventas_pct ?? null]);
  const filasServ: Celda[][] = [cab(["Cliente", "Servicio", "Sede", "Horas contratadas", "Contratadas a la fecha", "Horas planificadas", "Horas trabajadas", "Desviación (%)", "Umbral (%)", "Alerta",
    ...(din ? ["Coste", "Ingreso", "Margen", "Margen (%)", "Facturado", "Coste sobre ventas (%)", "Horas sin coste"] : [])])];
  for (const s of inf.servicios) {
    filasServ.push([s.cliente ?? "", s.servicio ?? "Sin imputar", s.sede ?? "", s.horas_contratadas, s.horas_contratadas_a_fecha, s.horas_planificadas, s.horas_trabajadas,
      s.desviacion_pct, s.umbral_pct, ROTULO_ALERTA[s.alerta],
      ...(din ? [s.coste ?? 0, s.ingreso ?? 0, s.margen ?? 0, s.margen_pct ?? null, s.facturado ?? null, s.coste_sobre_ventas_pct ?? null, s.horas_sin_coste ?? 0] : [])]);
  }
  const grupo = (por: "cliente" | "sede"): Celda[][] => {
    const filas: Celda[][] = [[por === "cliente" ? "Cliente" : "Sede", "Servicios", "Horas contratadas", "Horas planificadas", "Horas trabajadas", "Desviación (%)", "Alerta",
      ...(din ? ["Coste", "Ingreso", "Margen", "Margen (%)", "Facturado"] : [])]];
    for (const g of agrupar(inf.servicios, por, din)) {
      filas.push([g.titulo, g.servicios, g.horas_contratadas, g.horas_planificadas, g.horas_trabajadas, g.desviacion_pct, ROTULO_ALERTA[g.alerta],
        ...(din ? [g.coste ?? 0, g.ingreso ?? 0, g.margen ?? 0, g.margen_pct ?? null, g.facturado ?? null] : [])]);
    }
    return filas;
  };
  const nombreServ = new Map(inf.servicios.map((s) => [s.servicio_id, s.servicio ?? "Sin imputar"]));
  const meses: Celda[][] = [["Mes", "Servicio", "Sede", "Horas contratadas", "Horas planificadas", "Horas trabajadas", ...(din ? ["Coste", "Ingreso", "Margen", "Facturado"] : [])]];
  for (const m of inf.meses) {
    meses.push([m.mes.slice(0, 7), nombreServ.get(m.servicio_id) ?? "Sin imputar", nombreSede(sedes, m.sede_id), m.horas_contratadas, m.horas_planificadas, m.horas_trabajadas,
      ...(din ? [m.coste ?? 0, m.ingreso ?? 0, m.margen ?? 0, m.facturado ?? null] : [])]);
  }
  const salida: (HojaXlsx & OpcionesHoja)[] = [
    { nombre: "Resumen", filas: resumen, anchos: [34, 40], cabeceras: [1], congelar: 1 },
    { nombre: "Servicios", filas: filasServ, anchos: [26, 30, 20, 12, 12, 12, 12, 12, 10, 20, 12, 12, 12, 10, 12, 12, 12], cabeceras: [1], congelar: 1 },
    { nombre: "Por cliente", filas: grupo("cliente"), anchos: [30, 10, 12, 12, 12, 12, 20, 12, 12, 12, 10, 12], cabeceras: [1], congelar: 1 },
    { nombre: "Por sede", filas: grupo("sede"), anchos: [30, 10, 12, 12, 12, 12, 20, 12, 12, 12, 10, 12], cabeceras: [1], congelar: 1 },
    { nombre: "Por mes", filas: meses, anchos: [10, 30, 20, 12, 12, 12, 12, 12, 12, 12], cabeceras: [1], congelar: 1 },
  ];
  if (din) {
    const v: Celda[][] = [["Mes", "Horas", "Coste de personal", "Ingreso por tarifa", "Facturado cargado", "Coste sobre ventas (%)", "Facturado menos coste"]];
    for (const f of ventasPorMes(inf.meses)) v.push([f.mes.slice(0, 7), f.horas, f.coste, f.ingreso, f.facturado, f.coste_sobre_ventas_pct, f.margen_facturado]);
    salida.push({ nombre: "Coste y ventas", filas: v, anchos: [10, 10, 16, 16, 16, 16, 18], cabeceras: [1], congelar: 1 });
  }
  if (inf.trabajadores) {
    const p: Celda[][] = [["Servicio", "Persona", "Horas", "Coste", "Horas sin coste"]];
    for (const x of inf.trabajadores) p.push([nombreServ.get(x.servicio_id) ?? "Sin imputar", x.nombre ?? `Ficha ${x.worker_ref.slice(0, 6)}`, x.horas, x.coste, x.horas_sin_coste]);
    salida.push({ nombre: "Por persona", filas: p, anchos: [30, 28, 10, 12, 14], cabeceras: [1], congelar: 1 });
  }
  return salida;
}

export const xlsxRentabilidad = (inf: InformeHoras, sedes: Record<string, string> = {}): Uint8Array => escribirXlsx(hojasRentabilidad(inf, sedes));

export interface OpcionesPdfRentabilidad { empresa: string; filtros: string; generado: Date }

export function docRentabilidad(inf: InformeHoras, o: OpcionesPdfRentabilidad): DefPdf {
  const din = inf.permisos.margen;
  const t = totales(inf.servicios, din);
  const m = inf.moneda;
  const etq = (x: string): Nodo => ({ text: x.toUpperCase(), fontSize: 7.5, bold: true, color: GRIS, characterSpacing: 1.2, margin: [0, 0, 0, 3] });
  const cifra = (x: string, v: string): Nodo => ({ stack: [etq(x), { text: v, fontSize: 15, bold: true }], width: "*" });
  const sep: Nodo = { canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.7, lineColor: LINEA }], margin: [0, 8, 0, 8] };
  const th = (x: string, alin = "left"): Nodo => ({ text: x, bold: true, fontSize: 7.5, color: GRIS, alignment: alin });
  const td = (x: string, alin = "left", color?: string): Nodo => ({ text: x, fontSize: 8.5, alignment: alin, ...(color ? { color } : {}) });
  const tabla = (titulo: string, por: "cliente" | "servicio" | "sede"): Nodo[] => {
    const filas = agrupar(inf.servicios, por, din);
    const cabecera: Nodo[] = [th(por === "cliente" ? "Cliente" : por === "sede" ? "Sede" : "Servicio"), th("Contrat.", "right"), th("Trabaj.", "right"), th("Desv.", "right"),
      ...(din ? [th("Coste", "right"), th("Ingreso", "right"), th("Margen", "right"), th("Margen %", "right")] : [])];
    const cuerpo: Nodo[][] = filas.map((g) => [
      { stack: [{ text: g.titulo, fontSize: 8.5 }, ...(g.subtitulo ? [{ text: g.subtitulo, fontSize: 7, color: GRIS }] : [])] },
      td(horasTxt(g.horas_contratadas), "right"), td(horasTxt(g.horas_trabajadas), "right"),
      td(g.desviacion_pct === null ? "—" : pctTxt(g.desviacion_pct), "right", g.alerta === "sobre" || g.alerta === "bajo" ? "#B45309" : undefined),
      ...(din ? [td(dinero(g.coste, m), "right"), td(dinero(g.ingreso, m), "right"), td(dinero(g.margen, m), "right", (g.margen ?? 0) < 0 ? "#B91C1C" : undefined), td(pctTxt(g.margen_pct), "right")] : []),
    ]);
    return [{ text: titulo, fontSize: 11, bold: true, margin: [0, 12, 0, 4] },
      { table: { headerRows: 1, widths: din ? ["*", 42, 42, 40, 52, 52, 52, 36] : ["*", 60, 60, 60], body: [cabecera, ...cuerpo] as never }, layout: { hLineColor: () => LINEA, vLineWidth: () => 0, hLineWidth: () => 0.5 } }];
  };
  const contenido: Nodo[] = [
    { columns: [{ text: o.empresa, bold: true, fontSize: 13, width: "*" }, { text: "Rentabilidad por cliente", fontSize: 9, bold: true, color: "#0B7A6F", alignment: "right", width: "auto" }] },
    sep,
    { text: "Horas y rentabilidad por cliente", fontSize: 19, bold: true },
    { text: `Del ${inf.periodo.desde} al ${inf.periodo.hasta}${o.filtros ? `  ·  ${o.filtros}` : ""}`, fontSize: 9, color: GRIS, margin: [0, 3, 0, 0] },
    sep,
    { columns: [cifra("Contratadas", horasTxt(t.horas_contratadas)), cifra("Planificadas", horasTxt(t.horas_planificadas)), cifra("Trabajadas", horasTxt(t.horas_trabajadas)), cifra("Desviación", pctTxt(t.desviacion_pct))], columnGap: 8 },
    ...(din ? [{ columns: [cifra("Coste de personal", dinero(t.coste, m)), cifra("Ingreso", dinero(t.ingreso, m)), cifra("Margen", dinero(t.margen, m)), cifra("Margen %", pctTxt(t.margen_pct))], columnGap: 8, margin: [0, 8, 0, 0] } as Nodo] : []),
    ...tabla("Por cliente", "cliente"), ...tabla("Por servicio", "servicio"), ...tabla("Por sede", "sede"),
  ];
  if (din) {
    const v = ventasPorMes(inf.meses);
    contenido.push({ text: "Coste de personal frente a ventas", fontSize: 11, bold: true, margin: [0, 14, 0, 4] },
      v.some((f) => f.facturado !== null)
        ? { table: { headerRows: 1, widths: ["*", 50, 70, 70, 60], body: [[th("Mes"), th("Horas", "right"), th("Coste personal", "right"), th("Facturado", "right"), th("Coste/ventas", "right")],
            ...v.map((f) => [td(mesTxt(f.mes)), td(horasTxt(f.horas), "right"), td(dinero(f.coste, m), "right"), td(dinero(f.facturado, m), "right"), td(pctTxt(f.coste_sobre_ventas_pct), "right")])] as never },
            layout: { hLineColor: () => LINEA, vLineWidth: () => 0, hLineWidth: () => 0.5 } }
        : { text: "Aún no se ha cargado el importe facturado de este periodo.", fontSize: 9, color: GRIS });
  }
  if (inf.trabajadores && inf.trabajadores.length > 0) {
    const nom = new Map(inf.servicios.map((s) => [s.servicio_id, s.servicio ?? "Sin imputar"]));
    contenido.push({ text: "Detalle por persona", fontSize: 11, bold: true, margin: [0, 14, 0, 4] },
      { table: { headerRows: 1, widths: ["*", "*", 44, 56], body: [[th("Servicio"), th("Persona"), th("Horas", "right"), th("Coste", "right")],
        ...inf.trabajadores.map((x) => [td(nom.get(x.servicio_id) ?? "Sin imputar"), td(x.nombre ?? `Ficha ${x.worker_ref.slice(0, 6)}`), td(horasTxt(x.horas), "right"), td(dinero(x.coste, m), "right")])] as never },
        layout: { hLineColor: () => LINEA, vLineWidth: () => 0, hLineWidth: () => 0.5 } });
  }
  contenido.push({ text: "Las horas salen de los fichajes del libro inalterable y de los turnos publicados, con las correcciones documentadas de la empresa. Los importes son los que la empresa cargó (coste por hora, tarifas y facturado); Kanten no los verifica.", fontSize: 7.5, color: GRIS, margin: [0, 14, 0, 0] });
  return {
    pageSize: "A4", pageMargins: [40, 40, 40, 55],
    info: { title: "Rentabilidad por cliente", author: o.empresa, creator: "Kanten Ops", producer: "pdfmake", creationDate: o.generado },
    defaultStyle: { font: "Roboto", fontSize: 10, color: TINTA },
    footer: (pagina: number, total: number) => ({ columns: [{ text: `Generado por Kanten Ops · ${o.generado.toISOString().slice(0, 10)}`, fontSize: 7.5, color: GRIS }, { text: `Página ${pagina} / ${total}`, fontSize: 7.5, color: GRIS, alignment: "right" }], margin: [40, 18, 40, 0] }),
    content: contenido,
  };
}
