// Pruebas de la segunda entrega: calendarios oficiales, extracción de texto de contratos, PDF de los documentos
// y del finiquito, y finiquito como informe exportable. Datos sintéticos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { aniosDisponibles, calendarioDe, COMUNIDADES, nombreComunidad } from "./calendarios.ts";
import { definicionJustificante, definicionTexto } from "./documento-pdf.ts";
import { extraerTexto, formatoDe, marcadoresDe, textoDeDocx, textoDeOdt } from "./extraer-texto.ts";
import { aCsv, construirTabla } from "./exportar.ts";
import { definicionFiniquito, informeDeFiniquito, textoCantidad } from "./finiquito.ts";
import { base64ABytes, bytesABase64 } from "./pdf-base.ts";
import type { DocumentoCompleto, FiniquitoCompleto, PerfilExport } from "./tipos.ts";

test("calendarios: diecinueve comunidades y fuente del BOE en cada año", () => {
  assert.equal(COMUNIDADES.length, 19);
  assert.deepEqual(aniosDisponibles(), [2026, 2027]);
  for (const anio of aniosDisponibles()) {
    const md = calendarioDe(anio, "ES-MD");
    assert.ok(md);
    assert.match(md.calendario.fuente.id, /^BOE-A-\d{4}-\d+$/);
    assert.match(md.calendario.fuente.cita, /Basado en datos de la Agencia Estatal Boletín Oficial del Estado/);
    for (const f of md.festivos) assert.equal(f.fecha.slice(0, 4), String(anio));
    // Las fiestas nacionales no sustituibles están en todas las comunidades. En 2026 el 1 de noviembre y el 6 de
    // diciembre caen en domingo y la resolución no las lista; en 2027 caen en lunes y en jueves.
    const nacionales = anio === 2026 ? ["01-01", "05-01", "10-12", "12-08", "12-25"] : ["01-01", "05-01", "10-12", "11-01", "12-06", "12-08", "12-25"];
    for (const c of COMUNIDADES) {
      const fechas = new Set(calendarioDe(anio, c.codigo)!.festivos.map((f) => f.fecha.slice(5)));
      for (const d of nacionales) assert.ok(fechas.has(d), `${c.nombre} ${anio} sin ${d}`);
    }
  }
});

test("calendarios: lo propio de cada comunidad sale de su columna", () => {
  const and = calendarioDe(2027, "ES-AN")!.festivos.find((f) => f.nombre === "Día de Andalucía");
  assert.equal(and?.fecha, "2027-03-01");
  assert.equal(and?.ambito, "autonomico");
  assert.equal(calendarioDe(2027, "ES-MD")!.festivos.some((f) => f.nombre === "Día de Andalucía"), false);
  assert.equal(calendarioDe(2027, "ES-CT")!.festivos.some((f) => f.nombre === "Fiesta Nacional de Cataluña" && f.fecha === "2027-09-11"), true);
  assert.equal(calendarioDe(2027, "ES-XX"), null);
  assert.equal(calendarioDe(2030, "ES-MD"), null);
  assert.equal(nombreComunidad("ES-VC"), "Comunitat Valenciana");
  assert.equal(nombreComunidad(null), "Sin comunidad");
});

test("calendarios: las notas de Canarias y Cataluña acompañan a su comunidad", () => {
  assert.ok(calendarioDe(2027, "ES-CN")!.notas.some((n) => n.includes("islas")));
  assert.ok(calendarioDe(2027, "ES-CT")!.notas.some((n) => n.includes("Arán")));
  assert.deepEqual(calendarioDe(2027, "ES-MD")!.notas, []);
});

const XML_DOCX = `<?xml version="1.0"?><w:document><w:body><w:p><w:r><w:t>CONTRATO DE TRABAJO</w:t></w:r></w:p>
<w:p><w:r><w:t xml:space="preserve">Entre {{empresa}} y </w:t></w:r><w:r><w:t>{{nombre}}</w:t></w:r><w:r><w:tab/><w:t>S&amp;P</w:t></w:r></w:p>
<w:p><w:r><w:t>Línea uno</w:t></w:r><w:r><w:br/><w:t>Línea dos &#233;</w:t></w:r></w:p></w:body></w:document>`;

