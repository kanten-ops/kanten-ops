// Documentos PDF con pdfmake (MIT, bpampuch/pdfmake): informe de visita con marca de la empresa, hojas de
// almacén (entrada, salida o préstamo, incidencia y la hoja combinada), inventario y etiquetas QR.
// Las funciones doc* son puras (devuelven la definición del documento) y se prueban en Node; generarPdf
// carga pdfmake solo en el navegador, cuando hace falta, para no engordar el paquete inicial.
import { duracionTexto, fechaCorta, fechaHora, fechaLarga, hora, huellaCorta } from "./formato.ts";
import { textoQr } from "./qr.ts";
import { ROTULO_ESTADO, ROTULO_INCIDENCIA, type ActivoFila, type InformePublico, type TipoIncidencia } from "./tipos.ts";

export type DefPdf = Record<string, unknown>;
type Nodo = Record<string, unknown> | string;

const GRIS = "#6B7280";
const TINTA = "#111827";
const LINEA = "#D9DEE5";

export async function generarPdf(def: DefPdf): Promise<Blob> {
  const [{ default: pdfMake }, { default: vfs }] = await Promise.all([import("pdfmake/build/pdfmake"), import("pdfmake/build/vfs_fonts")]);
  pdfMake.addVirtualFileSystem(vfs);
  return pdfMake.createPdf(def).getBlob();
}

