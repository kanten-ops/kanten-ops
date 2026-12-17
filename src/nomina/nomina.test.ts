// Pruebas de la exportación a CSV y Excel y del PDF de la hoja de horas. Datos sintéticos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { aCsv, aXlsx, cantidadCampo, construirTabla, formatearCantidad, generarArchivo, nombreArchivo, sha256Hex, textoSeguro } from "./exportar.ts";
import { definicionHoja, formatoFecha, formatoHoras } from "./hoja-pdf.ts";
import type { HojaCompleta, InformeNomina, PerfilExport } from "./tipos.ts";

function linea(nombre: string, codigo: string | null, min: number, extra: number): InformeNomina["lineas"][number] {
  return {
    worker_ref: "00000000-0000-4000-8000-0000000000" + (codigo ?? "00").slice(-2), sede_id: null, sede: "Sede A1", nombre,
    variables: {
      version: 1, desde: "2026-11-01", hasta: "2026-11-30",
      ficha: { codigo_empleado: codigo, centro_coste: "CC-10", tipo_jornada: "horas" },
      minutos: { trabajados: min, ordinarios: min - extra, extra, nocturnos: 480, festivos: 360, extra_pagar: extra, extra_recuperar: 0 },
      dias_trabajados: 5, retraso_min: 20, descuento_retraso_min: 20, salida_anticipada_min: 0, descuento_salida_min: 0,
      turnos_sin_fichaje: 0, ausencias: { vacaciones: 2, baja: 1.5 }, plus: { plus_transporte: { cantidad: 45.5, unidad: "importe" } },
      recargos: { domingo: { nombre: "Domingo", minutos: 360, porcentaje: 30 } },
      recargo_pct: { nocturno: 25, festivo: 75, extra: 0 }, minutos_equivalentes_recargo: 498,
    },
  };
}

const informe: InformeNomina = {
  periodo: { id: "p", desde: "2026-11-01", hasta: "2026-11-30", etiqueta: "Noviembre 2026", estado: "cerrado" },
  congelado: true, provisional: false, cierre: null, config: {},
  lineas: [linea("Ana Prueba", "E-001", 2040, 120), linea("=SUMA(1;1) Intruso", "E-002", 600, 0)],
};

const perfilBase: PerfilExport = {
  id: "x", nombre: "Genérico por empleado", plantilla_origen: "generico", formato: "ambos", separador: ";", decimal_sep: ",",
  codificacion: "utf-8-bom", con_cabecera: true, filas: "por_empleado",
  columnas_fijas: [{ campo: "codigo_empleado", titulo: "Código" }, { campo: "nombre", titulo: "Nombre" }],
  conceptos: [
    { campo: "trabajadas", titulo: "Horas", codigo: "001", formato: "horas_decimal" },
    { campo: "extra", titulo: "Extra", codigo: "105", formato: "horas_hhmm" },
    { campo: "retraso_min", titulo: "Retraso", codigo: "900", formato: "minutos" },
    { campo: "ausencia:baja", titulo: "Baja", codigo: "700", formato: "numero" },
    { campo: "plus:plus_transporte", titulo: "Transporte", codigo: "310", formato: "numero" },
    { campo: "recargo:domingo", titulo: "Domingo", codigo: "320", formato: "horas_decimal" },
  ],
  titulos_largo: { concepto: "Concepto", descripcion: "Descripción", cantidad: "Cantidad" },
  verificado: true, notas: null, activo: true,
};

test("cantidades: minutos a horas, hh:mm y campos sin unidad de tiempo", () => {
  assert.equal(formatearCantidad(2040, "min", "horas_decimal"), 34);
  assert.equal(formatearCantidad(125, "min", "horas_decimal"), 2.08);
  assert.equal(formatearCantidad(125, "min", "horas_hhmm"), "2:05");
  assert.equal(formatearCantidad(125, "min", "minutos"), 125);
  assert.equal(formatearCantidad(1.5, "num", "horas_decimal"), 1.5, "un campo en días no se divide por 60");
  const l = informe.lineas[0]!;
  assert.deepEqual(cantidadCampo(l, "ausencia:baja"), { valor: 1.5, unidad: "num" });
  assert.deepEqual(cantidadCampo(l, "plus:plus_transporte"), { valor: 45.5, unidad: "num" });
  assert.deepEqual(cantidadCampo(l, "recargo:domingo"), { valor: 360, unidad: "min" });
  assert.deepEqual(cantidadCampo(l, "ausencia:no_existe"), { valor: 0, unidad: "num" });
});