test("texto de Word: párrafos, tabulaciones, saltos y entidades", () => {
  const t = textoDeDocx(XML_DOCX);
  assert.match(t, /CONTRATO DE TRABAJO\n/);
  assert.match(t, /Entre \{\{empresa\}\} y \{\{nombre\}\}\tS&P\n/);
  assert.match(t, /Línea uno\nLínea dos é/);
});

test("texto de OpenDocument: párrafos, espacios y tabulaciones", () => {
  const t = textoDeOdt(`<office:text><text:h>TITULO</text:h><text:p>Hola<text:s text:c="3"/>{{nombre}}<text:tab/>fin<text:line-break/>otra</text:p></office:text>`);
  assert.equal(t, "TITULO\nHola   {{nombre}}\tfin\notra\n");
});

test("extraer texto: txt, docx, odt y pdf con texto", async () => {
  assert.equal(formatoDe("Contrato.DOCX"), "docx");
  assert.equal(formatoDe("a.xlsx"), null);
  const enc = new TextEncoder();
  const txt = await extraerTexto("c.txt", enc.encode("Hola {{nombre}}\r\n\r\n\r\n\r\nAdiós"));
  assert.equal(txt.texto, "Hola {{nombre}}\n\nAdiós");
  const { default: JSZip } = await import("jszip");
  const z = new JSZip(); z.file("word/document.xml", XML_DOCX);
  const docx = await extraerTexto("c.docx", await z.generateAsync({ type: "uint8array" }));
  assert.equal(docx.formato, "docx");
  assert.deepEqual(marcadoresDe(docx.texto), ["empresa", "nombre"]);
  assert.ok(docx.avisos.length > 0);
  const o = new JSZip(); o.file("content.xml", "<text:p>Contrato {{sede}}</text:p>");
  assert.equal((await extraerTexto("c.odt", await o.generateAsync({ type: "uint8array" }))).texto, "Contrato {{sede}}");
  const vacio = new JSZip(); vacio.file("otra.xml", "x");
  await assert.rejects(extraerTexto("c.docx", await vacio.generateAsync({ type: "uint8array" })), /falta su contenido/);
  await assert.rejects(extraerTexto("c.exe", new Uint8Array(4)), /Formato no admitido/);
  const flujo = "BT /F1 12 Tf 20 100 Td (Contrato de {{nombre}} con sede {{sede}}) Tj ET";
  const pdf = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length ${flujo.length}>>stream\n${flujo}\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R/Size 6>>\n%%EOF`;
  const p = await extraerTexto("c.pdf", enc.encode(pdf));
  assert.equal(p.formato, "pdf");
  assert.match(p.texto, /Contrato de \{\{nombre\}\} con sede \{\{sede\}\}/);
  assert.deepEqual(marcadoresDe(p.texto), ["nombre", "sede"]);
});

test("marcadores: solo minúsculas, cifras y guion bajo, sin repetidos y ordenados", () => {
  assert.deepEqual(marcadoresDe("{{b}} {{a}} {{b}} {{Mal}} {{con espacio}} {{x_1}}"), ["a", "b", "x_1"]);
});

test("base64 de bytes de ida y vuelta", () => {
  const b = new Uint8Array(70000).map((_, i) => i % 251);
  assert.deepEqual(base64ABytes(bytesABase64(b)), b);
});

const doc: DocumentoCompleto = {
  id: "d1", worker_ref: "w1", sede_id: null, tipo: "contrato", titulo: "Contrato indefinido", periodo_desde: null, periodo_hasta: null,
  archivo_nombre: "c.pdf", estado: "firmado", motivo: null, requiere_firma: true, publicado_en: "2026-12-01T10:00:00Z", visto_en: null,
  firmado_en: "2026-12-02T10:00:00Z", huella: "a".repeat(64), es_trabajador: true, es_firmante: false, nombre_persona: "Ana Prueba",
  empresa: "Empresa simulada", pdf_base64: "",
  firmantes: [
    { id: "f1", orden: 1, rol: "trabajador", estado: "firmado", motivo: null, nombre: "Ana Prueba", soy_yo: true, firmado_en: "2026-12-01T12:00:00Z",
      declaracion: "Estoy de acuerdo", hash_prev: "a".repeat(64), hash_firma: "b".repeat(64), firma_sha256: "c".repeat(64), firma_png_base64: "iVBOR", sello: { auditoria_seq: 7, hash: "d".repeat(64), en: "2026-12-01T12:00:00Z" }, turno: false },
    { id: "f2", orden: 2, rol: "empresa", estado: "firmado", motivo: null, nombre: "Representante", soy_yo: false, firmado_en: "2026-12-02T10:00:00Z",
      declaracion: "De acuerdo", hash_prev: "b".repeat(64), hash_firma: "e".repeat(64), firma_sha256: "f".repeat(64), firma_png_base64: "iVBOR", sello: { auditoria_seq: 9, hash: "1".repeat(64), en: "2026-12-02T10:00:00Z" }, turno: false },
  ],
  eventos: [],
};

test("justificante de firmas: orden, sellos y huellas encadenadas en el PDF", () => {
  const d = JSON.stringify(definicionJustificante(doc));
  assert.match(d, /Justificante de firmas/);
  assert.match(d, /FIRMADO POR TODAS LAS PARTES/);
  assert.match(d, /n\.º 7/);
  assert.match(d, /n\.º 9/);
  assert.ok(d.includes("b".repeat(64)) && d.includes("e".repeat(64)));
  assert.ok(d.indexOf("1. Persona") < d.indexOf("2. Empresa"));
  const pend = JSON.stringify(definicionJustificante({ ...doc, estado: "pendiente_firma", firmantes: [{ ...doc.firmantes[0]!, estado: "pendiente", firma_png_base64: null, sello: null, firmado_en: null }] }));
  assert.match(pend, /PENDIENTE_FIRMA/);
  assert.doesNotMatch(pend, /data:image/);
});

test("documento desde plantilla: el primer renglón y los de mayúsculas son títulos", () => {
  const def = definicionTexto({ titulo: "Contrato", empresa: "Empresa", texto: "CONTRATO DE TRABAJO\n\nCláusula primera. Texto normal.\nCLÁUSULA SEGUNDA" }) as { content: { text: string; bold?: boolean }[] };
  assert.equal(def.content[0]!.bold, true);
  assert.equal(def.content[2]!.bold, undefined);
  assert.equal(def.content[3]!.bold, true);
});

const fin: FiniquitoCompleto = {
  id: "fi1", worker_ref: "w1", fecha_baja: "2026-11-10", desde: "2026-11-01", hasta: "2026-11-10", motivo: "Fin de contrato", cerrado_en: "2026-11-11T09:00:00Z",
  hash: "9".repeat(64), auditoria_seq: 12, anulado: false, empresa: "Empresa simulada",
  snapshot: {
    version: 1,
    trabajador: { worker_ref: "w1", sede_id: null, estado: "activo", nombre: "Ana Prueba", codigo_empleado: "E-100", centro_coste: "CC-1", sede: "Sede A1" },
    fecha_baja: "2026-11-10", desde: "2026-11-01", hasta: "2026-11-10",
    variables: {
      version: 1, desde: "2026-11-01", hasta: "2026-11-10", ficha: { codigo_empleado: "E-100", centro_coste: "CC-1", tipo_jornada: "horas" },
      minutos: { trabajados: 480, ordinarios: 360, extra: 120, nocturnos: 0, festivos: 0, extra_pagar: 0, extra_recuperar: 0 },
      dias_trabajados: 1, retraso_min: 0, descuento_retraso_min: 0, salida_anticipada_min: 0, descuento_salida_min: 0, turnos_sin_fichaje: 0,
      ausencias: {}, plus: {}, recargos: {}, recargo_pct: { nocturno: 0, festivo: 0, extra: 0 }, minutos_equivalentes_recargo: 0,
    },
    saldos: { vacaciones: 22, asuntos_propios: 0, permiso_retribuido: 0, bolsa_min: 120 },
    conceptos: [
      { sentido: "a_favor", codigo: "vacaciones_pendientes", descripcion: "Vacaciones no disfrutadas", cantidad: 22, unidad: "dias", importe_eur: null, automatico: true },
      { sentido: "a_favor", codigo: "liquidacion", descripcion: "Liquidación pendiente", cantidad: 1, unidad: "eur", importe_eur: 350.25, automatico: false },
      { sentido: "a_cargo", codigo: "anticipo", descripcion: "Anticipo a cuenta", cantidad: 1, unidad: "eur", importe_eur: 100, automatico: false },
    ],
    avisos: [], totales: { a_favor_eur: 350.25, a_cargo_eur: 100, neto_eur: 250.25 }, bolsa_liquidada_min: 120,
  },
};

test("finiquito: informe de una línea, con todas las horas extra a pagar, exportable con un perfil", () => {
  const inf = informeDeFiniquito(fin);
  assert.equal(inf.lineas.length, 1);
  assert.equal(inf.lineas[0]!.variables.minutos.extra_pagar, 120);
  assert.equal(inf.lineas[0]!.variables.minutos.extra_recuperar, 0);
  assert.equal(inf.periodo.etiqueta, "Finiquito E-100");
  const perfil: PerfilExport = {
    id: "x", nombre: "Genérico por empleado", plantilla_origen: "generico", formato: "ambos", separador: ";", decimal_sep: ",", codificacion: "utf-8", con_cabecera: true,
    filas: "por_empleado", columnas_fijas: [{ campo: "codigo_empleado", titulo: "Código" }, { campo: "nombre", titulo: "Nombre" }],
    conceptos: [{ campo: "extra_pagar", titulo: "Extra a pagar", formato: "horas_decimal" }, { campo: "dias_trabajados", titulo: "Días" }],
    titulos_largo: {}, verificado: true, notas: null, activo: true,
  };
  const csv = aCsv(construirTabla(perfil, inf), perfil);
  assert.match(csv, /E-100;Ana Prueba;2;1/);
});

test("finiquito: el PDF separa lo que va a favor y a cargo y lleva la huella", () => {
  const d = JSON.stringify(definicionFiniquito(fin));
  assert.match(d, /Finiquito parcial/);
  assert.match(d, /A favor de la persona/);
  assert.match(d, /A cargo de la persona/);
  assert.match(d, /Vacaciones no disfrutadas/);
  assert.ok(d.indexOf("Liquidación pendiente") < d.indexOf("A cargo de la persona"));
  assert.ok(d.indexOf("Anticipo a cuenta") > d.indexOf("A cargo de la persona"));
  const pie = JSON.stringify((definicionFiniquito(fin) as { footer: (p: number, t: number) => unknown }).footer(1, 2));
  assert.ok(pie.includes("9".repeat(64)));
  assert.match(pie, /apunte n\.º 12/);
  assert.equal(textoCantidad(fin.snapshot.conceptos[0]!), "22 días");
  assert.match(JSON.stringify(definicionFiniquito({ ...fin, anulado: true })), /ANULADO/);
});

import { emparejarArchivo } from "./emparejar.ts";

test("emparejar nóminas por código de empleado en el nombre del archivo", () => {
  const p = [
    { worker_ref: "a", codigo: "E-100" }, { worker_ref: "b", codigo: "E-10" }, { worker_ref: "c", codigo: "E200" },
    { worker_ref: "d", codigo: null }, { worker_ref: "e", codigo: "E-100" },
  ];
  assert.deepEqual(emparejarArchivo("E-10_2026-11.pdf", p), { worker_ref: "b" });
  assert.deepEqual(emparejarArchivo("nómina E-200 noviembre.pdf", p), { worker_ref: "c" });
  assert.deepEqual(emparejarArchivo("e_200.pdf", p), { worker_ref: "c" });
  assert.deepEqual(emparejarArchivo("E-100.pdf", p), { ambiguo: ["a", "e"] });
  assert.equal(emparejarArchivo("sin_codigo.pdf", p), null);
  assert.equal(emparejarArchivo("E-1000.pdf", p), null);
});
