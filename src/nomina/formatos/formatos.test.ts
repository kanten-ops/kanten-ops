// Pruebas de los formatos de exportación de variables de nómina: cabeceras, separadores, codificación, decimales, fechas y totales
// contra los valores del informe, que se suman aquí por separado (sin pasar por el código que se prueba). Datos ficticios.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerXlsx } from "../../lib/xlsx.ts";
import { aCsv, construirTabla, generarArchivo, problemasDelPerfil } from "../exportar.ts";
import type { ColumnaPlantilla, PerfilExport } from "../tipos.ts";
import { DESTINOS, destinoPorId } from "./catalogo.ts";
import { codificarTexto, decodificarTexto } from "./codificacion.ts";
import { leerCsv } from "./csv-lector.ts";
import { INFORME_EJEMPLO } from "./ejemplo-informe.ts";
import { detectarFormatoFecha, formatearFecha } from "./fechas.ts";
import { cuerpoHolded, horaLocalSinDesfase } from "./holded.ts";
import { analizarMuestra, analizarMuestraXlsx, detectarSeparador, perfilDesdeMuestra, plantillaDesdeSugerencias, sugerirColumnas } from "./muestra.ts";

const L = INFORME_EJEMPLO.lineas;
const sumaMin = (f: (v: (typeof L)[number]["variables"]) => number) => L.reduce((a, l) => a + f(l.variables), 0);
const perfilDe = (id: string, cambios: Partial<PerfilExport> = {}): PerfilExport => ({ id: "x", ...destinoPorId(id)!.perfil!, ...cambios });

test("fechas: cada formato reordena sin pasar por Date", () => {
  assert.equal(formatearFecha("2026-11-30"), "2026-11-30");
  assert.equal(formatearFecha("2026-11-30", "dd/mm/yyyy"), "30/11/2026");
  assert.equal(formatearFecha("2026-11-30", "dd-mm-yyyy"), "30-11-2026");
  assert.equal(formatearFecha("2026-11-30", "ddmmyyyy"), "30112026");
  assert.equal(formatearFecha("2026-11-30", "yyyymmdd"), "20261130");
  assert.equal(formatearFecha("2026-03-29", "dd/mm/yyyy"), "29/03/2026", "el día del cambio de hora no se mueve");
  assert.throws(() => formatearFecha("30/11/2026"));
  assert.equal(detectarFormatoFecha("30/11/2026"), "dd/mm/yyyy");
  assert.equal(detectarFormatoFecha("2026-11-30"), "iso");
  assert.equal(detectarFormatoFecha("20261130"), "yyyymmdd");
  assert.equal(detectarFormatoFecha("30112026"), "ddmmyyyy");
  assert.equal(detectarFormatoFecha("12345678"), null, "ocho cifras que no son fecha");
  assert.equal(detectarFormatoFecha("hola"), null);
});

test("codificación: UTF-8 con marca, UTF-8 y Latin-1 con sustitución contada", () => {
  const bom = codificarTexto("ñ", "utf-8-bom").bytes;
  assert.deepEqual([...bom], [0xef, 0xbb, 0xbf, 0xc3, 0xb1]);
  assert.deepEqual([...codificarTexto("ñ", "utf-8").bytes], [0xc3, 0xb1]);
  const l = codificarTexto("Peña á ü €", "latin1");
  assert.deepEqual([...l.bytes], [0x50, 0x65, 0xf1, 0x61, 0x20, 0xe1, 0x20, 0xfc, 0x20, 0x3f]);
  assert.equal(l.sustituidos, 1);
  assert.equal(decodificarTexto(l.bytes).codificacion, "latin1");
  assert.equal(decodificarTexto(l.bytes).texto, "Peña á ü ?");
  assert.equal(decodificarTexto(bom).codificacion, "utf-8-bom");
  assert.equal(decodificarTexto(codificarTexto("ñ", "utf-8").bytes).codificacion, "utf-8");
});