const SVG_OK = (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"><path d="M2 6.5 5 9.5 10 3" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SVG_NO = (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="4.2" fill="none" stroke="${c}" stroke-width="1.2"/></svg>`;
const SVG_MARCA = (c: string, letra: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="${c}"/><path d="M12 21 20 13l8 8v8h-5v-5h-6v5h-5z" fill="#fff"/><title>${letra}</title></svg>`;

const etiqueta = (t: string): Nodo => ({ text: t.toUpperCase(), fontSize: 7.5, bold: true, color: GRIS, characterSpacing: 1.2, margin: [0, 0, 0, 3] });
const separador = (m: [number, number, number, number] = [0, 6, 0, 6]): Nodo => ({ canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.7, lineColor: LINEA }], margin: m });
const encabezadoSeccion = (izq: string, der: string): Nodo => ({ columns: [{ ...(etiqueta(izq) as object), width: "*" }, { text: der, fontSize: 8, color: GRIS, alignment: "right", width: "auto" }], margin: [0, 10, 0, 6] });

// ---- Informe de visita ------------------------------------------------------------------------

export interface OpcionesInforme { urlVerificacion: string; imagenes: Record<string, string>; logo?: string | null }

export function docInforme(i: InformePublico, o: OpcionesInforme): DefPdf {
  const z = i.zona_horaria;
  const color = i.empresa.color || "#0B7A6F";
  const contacto = [i.empresa.telefono, i.empresa.web].filter(Boolean).join("  |  ");
  const logo: Nodo = o.logo ? { image: o.logo, fit: [38, 38], width: 38 } : { svg: SVG_MARCA(color, i.empresa.nombre), width: 38 };
  const dentro = i.fotos.length > 0 && i.fotos.every((f) => f.geocerca === "dentro");
  const hechas = i.tareas.filter((t) => t.hecha);
  const foto = (f: InformePublico["fotos"][number]): Nodo => {
    const img = o.imagenes[f.archivo];
    const pie = [f.geocerca === "dentro" ? "En el inmueble" : f.geocerca === "fuera" ? "Fuera del inmueble" : "Ubicación no comprobada", hora(f.hora, z)].join(" · ");
    return {
      stack: [
        { text: ` ${f.momento === "antes" ? "ANTES" : f.momento === "despues" ? "DESPUÉS" : "INCIDENCIA"} `, fontSize: 7, bold: true, color: "#fff", background: f.momento === "antes" ? "#1F2937" : f.momento === "despues" ? "#0F7B55" : "#B45309", margin: [0, 0, 0, 3] },
        img ? { image: img, fit: [245, 300] } : { text: "(foto no disponible)", color: GRIS, fontSize: 8 },
        { text: pie, fontSize: 7, color: GRIS, margin: [0, 3, 0, 0] },
      ],
      unbreakable: true,
    };
  };
  const filasFotos: Nodo[] = [];
  const principales = i.fotos.filter((f) => f.momento !== "incidencia");
  for (let k = 0; k < principales.length; k += 2) {
    filasFotos.push({ columns: [foto(principales[k]!), principales[k + 1] ? foto(principales[k + 1]!) : { text: "" }], columnGap: 14, margin: [0, 0, 0, 10] });
  }
  const tarea = (t: { texto: string; hecha: boolean }): Nodo => ({
    columns: [{ svg: t.hecha ? SVG_OK("#0F7B55") : SVG_NO("#9CA3AF"), width: 12 }, { text: t.texto, fontSize: 9.5, color: t.hecha ? TINTA : GRIS, margin: [6, 0, 0, 0] }],
    margin: [0, 0, 0, 5],
  });
  const mitad = Math.ceil(i.tareas.length / 2);
  const contenido: Nodo[] = [
    { columns: [logo, { stack: [{ text: i.empresa.nombre, bold: true, fontSize: 13, color: TINTA }, { text: contacto, fontSize: 8, color: GRIS, margin: [0, 2, 0, 0] }], margin: [10, 0, 0, 0], width: "*" },
      { table: { body: [[{ text: "Visita completada", fontSize: 8, bold: true, color: "#0F7B55", margin: [8, 3, 8, 3] }]] }, layout: { hLineWidth: () => 0, vLineWidth: () => 0, fillColor: () => "#E6F5EE" }, width: "auto" }] },
    separador([0, 10, 0, 10]),
    { text: i.inmueble.nombre, fontSize: 21, bold: true, color: TINTA },
    { text: [i.inmueble.direccion, i.cliente !== i.inmueble.nombre ? `Cliente: ${i.cliente}` : null].filter(Boolean).join("  ·  "), fontSize: 9, color: GRIS, margin: [0, 3, 0, 0] },
    separador([0, 10, 0, 8]),
    { columns: [
      { stack: [etiqueta("Fecha"), { text: fechaLarga(i.fecha, z), fontSize: 10, bold: true }] },
      { stack: [etiqueta("En obra"), { text: i.llegada && i.salida ? `${hora(i.llegada, z)} – ${hora(i.salida, z)}` : "—", fontSize: 10, bold: true }] },
      { stack: [etiqueta("Técnico"), { text: i.tecnico ?? "—", fontSize: 10, bold: true }] },
      { stack: [etiqueta("Servicio"), { text: i.servicio, fontSize: 10, bold: true }] },
    ], columnGap: 10 },
    separador([0, 8, 0, 0]),
    encabezadoSeccion("Registro fotográfico", `${i.fotos.length} ${i.fotos.length === 1 ? "foto" : "fotos"}`),
    ...(filasFotos.length ? filasFotos : [{ text: "Sin fotos.", color: GRIS, fontSize: 9 } as Nodo]),
    encabezadoSeccion("Tareas completadas", `${hechas.length} de ${i.tareas.length} tareas`),
    { columns: [{ stack: i.tareas.slice(0, mitad).map(tarea) }, { stack: i.tareas.slice(mitad).map(tarea) }], columnGap: 18 },
  ];
  if (i.mediciones.length) {
    contenido.push(encabezadoSeccion("Lecturas y mediciones", `${i.mediciones.length}`), {
      table: { widths: ["*", "auto", "auto", "auto"], body: [
        [{ text: "Lectura", bold: true, fontSize: 8, color: GRIS }, { text: "Valor", bold: true, fontSize: 8, color: GRIS }, { text: "Rango", bold: true, fontSize: 8, color: GRIS }, { text: "Resultado", bold: true, fontSize: 8, color: GRIS }],
        ...i.mediciones.map((m) => {
          const fuera = (m.min !== null && m.valor < m.min) || (m.max !== null && m.valor > m.max);
          return [{ text: m.etiqueta, fontSize: 9 }, { text: `${m.valor}${m.unidad ? ` ${m.unidad}` : ""}`, fontSize: 9, bold: true },
            { text: m.min !== null || m.max !== null ? `${m.min ?? "—"} a ${m.max ?? "—"}` : "—", fontSize: 9, color: GRIS },
            { text: fuera ? "Fuera de rango" : "En rango", fontSize: 9, color: fuera ? "#B45309" : "#0F7B55", bold: true }];
        })] },
      layout: { hLineColor: () => LINEA, vLineWidth: () => 0, hLineWidth: () => 0.5 },
    });
  }
  if (i.incidencias.length) {
    contenido.push(encabezadoSeccion("Incidencias", `${i.incidencias.length}`));
    for (const x of i.incidencias) {
      const img = x.foto ? o.imagenes[x.foto] : null;
      contenido.push({ columns: [{ text: [{ text: x.urgente ? "URGENTE  " : "", bold: true, color: "#B91C1C", fontSize: 8 }, { text: x.descripcion, fontSize: 9.5 }], width: "*" }, img ? { image: img, fit: [90, 90], width: 90 } : { text: "", width: 0 }], columnGap: 10, margin: [0, 0, 0, 8], unbreakable: true });
    }
  }
  if (i.nota_tecnico || i.nota_cliente || i.firma_cliente) {
    contenido.push(encabezadoSeccion("Notas y conformidad", ""));
    if (i.nota_tecnico) contenido.push({ text: [{ text: "Técnico: ", bold: true }, i.nota_tecnico], fontSize: 9.5, margin: [0, 0, 0, 4] });
    if (i.nota_cliente) contenido.push({ text: [{ text: "Cliente: ", bold: true }, i.nota_cliente], fontSize: 9.5, margin: [0, 0, 0, 4] });
    const firma = i.firma_cliente ? o.imagenes[i.firma_cliente.archivo] : null;
    if (firma) contenido.push({ stack: [{ image: firma, fit: [150, 60] }, { text: `Firma del cliente${i.firma_cliente?.nombre ? `: ${i.firma_cliente.nombre}` : ""}`, fontSize: 8, color: GRIS }], margin: [0, 6, 0, 0], unbreakable: true });
  }
  const v = i.verificacion;
  const lineaVer = (ok: boolean, t: string): Nodo => ({ columns: [{ svg: ok ? SVG_OK("#0F7B55") : SVG_NO("#B45309"), width: 12 }, { text: t, fontSize: 10, margin: [8, 0, 0, 0] }], margin: [0, 0, 0, 9] });
  contenido.push({ text: "", pageBreak: "before" }, etiqueta("Verificación"), separador([0, 0, 0, 12]),
    lineaVer(i.llegada !== null, i.duracion_min !== null ? `En obra ${duracionTexto(i.duracion_min)} · ${i.geocerca === "dentro" ? "llegada comprobada dentro del inmueble" : i.geocerca === "fuera" ? "llegada fuera de la zona del inmueble" : "llegada sin ubicación comprobada"}` : "Sin llegada registrada"),
    lineaVer(dentro, dentro ? "Fotos con marca de ubicación dentro del inmueble" : "Fotos sin comprobación de ubicación completa"),
    lineaVer(v.integro, v.integro ? `Integridad del documento · ${huellaCorta(v.hash)}` : `Documento alterado: no coincide con el libro (${v.motivos.join(", ")})`),
    { columns: [{ stack: [
      { text: `Verificar en ${o.urlVerificacion.replace(/^https?:\/\//, "")}`, fontSize: 9, color: color, margin: [0, 0, 0, 6] },
      { text: "Huella SHA-256 del informe", fontSize: 7.5, color: GRIS },
      { text: v.hash, fontSize: 7.5, font: "Roboto", color: TINTA, margin: [0, 0, 0, 6] },
      { text: `Anotada en el libro inalterable del cliente (registro nº ${v.ancla_seq}${v.ancla_fecha ? `, ${fechaHora(v.ancla_fecha, z)}` : ""}). Quien tenga el enlace puede comprobar que el contenido no se alteró después de cerrar la visita.`, fontSize: 8, color: GRIS },
    ] }, { qr: o.urlVerificacion, fit: 90, width: 90, alignment: "right" }], columnGap: 20, margin: [0, 6, 0, 0] });
  return {
    pageSize: "A4", pageMargins: [40, 40, 40, 55],
    info: { title: `Informe de visita – ${i.inmueble.nombre}`, author: i.empresa.nombre, creator: "Kanten Ops", producer: "pdfmake", creationDate: new Date(i.generado_en) },
    defaultStyle: { font: "Roboto", fontSize: 10, color: TINTA },
    footer: (pagina: number, total: number) => ({ columns: [{ text: `Generado por Kanten Ops · ${fechaCorta(i.generado_en, z)}`, fontSize: 7.5, color: GRIS }, { text: `Página ${pagina} / ${total}`, fontSize: 7.5, color: GRIS, alignment: "right" }], margin: [40, 18, 40, 0] }),
    content: contenido,
  };
}

