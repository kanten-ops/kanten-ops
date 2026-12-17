import assert from "node:assert/strict";
import { test } from "node:test";
import { aCsv, aXlsx, nombreArchivo, protegerFormula, tablasInforme } from "./exportar.ts";
import type { Informe } from "./tipos.ts";
import { escribirXlsx, leerXlsx } from "../lib/xlsx.ts";

const informe: Informe = {
  sede_id: "s", sede: "Sede Centro", desde: "2026-12-07", hasta: "2026-12-13", estado: "cerrado", periodo_id: "p",
  cierre: { en: "2026-12-14T08:00:00Z", hash: "ab".repeat(32), forzado: false, estado: "cerrado" }, cambios_tras_cierre: false,
  resumen: { personas: 2, planificado_min: 1950, fichado_min: 870, ausencia_min: 0 },
  personas: [
    { worker_ref: "r1", nombre: "Ana \"la jefa\" Prueba; Ruiz", contrato: { horas_semana: 35, anualizado: false },
      semanas: [{ desde: "2026-12-07", hasta: "2026-12-13", planificado_min: 1950, fichado_min: 870, ausencia_min: 0, objetivo_min: 2100 }],
      totales: { desde: "2026-12-07", hasta: "2026-12-13", planificado_min: 1950, fichado_min: 870, ausencia_min: 0, objetivo_min: 2100, desfase_min: -1230 },
      ausencias: [{ tipo: "vacaciones", exportacion: "vacaciones", minutos: 420, dias: 1 }], bolsa: { movimientos_periodo_min: -1230, saldo_actual_min: 170 } },
    { worker_ref: "r2", nombre: "=SUMA(A1:A9)", contrato: null, semanas: [], ausencias: [],
      totales: { desde: "2026-12-07", hasta: "2026-12-13", planificado_min: 0, fichado_min: 0, ausencia_min: 0, objetivo_min: null, desfase_min: null }, bolsa: { movimientos_periodo_min: 0 } },
  ],
};

test("el CSV usa punto y coma, coma decimal, BOM y escapa comillas y separadores", () => {
  const csv = aCsv(tablasInforme(informe).resumen);
  assert.ok(csv.startsWith("\uFEFFPersona;"));
  assert.ok(csv.includes('"Ana ""la jefa"" Prueba; Ruiz";35;32,5;14,5;0;35;-20,5;-20,5;2,83'));
  assert.ok(csv.endsWith("\r\n"));
});

test("un texto que parece fórmula se protege con comilla", () => {
  assert.equal(protegerFormula("=SUMA(A1)"), "'=SUMA(A1)");
  assert.equal(protegerFormula("+34600"), "'+34600");
  assert.equal(protegerFormula("normal"), "normal");
  const csv = aCsv(tablasInforme(informe).resumen);
  assert.ok(csv.includes("'=SUMA(A1:A9)"));
});

test("las celdas vacías quedan vacías y las tablas de semanas y ausencias salen de las personas", () => {
  const t = tablasInforme(informe);
  assert.equal(t.semanas.filas.length, 1);
  assert.equal(t.ausencias.filas.length, 1);
  assert.equal(t.ausencias.filas[0]?.[4], 7);
  assert.ok(aCsv(t.resumen).split("\r\n")[2]?.includes(";;;"));
});

test("el Excel se puede volver a leer y lleva el periodo y la huella", async () => {
  const t = tablasInforme(informe);
  const bytes = await aXlsx([t.resumen, t.semanas, t.ausencias], { titulo: "Informe", sede: informe.sede, desde: informe.desde, hasta: informe.hasta, estado: "cerrado", huella: informe.cierre!.hash });
  assert.equal(String.fromCharCode(bytes[0]!, bytes[1]!), "PK");
  const hojas = await leerXlsx(bytes);
  assert.deepEqual(hojas.map((h) => h.nombre), ["Informe", "Resumen", "Semanas", "Ausencias"]);
  assert.equal(hojas[0]!.filas[6]![1], "ab".repeat(32));
  assert.equal(hojas[1]!.filas[1]![2], 32.5, "los números van como números");
  assert.equal(hojas[1]!.filas[0]![0], "Persona");
});

test("un texto que parece fórmula se escribe como texto", async () => {
  const [h] = await leerXlsx(escribirXlsx([{ nombre: "A/B", filas: [["x"], ["=SUMA(A1:A9)"], [true]] }]));
  assert.equal(h!.filas[1]![0], "=SUMA(A1:A9)");
  assert.equal(h!.filas[2]![0], true);
});

test("el nombre de archivo no lleva tildes ni espacios", () => {
  assert.equal(nombreArchivo({ sede: "Sede Cañete Ñ", desde: "2026-12-01", hasta: "2026-12-31" }, "xlsx"), "informe-sede-canete-n-2026-12-01-2026-12-31.xlsx");
});