test("lector CSV estricto: comillas, saltos dentro de un campo y errores", () => {
  assert.deepEqual(leerCsv('a;"b;c";"d ""e"""\r\n1;2;3\r\n', ";"), [["a", "b;c", 'd "e"'], ["1", "2", "3"]]);
  assert.deepEqual(leerCsv('"x\ny";z', ";"), [["x\ny", "z"]]);
  assert.deepEqual(leerCsv("a,b\n,\n", ","), [["a", "b"], ["", ""]]);
  assert.throws(() => leerCsv('"abierta;x', ";"), /sin cerrar/);
  assert.throws(() => leerCsv('"a"b;c', ";"), /después de unas comillas/);
});

test("CSV genérico por empleado: cabecera, separador, coma decimal, BOM y fin de línea", async () => {
  const p = perfilDe("generico_empleado");
  const a = await generarArchivo(p, INFORME_EJEMPLO, "csv");
  assert.deepEqual([...a.bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], "marca UTF-8");
  const texto = new TextDecoder().decode(a.bytes);
  assert.ok(texto.endsWith("\r\n") && !/[^\r]\n/.test(texto), "todas las líneas acaban en CRLF");
  const filas = leerCsv(texto, ";");
  assert.deepEqual(filas[0]!.slice(0, 5), ["Código empleado", "Nombre", "Centro de coste", "Sede", "Horas trabajadas"]);
  assert.equal(filas.length, 1 + L.length);
  assert.equal(filas[1]![1], "Ana Prueba Rubio");
  assert.equal(filas[2]![1], "Íñigo Muñoz-Peña", "los acentos sobreviven");
  assert.equal(filas[3]![1], 'Pérez, Ana ("Nuria")', "comas y comillas dentro del texto");
  // 9605 min = 160,083 h -> 160,08; el decimal es coma y no punto.
  assert.equal(filas[1]![4], "160,08");
  assert.ok(!/\d\.\d/.test(texto.split("\r\n").slice(1).join("")), "ninguna cantidad usa punto decimal");
  assert.equal(a.filas, 3);
});

test("el CSV con punto decimal, coma como separador y LF cumple lo pedido", async () => {
  const p = perfilDe("generico_empleado", { separador: ",", decimal_sep: ".", codificacion: "utf-8", fin_linea: "lf", decimales: 2 });
  const a = await generarArchivo(p, INFORME_EJEMPLO, "csv");
  const texto = new TextDecoder().decode(a.bytes);
  assert.ok(!texto.includes("\r") && !texto.startsWith("\uFEFF"));
  const filas = leerCsv(texto, ",");
  assert.equal(filas[1]![4], "160.08");
  assert.equal(filas[1]![11], "21.00", "los días llevan dos decimales fijos cuando el perfil fija los decimales");
  assert.ok(filas.slice(1).every((f) => f.slice(4).every((c) => !c.includes(","))), "ninguna cantidad usa coma decimal");
});

test("Latin-1: los acentos salen como un solo byte y lo que no cabe se cuenta", async () => {
  const p = perfilDe("generico_empleado", { codificacion: "latin1", columnas_fijas: [{ campo: "nombre", titulo: "Nombre" }, { campo: "const:€", titulo: "Moneda" }], conceptos: [] });
  const a = await generarArchivo(p, INFORME_EJEMPLO, "csv");
  assert.ok(a.bytes.includes(0xcd) && a.bytes.includes(0xf1), "«Í» de Íñigo sale como 0xCD y la «ñ» como 0xF1");
  assert.ok(!a.bytes.includes(0xc3), "ningún byte de prefijo UTF-8");
  assert.equal(a.sustituidos, 3, "el € de cada fila no cabe en Latin-1");
  assert.match(a.mime, /iso-8859-1/);
  const dec = decodificarTexto(a.bytes);
  assert.equal(dec.codificacion, "latin1");
  assert.ok(dec.texto.includes("Íñigo Muñoz-Peña"));
});