test("tabla por empleado: una fila por persona y una columna por concepto", () => {
  const t = construirTabla(perfilBase, informe);
  assert.deepEqual(t.cabecera, ["Código", "Nombre", "Horas", "Extra", "Retraso", "Baja", "Transporte", "Domingo"]);
  assert.deepEqual(t.filas[0], ["E-001", "Ana Prueba", 34, "2:00", 20, 1.5, 45.5, 6]);
  assert.equal(t.filas.length, 2);
});

test("una celda de texto con fórmula se neutraliza", () => {
  assert.equal(textoSeguro("=1+1"), "'=1+1");
  assert.equal(textoSeguro("+34"), "'+34");
  assert.equal(textoSeguro("Ana"), "Ana");
  const t = construirTabla(perfilBase, informe);
  assert.equal(t.filas[1]![1], "'=SUMA(1;1) Intruso");
});

test("tabla por concepto: una fila por persona y concepto no nulo, con el código", () => {
  const p: PerfilExport = { ...perfilBase, filas: "por_concepto" };
  const t = construirTabla(p, informe);
  assert.deepEqual(t.cabecera, ["Código", "Nombre", "Concepto", "Descripción", "Cantidad"]);
  assert.deepEqual(t.filas[0], ["E-001", "Ana Prueba", "001", "Horas", 34]);
  // La segunda persona no tiene extra ni baja con valor 0: baja 1.5 sí, extra 0 no.
  const extra = t.filas.filter((f) => f[3] === "Extra");
  assert.equal(extra.length, 1, "los conceptos con cantidad cero no generan fila");
});

test("CSV: separador, decimal con coma, comillas, BOM y saltos CRLF", () => {
  const p: PerfilExport = { ...perfilBase, columnas_fijas: [{ campo: "nombre", titulo: "Nombre; con punto y coma" }] };
  const t = construirTabla(p, informe);
  const csv = aCsv(t, p);
  assert.ok(csv.startsWith("\uFEFF"), "marca UTF-8");
  assert.ok(csv.includes('"Nombre; con punto y coma";Horas;'), "la cabecera con el separador va entrecomillada");
  assert.ok(csv.includes("Ana Prueba;34;2:00;20;1,5;45,5;6\r\n"), "decimal con coma y CRLF: " + JSON.stringify(csv));
  const punto = aCsv(t, { ...p, decimal_sep: ".", separador: ",", codificacion: "utf-8", con_cabecera: false });
  assert.ok(!punto.startsWith("\uFEFF"));
  assert.ok(punto.startsWith('Ana Prueba,34,2:00,20,1.5,45.5,6\r\n'), JSON.stringify(punto));
  const tab = aCsv({ cabecera: ["a"], filas: [['dice "hola"']], formatos: ["texto"] }, { ...p, separador: "\t" });
  assert.ok(tab.includes('"dice ""hola"""'), "las comillas se duplican");
});

test("el nombre del archivo es seguro y marca lo provisional", () => {
  assert.equal(nombreArchivo(informe, { nombre: "A3Nom (por verificar)" }, "csv"), "nomina_2026-11-01_2026-11-30_A3Nom_por_verificar.csv");
  assert.ok(nombreArchivo({ ...informe, provisional: true }, { nombre: "x" }, "xlsx").endsWith("_provisional.xlsx"));
});

test("Excel: números como números, cabecera en negrita y lectura de vuelta con exceljs", async () => {
  const t = construirTabla(perfilBase, informe);
  const bytes = await aXlsx(t, perfilBase, "Genérico/por: empleado");
  assert.equal(bytes[0], 0x50, "es un zip (PK)");
  const ExcelJS = (await import("exceljs")).default;
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(bytes as unknown as ArrayBuffer);
  const hoja = libro.worksheets[0]!;
  assert.equal(hoja.name, "Genérico por  empleado");
  assert.equal(hoja.getRow(1).getCell(3).value, "Horas");
  assert.equal(hoja.getRow(1).font?.bold, true);
  assert.equal(hoja.getRow(2).getCell(3).value, 34);
  assert.equal(typeof hoja.getRow(2).getCell(3).value, "number");
  assert.equal(hoja.getRow(2).getCell(4).value, "2:00");
  assert.equal(hoja.getRow(2).getCell(7).value, 45.5);
  assert.equal(hoja.getRow(3).getCell(2).value, "'=SUMA(1;1) Intruso");
});