// ---- Hojas de almacén --------------------------------------------------------------------------

export interface DatosHoja {
  empresa: string; sede: string; fecha?: string; hora?: string; elemento?: string; codigo?: string; marca?: string; cantidad?: string; serie?: string;
  estado?: string; ubicacion?: string; entrega?: string; recibe?: string; autoriza?: string; destino?: string; prevista?: string;
  devolucion?: { fecha?: string; hora?: string; estado?: string; observaciones?: string };
  incidencia?: { tipo?: TipoIncidencia; descripcion?: string; detectada?: string; lugar?: string; urgente?: boolean; accion?: string; reporta?: string };
  observaciones?: string; firmas?: { entrega?: string; recibe?: string; reporta?: string; acuse?: string }; huella?: string;
}

const campo = (t: string, v?: string, ancho: number | string = "*"): Nodo => ({
  width: ancho,
  stack: [{ text: t, fontSize: 7.5, color: GRIS }, { text: v && v.length ? v : " ", fontSize: 10.5, margin: [0, 1, 0, 0] }, { canvas: [{ type: "line", x1: 0, y1: 2, x2: 240, y2: 2, lineWidth: 0.6, lineColor: "#9CA3AF" }] }],
  margin: [0, 0, 0, 8],
});
const fila = (...c: Nodo[]): Nodo => ({ columns: c, columnGap: 18 });
const casillas = (opciones: string[], marcada?: string): Nodo => ({ text: opciones.map((o) => `${marcada === o ? "[X]" : "[  ]"} ${o}     `).join(""), fontSize: 9.5, margin: [0, 0, 0, 8] });
const firma = (t: string, imagen?: string): Nodo => ({
  width: "*", stack: [imagen ? { image: imagen, fit: [170, 54], margin: [0, 0, 0, 0] } : { text: " ", fontSize: 28 }, { canvas: [{ type: "line", x1: 0, y1: 0, x2: 230, y2: 0, lineWidth: 0.8 }] },
    { text: t, fontSize: 8.5, bold: true, margin: [0, 3, 0, 0] }, { text: "Nombre y fecha", fontSize: 7.5, color: GRIS }],
});
const titulo = (t: string, sub: string): Nodo => ({ stack: [{ text: t, fontSize: 15, bold: true, color: "#0B4F48" }, { text: sub, fontSize: 8.5, color: GRIS, margin: [0, 2, 0, 10] }] });
const base = (titulo_: string, cont: Nodo[], pie: string, huella?: string): DefPdf => ({
  pageSize: "A4", pageMargins: [40, 40, 40, 50], info: { title: titulo_, creator: "Kanten Ops", producer: "pdfmake" },
  defaultStyle: { font: "Roboto", fontSize: 10, color: TINTA }, content: cont,
  footer: { columns: [{ text: pie, fontSize: 7.5, color: GRIS }, { text: huella ? `Huella ${huellaCorta(huella)}` : "", fontSize: 7.5, color: GRIS, alignment: "right" }], margin: [40, 16, 40, 0] },
});
const cab = (d: DatosHoja, t: string): Nodo => titulo(t, `${d.empresa} · ${d.sede}`);
const ESTADOS3 = ["Bueno", "Regular", "Malo / Avería"];