test("fechas de periodo con el formato del perfil, año y mes", () => {
  const cols: ColumnaPlantilla[] = [
    { tipo: "fija", campo: "periodo_desde", titulo: "Desde" }, { tipo: "fija", campo: "periodo_hasta", titulo: "Hasta" },
    { tipo: "fija", campo: "periodo_anio", titulo: "Año" }, { tipo: "fija", campo: "periodo_mes", titulo: "Mes" },
    { tipo: "const", valor: "0042", titulo: "Empresa" },
  ];
  for (const [f, d, h] of [["dd/mm/yyyy", "01/11/2026", "30/11/2026"], ["ddmmyyyy", "01112026", "30112026"], ["yyyymmdd", "20261101", "20261130"], ["iso", "2026-11-01", "2026-11-30"]] as const) {
    const t = construirTabla(perfilDe("generico_empleado", { columnas: cols, fecha_formato: f }), INFORME_EJEMPLO);
    assert.deepEqual(t.filas[0], [d, h, "2026", "11", "0042"], f);
  }
});

test("totales: los de la fila de totales y los de cada columna coinciden con la suma del informe", () => {
  const cols = destinoPorId("generico_empleado")!.perfil!;
  const p: PerfilExport = { id: "x", ...cols, fila_totales: true };
  const t = construirTabla(p, INFORME_EJEMPLO);
  assert.equal(t.filas.length, L.length + 1);
  const total = t.filas[t.filas.length - 1]!;
  const idx = (titulo: string) => t.cabecera.indexOf(titulo);
  assert.equal(total[0], "Total");
  assert.equal(total[idx("Horas trabajadas")], Math.round((sumaMin((v) => v.minutos.trabajados) / 60) * 100) / 100);
  assert.equal(total[idx("Horas extra")], Math.round((sumaMin((v) => v.minutos.extra) / 60) * 100) / 100);
  assert.equal(total[idx("Horas nocturnas")], sumaMin((v) => v.minutos.nocturnos) / 60);
  assert.equal(total[idx("Días trabajados")], sumaMin((v) => v.dias_trabajados));
  assert.equal(total[idx("Retraso (min)")], sumaMin((v) => v.retraso_min));
  assert.equal(total[idx("Vacaciones (días)")], sumaMin((v) => v.ausencias.vacaciones ?? 0));
  assert.equal(total[idx("Baja (días)")], sumaMin((v) => v.ausencias.baja ?? 0));
  // Cada persona: cantidad exportada = minutos del informe / 60 con dos decimales.
  L.forEach((l, i) => assert.equal(t.filas[i]![idx("Horas trabajadas")], Math.round((l.variables.minutos.trabajados / 60) * 100) / 100));
});

test("formato largo: una línea por concepto con valor y la suma de cantidades por concepto cuadra", () => {
  const p = perfilDe("generico_concepto", { conceptos: destinoPorId("generico_concepto")!.perfil!.conceptos.map((c, i) => ({ ...c, codigo: String(100 + i) })) });
  assert.deepEqual(problemasDelPerfil(p), []);
  const t = construirTabla(p, INFORME_EJEMPLO);
  assert.deepEqual(t.cabecera.slice(-3), ["Código concepto", "Concepto", "Cantidad"]);
  const porCodigo = (codigo: string) => t.filas.filter((f) => f[f.length - 3] === codigo).reduce((a, f) => a + (f[f.length - 1] as number), 0);
  assert.ok(Math.abs(porCodigo("100") - sumaMin((v) => v.minutos.trabajados) / 60) < 0.02, "horas trabajadas");
  assert.ok(Math.abs(porCodigo("102") - sumaMin((v) => v.minutos.extra) / 60) < 0.02, "horas extra");
  assert.equal(porCodigo("110"), 2.5, "vacaciones: 2 + 0,5 días");
  assert.equal(t.filas.filter((f) => f[f.length - 3] === "114").length, 1, "solo una persona tiene baja");
  assert.equal(t.filas.filter((f) => f[f.length - 3] === "107").length, 3, "todas tienen días trabajados");
});

