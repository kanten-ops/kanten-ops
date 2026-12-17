import { test } from "node:test";
import assert from "node:assert/strict";
import { agrupar, peorAlerta, totales, ventasPorMes, dinero } from "./calculo.ts";
import { docRentabilidad, hojasRentabilidad, xlsxRentabilidad } from "./exportar.ts";
import { leerXlsx } from "../lib/xlsx.ts";
import type { FilaServicio, InformeHoras } from "./tipos.ts";

const base = (o: Partial<FilaServicio>): FilaServicio => ({
  servicio_id: "s1", servicio: "Oficinas", cliente_id: "c1", cliente: "Cliente uno", sede_id: "d1", sede: "Sede 1", horas_contratadas: 30, horas_contratadas_a_fecha: 30,
  horas_planificadas: 16, horas_trabajadas: 18, desviacion_pct: -40, umbral_pct: 10, alerta: "bajo", ...o });

const CLAVES_DINERO = ["coste", "ingreso", "margen", "margen_pct", "facturado"];
const sinDinero = (f: FilaServicio): FilaServicio => Object.fromEntries(Object.entries(f).filter(([k]) => !CLAVES_DINERO.includes(k))) as unknown as FilaServicio;
const conImportes: FilaServicio[] = [
  base({ coste: 360, ingreso: 540, margen: 180, margen_pct: 33.3, facturado: 600 }),
  base({ servicio_id: "s2", servicio: "Fijo", horas_contratadas: 100, horas_contratadas_a_fecha: 100, horas_trabajadas: 100, horas_planificadas: 100, desviacion_pct: 0, alerta: "ok", coste: 1500, ingreso: 3000, margen: 1500, margen_pct: 50, facturado: null }),
  base({ servicio_id: "s3", servicio: "Otro", cliente_id: "c2", cliente: "Cliente dos", sede_id: "d2", sede: "Sede 2", horas_contratadas: 10, horas_contratadas_a_fecha: 10, horas_trabajadas: 12, desviacion_pct: 20, alerta: "sobre", coste: 240, ingreso: 200, margen: -40, margen_pct: -20 }),
];

test("agrupa por cliente sumando horas y recalculando la desviación, no promediándola", () => {
  const g = agrupar(conImportes, "cliente", true);
  const c1 = g.find((x) => x.clave === "c1")!;
  assert.equal(c1.horas_trabajadas, 118);
  assert.equal(c1.horas_contratadas, 130);
  assert.equal(c1.desviacion_pct, -9.2);
  assert.equal(c1.alerta, "ok");
  assert.equal(c1.coste, 1860);
  assert.equal(c1.margen, 1680);
  assert.equal(c1.facturado, 600);
  assert.equal(c1.servicios, 2);
});

test("agrupa por sede y por servicio, y el total suma todo", () => {
  assert.equal(agrupar(conImportes, "sede", true).length, 2);
  assert.equal(agrupar(conImportes, "servicio", true).length, 3);
  const t = totales(conImportes, true);
  assert.equal(t.horas_trabajadas, 130);
  assert.equal(t.margen, 1640);
});

test("sin importes, ninguna agrupación los inventa", () => {
  const sin = conImportes.map(sinDinero);
  for (const por of ["cliente", "servicio", "sede"] as const) for (const g of agrupar(sin, por, false)) assert.equal("coste" in g, false);
  assert.equal("margen" in totales(sin, false), false);
});

test("la peor alerta manda y lo no imputado pesa más", () => {
  assert.equal(peorAlerta(["ok", "bajo", "sobre"]), "sobre");
  assert.equal(peorAlerta(["ok", "sin_servicio", "sobre"]), "sin_servicio");
  assert.equal(peorAlerta([]), "ok");
});