export function docHojaEntrada(d: DatosHoja): DefPdf {
  return base("Hoja de entrada de herramienta o equipo", [
    cab(d, "ENTRADA DE HERRAMIENTA O EQUIPO — ALTA / COMPRA / DEVOLUCIÓN"),
    { text: "Usar esta hoja cada vez que llegue un elemento nuevo, se compre algo o se devuelva un préstamo.", fontSize: 8.5, color: GRIS, margin: [0, 0, 0, 12] },
    fila(campo("Fecha de entrada", d.fecha), campo("Hora", d.hora, 120)),
    campo("Nombre del elemento / equipo", d.elemento),
    fila(campo("Marca", d.marca), campo("Modelo / Ref. · Código", [d.serie, d.codigo].filter(Boolean).join(" · "))),
    fila(campo("Cantidad", d.cantidad, 120), campo("Número de serie / ID (si tiene)", d.serie)),
    { text: "Estado al llegar", fontSize: 7.5, color: GRIS }, casillas(ESTADOS3, d.estado),
    campo("Ubicación en almacén", d.ubicacion),
    fila(campo("Quién lo entrega", d.entrega), campo("Quién lo recibe", d.recibe)),
    campo("Autorizado por", d.autoriza),
    { columns: [firma("Firma del trabajador que recibe", d.firmas?.recibe), firma("Firma de quien entrega / responsable", d.firmas?.entrega)], columnGap: 24, margin: [0, 14, 0, 14] },
    campo("Observaciones adicionales", d.observaciones),
  ], "Entregar esta hoja firmada al responsable el mismo día. · Hoja 2 de 4 — solo entrada", d.huella);
}