test("sin códigos de concepto el formato largo avisa antes de exportar", () => {
  const p = perfilDe("generico_concepto");
  assert.match(problemasDelPerfil(p).join(" "), /Faltan los códigos de concepto/);
  assert.match(problemasDelPerfil({ ...p, columnas: [{ tipo: "concepto", campo: "extra", titulo: "x" }] }).join(" "), /no caben columnas de tipo concepto/);
});

test("A3Nom de partida: tres datos por línea, texto sin acentos y sin marca de bytes", async () => {
  const base = destinoPorId("a3nom")!.perfil!;
  const p: PerfilExport = { id: "x", ...base, conceptos: base.conceptos.map((c, i) => ({ ...c, codigo: String(i + 1).padStart(3, "0") })) };
  assert.deepEqual(problemasDelPerfil(p), []);
  const a = await generarArchivo(p, INFORME_EJEMPLO, "csv");
  assert.ok(a.bytes.every((b) => b < 0x80), "ASCII puro: solo códigos y cantidades");
  const filas = leerCsv(new TextDecoder().decode(a.bytes), ";");
  assert.ok(filas.length > 0 && filas.every((f) => f.length === 3), "tres campos por línea");
  assert.equal(filas[0]![0], "E-001");
  assert.match(filas[0]![2]!, /^\d+(,\d+)?$/, "cantidad con coma decimal");
  const trabajadas = filas.filter((f) => f[1] === "001").map((f) => Number(f[2]!.replace(",", ".")));
  assert.equal(trabajadas.length, 3);
  assert.ok(Math.abs(trabajadas.reduce((x, y) => x + y, 0) - sumaMin((v) => v.minutos.trabajados) / 60) < 0.02);
});

test("comillas: siempre, nunca y cuando son necesarias", () => {
  const t = { cabecera: ["a", "b"], filas: [["x;y", 1.5], ['q"r', 2]] as (string | number)[][], formatos: ["texto", "numero"] as ("texto" | "numero")[] };
  const base = { separador: ";" as const, decimal_sep: "," as const, codificacion: "utf-8" as const, con_cabecera: true };
  assert.equal(aCsv(t, base), 'a;b\r\n"x;y";1,5\r\n"q""r";2\r\n');
  assert.equal(aCsv(t, { ...base, comillas: "siempre" }), '"a";"b"\r\n"x;y";1,5\r\n"q""r";2\r\n');
  assert.equal(aCsv(t, { ...base, comillas: "nunca" }), "a;b\r\nx y;1,5\r\nq r;2\r\n");
});

test("Excel: los números son números y la cabecera coincide con la del CSV", async () => {
  const p = perfilDe("generico_empleado", { fila_totales: true });
  const x = await generarArchivo(p, INFORME_EJEMPLO, "xlsx");
  const [h] = await leerXlsx(x.bytes);
  const t = construirTabla(p, INFORME_EJEMPLO);
  assert.deepEqual(h!.filas[0], t.cabecera);
  assert.equal(typeof h!.filas[1]![4], "number");
  assert.equal(h!.filas[1]![4], 160.08);
  assert.equal(h!.filas.length, 1 + L.length + 1);
});