test("coste de personal frente a ventas por mes", () => {
  const v = ventasPorMes([
    { servicio_id: "s1", sede_id: "d1", mes: "2026-11-01", horas_trabajadas: 18, horas_planificadas: 16, horas_contratadas: 30, coste: 360, ingreso: 540, margen: 180, facturado: 600 },
    { servicio_id: "s2", sede_id: "d1", mes: "2026-11-01", horas_trabajadas: 2, horas_planificadas: 2, horas_contratadas: 0, coste: 40, ingreso: 0, margen: -40, facturado: null },
    { servicio_id: "s1", sede_id: "d1", mes: "2026-12-01", horas_trabajadas: 5, horas_planificadas: 5, horas_contratadas: 30, coste: 100, ingreso: 150, margen: 50, facturado: null },
  ]);
  assert.equal(v.length, 2);
  assert.equal(v[0]!.coste, 400);
  assert.equal(v[0]!.facturado, 600);
  assert.equal(v[0]!.coste_sobre_ventas_pct, 66.7);
  assert.equal(v[0]!.margen_facturado, 200);
  assert.equal(v[1]!.facturado, null);
  assert.equal(v[1]!.coste_sobre_ventas_pct, null);
});

test("formato de dinero en español", () => {
  assert.match(dinero(1234.5, "EUR"), /1234,50|1\.234,50/);
  assert.equal(dinero(null), "—");
});

const informe = (din: boolean): InformeHoras => ({
  periodo: { desde: "2026-11-01", hasta: "2026-11-30" }, moneda: "EUR", base_horas: "fichajes", umbral_pct: 10,
  servicios: din ? conImportes : conImportes.map(sinDinero),
  meses: [{ servicio_id: "s1", sede_id: "d1", mes: "2026-11-01", horas_trabajadas: 18, horas_planificadas: 16, horas_contratadas: 30, ...(din ? { coste: 360, ingreso: 540, margen: 180, facturado: 600 } : {}) }],
  ...(din ? { trabajadores: [{ servicio_id: "s1", worker_ref: "abcdef1234", nombre: "Persona ficticia", horas: 18, coste: 360, horas_sin_coste: 0 }] } : {}),
  permisos: { margen: din, coste_trabajador: din },
});

test("el Excel se escribe, se vuelve a leer y lleva importes solo con permiso", async () => {
  const hojas = await leerXlsx(xlsxRentabilidad(informe(true), { d1: "Sede 1" }));
  assert.deepEqual(hojas.map((h) => h.nombre), ["Resumen", "Servicios", "Por cliente", "Por sede", "Por mes", "Coste y ventas", "Por persona"]);
  const serv = hojas.find((h) => h.nombre === "Servicios")!;
  assert.ok(serv.filas[0]!.includes("Margen"));
  assert.equal(serv.filas.length, 4);
  const sin = await leerXlsx(xlsxRentabilidad(informe(false)));
  assert.deepEqual(sin.map((h) => h.nombre), ["Resumen", "Servicios", "Por cliente", "Por sede", "Por mes"]);
  assert.equal(JSON.stringify(sin).match(/Coste|Margen|Ingreso|Facturado/g), null);
  assert.equal(hojasRentabilidad(informe(false)).some((h) => h.nombre === "Por persona"), false);
});

test("el PDF sin permiso no menciona importes", () => {
  const con = JSON.stringify(docRentabilidad(informe(true), { empresa: "Empresa ficticia", filtros: "", generado: new Date("2026-12-17") }));
  const sin = JSON.stringify(docRentabilidad(informe(false), { empresa: "Empresa ficticia", filtros: "", generado: new Date("2026-12-17") }));
  assert.match(con, /Margen/);
  assert.match(con, /Coste de personal frente a ventas/);
  assert.equal(/Margen|Ingreso|Coste/.test(sin.replace(/Rentabilidad por cliente|Horas y rentabilidad por cliente|Los importes son los que la empresa cargó \(coste por hora, tarifas y facturado\)/g, "")), false);
});

test("el PDF se genera de verdad con pdfmake", async () => {
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const pdfmake = require("pdfmake");
  const fuentes = require.resolve("pdfmake/package.json").replace("package.json", "fonts/Roboto/");
  pdfmake.setFonts({ Roboto: { normal: `${fuentes}Roboto-Regular.ttf`, bold: `${fuentes}Roboto-Medium.ttf`, italics: `${fuentes}Roboto-Italic.ttf`, bolditalics: `${fuentes}Roboto-MediumItalic.ttf` } });
  const bytes = (await pdfmake.createPdf(docRentabilidad(informe(true), { empresa: "Empresa ficticia", filtros: "Sede 1", generado: new Date("2026-12-17") })).getBuffer()) as Uint8Array;
  assert.equal(Buffer.from(bytes.subarray(0, 5)).toString(), "%PDF-");
  assert.ok(bytes.length > 3000);
});