export function docHojaSalida(d: DatosHoja): DefPdf {
  const dv = d.devolucion ?? {};
  return base("Hoja de salida o préstamo", [
    cab(d, "SALIDA / PRÉSTAMO DE HERRAMIENTA O EQUIPO"),
    { text: "Usar esta hoja cada vez que salga algo del almacén, aunque sea por unas horas.", fontSize: 8.5, color: GRIS, margin: [0, 0, 0, 12] },
    fila(campo("Fecha de salida", d.fecha), campo("Hora", d.hora, 120)),
    campo("Nombre del elemento / equipo", [d.codigo, d.elemento].filter(Boolean).join(" · ")),
    fila(campo("Cantidad", d.cantidad, 120), campo("Estado al salir", d.estado)),
    campo("Quién se lo lleva", d.recibe),
    campo("Destino / Para qué comunidad o tarea", d.destino),
    fila(campo("Autorizado por", d.autoriza), campo("Fecha prevista de devolución", d.prevista)),
    { text: "DEVOLUCIÓN (rellenar cuando regrese el elemento)", fontSize: 9, bold: true, color: "#0B4F48", margin: [0, 8, 0, 8] },
    fila(campo("Fecha de devolución real", dv.fecha), campo("Hora", dv.hora, 120)),
    { text: "Estado al devolver", fontSize: 7.5, color: GRIS }, casillas(["Bueno", "Regular", "Malo / Dañado", "Pérdida"], dv.estado),
    campo("Observaciones al devolver", dv.observaciones),
    { columns: [firma("Firma de quien se lo lleva", d.firmas?.recibe), firma("Firma al devolver / responsable", d.firmas?.entrega)], columnGap: 24, margin: [0, 12, 0, 0] },
  ], "Entregar esta hoja firmada al responsable el mismo día. · Hoja 3 de 4 — solo salida / préstamo", d.huella);
}