test("muestra de la gestoría: separador, decimal, fecha, codificación y fin de línea", () => {
  const texto = "Cod. empleado;Nombre y apellidos;Fecha desde;Fecha hasta;Horas trabajadas;Horas extra;Vacaciones\r\n1001;Ana;01/11/2026;30/11/2026;160,5;2,5;2\r\n1002;Íñigo;01/11/2026;30/11/2026;150,0;0;0,5\r\n";
  const a = analizarMuestra(codificarTexto(texto, "latin1").bytes);
  assert.equal(a.separador, ";");
  assert.equal(a.decimal, ",");
  assert.equal(a.formato_fecha, "dd/mm/yyyy");
  assert.equal(a.codificacion, "latin1");
  assert.equal(a.fin_linea, "crlf");
  assert.equal(a.con_cabecera, true);
  assert.equal(a.n_columnas, 7);
  assert.equal(a.ejemplo.length, 2);
  const s = sugerirColumnas(a.cabecera);
  assert.deepEqual(s.map((x) => x.campo), ["codigo_empleado", "nombre", "periodo_desde", "periodo_hasta", "trabajadas", "extra", "ausencia:vacaciones"]);
  assert.equal(s[4]!.formato, "horas_decimal");
  // Con la muestra confirmada sale un perfil que reproduce la cabecera y el orden.
  const cols = plantillaDesdeSugerencias(a.cabecera, s);
  const perfil = { id: "x", ...perfilDesdeMuestra(a, cols, "Gestoría de ejemplo") } as PerfilExport;
  assert.equal(perfil.verificado, false);
  const t = construirTabla(perfil, INFORME_EJEMPLO);
  assert.deepEqual(t.cabecera, a.cabecera);
  assert.deepEqual(t.filas[0]!.slice(2, 4), ["01/11/2026", "30/11/2026"]);
  assert.equal(aCsv(t, perfil).split("\r\n")[0], a.cabecera.join(";"));
});

test("muestra: tabulador con punto decimal, UTF-8 con marca y sin cabecera", () => {
  const a = analizarMuestra(codificarTexto("E1\t2026-11-01\t12.5\nE2\t2026-11-01\t3.25\n", "utf-8-bom").bytes);
  assert.equal(a.separador, "\t");
  assert.equal(a.decimal, ".");
  assert.equal(a.formato_fecha, "iso");
  assert.equal(a.codificacion, "utf-8-bom");
  assert.equal(a.fin_linea, "lf");
  assert.equal(a.con_cabecera, false);
  assert.deepEqual(a.cabecera, ["Columna 1", "Columna 2", "Columna 3"]);
  assert.equal(detectarSeparador("a;b,c\nd;e,f\n"), ";", "gana el de más apariciones constantes");
  assert.equal(detectarSeparador("a;b\nc\n"), null, "sin separador consistente no se adivina");
  assert.throws(() => analizarMuestra(new Uint8Array()), /vacío/);
});

test("muestra Excel: lee la cabecera del primer libro", async () => {
  const { escribirXlsx } = await import("../../lib/xlsx.ts");
  const bytes = escribirXlsx([{ nombre: "Incidencias", filas: [["Código", "Concepto", "Unidades"], ["001", "Horas extra", 2.5]] }]);
  const a = await analizarMuestraXlsx(bytes);
  assert.equal(a.origen, "xlsx");
  assert.deepEqual(a.cabecera, ["Código", "Concepto", "Unidades"]);
});