test("generarArchivo produce CSV y XLSX con su huella", async () => {
  const csv = await generarArchivo(perfilBase, informe, "csv");
  assert.equal(csv.filas, 2);
  assert.equal(csv.mime, "text/csv;charset=utf-8");
  const h1 = await sha256Hex(csv.bytes);
  assert.match(h1, /^[0-9a-f]{64}$/);
  assert.equal(h1, await sha256Hex(csv.bytes), "la huella es estable");
  const x = await generarArchivo(perfilBase, informe, "xlsx");
  assert.ok(x.nombre.endsWith(".xlsx"));
  assert.equal(await sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

const hoja: HojaCompleta = {
  id: "11111111-1111-4111-8111-111111111111", worker_ref: "w", sede_id: null, desde: "2026-11-02", hasta: "2026-11-08",
  periodicidad: "semana", modo_jornada: "horas", estado: "firmada", motivo: null, creada_en: "2026-11-09T08:00:00Z",
  enviada_en: "2026-11-09T08:00:00Z", vista_en: null, firmada_en: "2026-11-09T09:00:00Z", hash_contenido: "ab".repeat(32),
  es_trabajador: true,
  contenido: {
    version: 1, empresa: "Empresa simulada A", trabajador: { worker_ref: "w", nombre: "Ana Prueba", codigo_empleado: "E-001" },
    sede: "Sede A1", zona_horaria: "Europe/Madrid", periodo: { desde: "2026-11-02", hasta: "2026-11-08" }, modo_jornada: "horas",
    dias: [
      { fecha: "2026-11-02", dia_semana: 1, festivo: false, ausencia: null, minutos: 480, presente: true, entrada: "08:00", salida: "16:00" },
      { fecha: "2026-11-08", dia_semana: 7, festivo: true, ausencia: "baja", minutos: 0, presente: false },
    ],
    totales: { minutos: 480, extra_min: 0, dias_trabajados: 1, ausencias: { baja: 1 } },
  },
  firma: { png_base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    firma_sha256: "cd".repeat(32), declaracion: "Confirmo que las horas son correctas.", firmada_en: "2026-11-09T09:00:00Z",
    hash_firma: "ef".repeat(32), sello: { auditoria_seq: 7, hash: "12".repeat(32), en: "2026-11-09T09:00:00Z" } },
  eventos: [], recordatorios: [],
};

test("formatos de fecha y de horas del PDF", () => {
  assert.equal(formatoFecha("2026-11-02"), "02/11/2026");
  assert.equal(formatoHoras(485), "8 h 05 min");
});

test("la definición del PDF recoge el contenido, la firma, la huella y el sello", () => {
  const d = definicionHoja(hoja);
  const texto = JSON.stringify(d);
  assert.ok(texto.includes("Ana Prueba") && texto.includes("E-001") && texto.includes("08:00") && texto.includes("FIRMADA"));
  assert.ok(texto.includes("data:image/png;base64,iVBOR"), "lleva la firma manuscrita");
  assert.ok(texto.includes("apunte n.º 7"), "lleva el sello del libro");
  assert.ok(texto.includes("Ausencia: baja") && texto.includes("Festivo"));
  const sinFirmar = JSON.stringify(definicionHoja({ ...hoja, estado: "enviada", firma: null, firmada_en: null }));
  assert.ok(sinFirmar.includes("PENDIENTE DE FIRMA") && sinFirmar.includes("Sin firma todavía") && !sinFirmar.includes("data:image"));
  const dias = definicionHoja({ ...hoja, modo_jornada: "dias", contenido: { ...hoja.contenido, modo_jornada: "dias" } });
  assert.ok(JSON.stringify(dias).includes("Día trabajado") && JSON.stringify(dias).includes("1 días trabajados"));
});

test("pdfmake genera un PDF válido a partir de la definición", async () => {
  const pdfmake = (await import("pdfmake")).default as unknown as {
    addFonts(f: unknown): void; createPdf(d: unknown): { getBuffer(): Promise<Uint8Array> };
  };
  const Roboto = (await import("pdfmake/fonts/Roboto.js")).default;
  pdfmake.addFonts(Roboto);
  const bytes = await pdfmake.createPdf(definicionHoja(hoja)).getBuffer();
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), "%PDF-");
  assert.ok(bytes.length > 3000);
});