export function docHojaIncidencia(d: DatosHoja): DefPdf {
  const inc = d.incidencia ?? {};
  const tipos = Object.entries(ROTULO_INCIDENCIA) as [TipoIncidencia, string][];
  return base("Parte de avería, daño o pérdida", [
    cab(d, "AVERÍA / DAÑO / PÉRDIDA — PARTE DE INCIDENCIA"),
    { text: "Rellenar siempre que algo se estropee, se rompa o no aparezca. No esperar al día siguiente.", fontSize: 8.5, color: GRIS, margin: [0, 0, 0, 12] },
    fila(campo("Fecha", d.fecha), campo("Hora", d.hora, 120)),
    campo("Elemento afectado (nombre completo)", [d.codigo, d.elemento].filter(Boolean).join(" · ")),
    campo("Marca / modelo (si se conoce)", d.marca),
    { text: "Tipo de incidencia", fontSize: 7.5, color: GRIS, margin: [0, 0, 0, 3] },
    ...tipos.map(([k, t]): Nodo => ({ text: `${inc.tipo === k ? "[X]" : "[  ]"} ${t}`, fontSize: 9.5, margin: [0, 0, 0, 2] })),
    { text: " ", fontSize: 4 },
    campo("¿Qué ocurrió exactamente?", inc.descripcion),
    fila(campo("¿Cuándo se detectó?", inc.detectada), campo("¿Dónde ocurrió?", inc.lugar)),
    { text: "¿Requiere acción urgente?", fontSize: 7.5, color: GRIS }, casillas(["Sí — notificar hoy mismo", "No — puede esperar"], inc.urgente === undefined ? undefined : inc.urgente ? "Sí — notificar hoy mismo" : "No — puede esperar"),
    campo("Acción sugerida / solicitada", inc.accion),
    { columns: [firma("Firma del trabajador que reporta", d.firmas?.reporta), firma("Firma del responsable (acuse de recibo)", d.firmas?.acuse)], columnGap: 24, margin: [0, 10, 0, 0] },
  ], "Este parte tiene validez como registro interno. Entregar firmado al responsable el mismo día. · Hoja 4 de 4", d.huella);
}

/** Hoja combinada de una sola página: las tres secciones (entrada, salida y avería) para imprimir y rellenar a mano. */
export function docHojaCombinada(d: DatosHoja): DefPdf {
  const seccion = (t: string): Nodo => ({ text: t, fontSize: 10, bold: true, color: "#0B4F48", margin: [0, 10, 0, 6] });
  return base("Hoja de movimientos de almacén", [
    titulo("HOJA DE MOVIMIENTOS DE ALMACÉN — REGISTRO MANUAL", `${d.empresa} · ${d.sede}`),
    { text: "Rellenar a bolígrafo. Un movimiento por hoja. Entregar al responsable el mismo día.", fontSize: 8.5, color: GRIS },
    seccion("A. ENTRADA DE HERRAMIENTA O EQUIPO (alta / compra / devolución recibida)"),
    fila(campo("Fecha"), campo("Recibido por")), campo("Descripción del elemento"), fila(campo("Marca / modelo"), campo("Cantidad", undefined, 90)),
    casillas(["Bueno", "Regular", "Malo / Avería"]), fila(campo("Quién lo entrega"), campo("Autorizado por")),
    seccion("B. SALIDA / PRÉSTAMO (herramienta que sale del almacén)"),
    fila(campo("Fecha"), campo("Devolver antes de")), campo("Descripción del elemento"), fila(campo("Quién se lo lleva"), campo("Destino / comunidad")),
    fila(campo("Autorizado por"), campo("Estado al salir")), casillas(["Bueno", "Regular", "Malo / Dañado", "Pendiente de revisar"]),
    seccion("C. AVERÍA / DAÑO / PÉRDIDA / INCIDENCIA"),
    fila(campo("Fecha"), campo("Reportado por")), campo("Elemento afectado"), campo("¿Qué pasó? (describir brevemente)"),
    casillas(["Avería", "Daño", "Pérdida", "Otro"]), campo("Acción solicitada"),
    { columns: [firma("Firma del trabajador"), firma("Firma del responsable (acuse)")], columnGap: 24, margin: [0, 8, 0, 0] },
  ], "Hoja 1 de 4 — combinada");
}