test("catálogo: cada destino declara marcas y fuentes con fecha, y ningún perfil de programa se da por verificado", () => {
  const ids = DESTINOS.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const d of DESTINOS) {
    assert.match(d.marca_mecanismo, /^(V|R|NV)$/);
    assert.match(d.marca_diseno, /^(V|R|NV)$/);
    for (const f of d.fuentes) { assert.match(f.url, /^https:\/\//); assert.match(f.leido_el, /^\d{4}-\d{2}-\d{2}$/); }
    if (d.tipo === "archivo_programa") {
      assert.equal(d.marca_diseno, "NV", `${d.id}: ningún fabricante publica el diseño`);
      assert.equal(d.perfil!.verificado, false);
    }
    if (d.marca_mecanismo !== "NV" && d.tipo !== "archivo_propio") assert.ok(d.fuentes.length > 0, `${d.id}: una marca V o R necesita fuente`);
    if (d.perfil) assert.deepEqual(problemasDelPerfil({ id: "x", ...d.perfil }).filter((x) => !/Faltan los códigos/.test(x)), [], d.id);
  }
});

test("Holded: hora local sin desfase, con horario de verano e invierno, y pausas dentro del tramo", () => {
  assert.equal(horaLocalSinDesfase("2026-03-01T08:00:00Z"), "2026-03-01T09:00:00", "invierno: UTC+1");
  assert.equal(horaLocalSinDesfase("2026-07-01T07:00:00Z"), "2026-07-01T09:00:00", "verano: UTC+2");
  assert.equal(horaLocalSinDesfase("2026-03-29T00:30:00Z"), "2026-03-29T01:30:00", "justo antes del cambio de hora");
  assert.equal(horaLocalSinDesfase("2026-03-29T01:30:00Z"), "2026-03-29T03:30:00", "justo después del cambio de hora");
  const c = cuerpoHolded({ inicio: "2026-03-01T08:00:00Z", fin: "2026-03-01T16:00:00Z", pausas: [{ inicio: "2026-03-01T13:00:00Z", fin: "2026-03-01T14:00:00Z" }, { inicio: "2026-03-01T17:00:00Z", fin: "2026-03-01T18:00:00Z" }] });
  assert.deepEqual(c, { start_at: "2026-03-01T09:00:00", end_at: "2026-03-01T17:00:00", pauses: [{ start_at: "2026-03-01T14:00:00", end_at: "2026-03-01T15:00:00" }] });
  for (const v of [c.start_at, c.end_at, ...c.pauses!.flatMap((p) => [p.start_at, p.end_at])]) assert.match(v, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/, "sin Z ni desfase");
  assert.throws(() => cuerpoHolded({ inicio: "2026-03-01T10:00:00Z", fin: "2026-03-01T09:00:00Z" }), /antes de empezar/);
});

test("archivos de ejemplo: los guardados en docs/integraciones/ejemplos son idénticos a lo que genera hoy el código", async () => {
  const { readFile, readdir } = await import("node:fs/promises");
  const { generarEjemplos } = await import("./ejemplos.ts");
  const dir = new URL("../../../docs/integraciones/ejemplos/", import.meta.url);
  const generados = await generarEjemplos();
  const guardados = (await readdir(dir)).filter((n) => n !== "LEEME.md").sort();
  assert.deepEqual(guardados, Object.keys(generados).sort());
  for (const [nombre, bytes] of Object.entries(generados)) {
    assert.deepEqual(new Uint8Array(await readFile(new URL(nombre, dir))), bytes, `${nombre} cambió: ejecuta node scripts/nomina-genera-ejemplos.mjs y revisa la diferencia`);
  }
  // El ejemplo de Holded cumple la especificación leída: hora local sin desfase y pausas dentro del tramo.
  const h = JSON.parse(new TextDecoder().decode(generados["holded_fichaje.json"]!)) as { cuerpo: { start_at: string; end_at: string; pauses: { start_at: string; end_at: string }[] } };
  for (const v of [h.cuerpo.start_at, h.cuerpo.end_at, h.cuerpo.pauses[0]!.start_at, h.cuerpo.pauses[0]!.end_at]) assert.match(v, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
  assert.ok(h.cuerpo.pauses[0]!.start_at > h.cuerpo.start_at && h.cuerpo.pauses[0]!.end_at < h.cuerpo.end_at);
  // El ejemplo de A3Nom tiene los tres datos documentados por línea, en ASCII.
  const a3 = generados["a3nom_tres_campos_sin_verificar.txt"]!;
  assert.ok(a3.every((b) => b < 0x80));
  assert.ok(leerCsv(new TextDecoder().decode(a3), ";").every((f) => f.length === 3));
});