// ---- Inventario y etiquetas --------------------------------------------------------------------

export function docInventario(o: { empresa: string; sede: string; fecha: Date; activos: ActivoFila[] }): DefPdf {
  const f = fechaCorta(o.fecha.toISOString());
  return {
    pageSize: "A4", pageOrientation: "landscape", pageMargins: [30, 34, 30, 40], info: { title: `Inventario ${o.sede}`, creator: "Kanten Ops", producer: "pdfmake" },
    defaultStyle: { font: "Roboto", fontSize: 8.5, color: TINTA },
    footer: (p: number, t: number) => ({ columns: [{ text: `${o.empresa} · ${o.sede} · ${f}`, fontSize: 7.5, color: GRIS }, { text: `Página ${p} / ${t}`, fontSize: 7.5, color: GRIS, alignment: "right" }], margin: [30, 14, 30, 0] }),
    content: [
      { text: "INVENTARIO DE HERRAMIENTAS Y EQUIPOS", fontSize: 15, bold: true, color: "#0B4F48" }, { text: `${o.empresa} · ${o.sede} · ${f}`, fontSize: 9, color: GRIS, margin: [0, 2, 0, 10] },
      { table: { headerRows: 1, widths: [52, 70, "*", 80, 50, 32, 32, 86], body: [
        ["Código", "Categoría", "Descripción", "Marca / modelo", "Estado", "Cant.", "Fuera", "Ubicación"].map((t) => ({ text: t, bold: true, fontSize: 8, color: "#0B4F48", fillColor: "#E6F2F0" })),
        ...o.activos.map((a) => [a.codigo, a.categoria ?? "", a.nombre, [a.marca, a.modelo].filter(Boolean).join(" "), ROTULO_ESTADO[a.estado], String(a.cantidad), a.fuera ? String(a.fuera) : "", a.ubicacion ?? ""]),
      ] }, layout: { hLineColor: () => LINEA, vLineWidth: () => 0, hLineWidth: () => 0.5 } },
      { text: `${o.activos.length} referencias · Estados: bueno, regular, avería, dañado, mantenimiento, perdido, baja.`, fontSize: 8, color: GRIS, margin: [0, 8, 0, 0] },
    ],
  };
}

/** Pliego de etiquetas: 3 columnas x 8 filas con QR, código y nombre. */
export function docEtiquetas(activos: Pick<ActivoFila, "codigo" | "nombre" | "ubicacion">[], origen: string, empresa: string): DefPdf {
  const celda = (a: (typeof activos)[number] | undefined): Nodo => a ? {
    table: { widths: [64, "*"], body: [[{ qr: textoQr(a.codigo, origen), fit: 60, margin: [2, 2, 2, 2] }, { stack: [{ text: a.codigo, bold: true, fontSize: 11 }, { text: a.nombre, fontSize: 8, margin: [0, 2, 0, 0] }, { text: a.ubicacion ?? "", fontSize: 7, color: GRIS }, { text: empresa, fontSize: 6.5, color: GRIS, margin: [0, 4, 0, 0] }], margin: [2, 4, 2, 2] }]] },
    layout: { hLineColor: () => "#9CA3AF", vLineColor: () => "#9CA3AF", hLineWidth: () => 0.5, vLineWidth: () => 0.5 },
  } : { text: "" };
  const filas: Nodo[] = [];
  for (let k = 0; k < activos.length; k += 2) filas.push({ columns: [celda(activos[k]), celda(activos[k + 1])], columnGap: 10, margin: [0, 0, 0, 8], unbreakable: true });
  return { pageSize: "A4", pageMargins: [36, 36, 36, 36], info: { title: "Etiquetas QR", creator: "Kanten Ops", producer: "pdfmake" }, defaultStyle: { font: "Roboto" }, content: filas };
}
