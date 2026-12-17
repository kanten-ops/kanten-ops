import assert from "node:assert/strict";
import { test } from "node:test";
import { filasParaImportar, inventarioACsv, inventarioAXlsx, leerInventario, leerInventarioDeArchivo } from "../activos/inventario.ts";
import { crc32, escribirXlsx, leerXlsx } from "./xlsx.ts";
import type { ActivoFila } from "../activos/tipos.ts";

const activo = (o: Partial<ActivoFila>): ActivoFila => ({
  id: "1", sede_id: "s", categoria_id: null, categoria: "Maquinaria", ubicacion_id: null, ubicacion: "Almacén", codigo: "AC-000001", nombre: "Cortacésped & «prueba»",
  marca: "Marca", modelo: "X1", num_serie: null, cantidad: 2, unidad: "ud", cantidad_minima: null, estado: "bueno", observaciones: "Con tilde ñ", archivado_en: null,
  fuera: 0, disponible: 2, prestamos_vencidos: 0, stock_bajo: false, con_incidencia: false, ...o,
});

test("crc32 coincide con el valor conocido", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("un libro escrito se lee igual (texto, números, tildes, caracteres de XML)", async () => {
  const bytes = escribirXlsx([{ nombre: "Hoja <1>", filas: [["a", 1, true], [null, "ñandú & «x»", 2.5]] }, { nombre: "Otra", filas: [["z"]] }]);
  const hojas = await leerXlsx(bytes);
  assert.deepEqual(hojas.map((h) => h.nombre), ["Hoja <1>", "Otra"]);
  assert.deepEqual(hojas[0]?.filas, [["a", 1, true], [null, "ñandú & «x»", 2.5]]);
});

test("un archivo que no es xlsx da un error claro", async () => {
  await assert.rejects(() => leerXlsx(new Uint8Array(40)), /no es un \.xlsx válido/);
});

test("el inventario exportado se vuelve a importar con los mismos datos (ida y vuelta)", async () => {
  const activos = [activo({}), activo({ id: "2", codigo: "AC-000002", nombre: "Escalera", marca: null, modelo: null, estado: "averia", categoria: "Altura", ubicacion: "Banco", cantidad: 1 })];
  const bytes = inventarioAXlsx({ empresa: "Empresa Ejemplo", sede: "Sede Uno", fecha: new Date("2026-12-17T10:00:00Z"), activos, movimientos: [], seguimiento: [], mes: "12 / 2026" });
  const r = await leerInventarioDeArchivo(bytes);
  assert.equal(r.hoja, "Inventario");
  assert.equal(r.filas.length, 2);
  assert.equal(r.filas[0]?.descripcion, "Cortacésped & «prueba»");
  assert.equal(r.filas[0]?.estado, "Bueno");
  assert.equal(r.filas[1]?.estado, "Avería");
  assert.equal(r.filas[1]?.categoria, "Altura");
  assert.equal(r.filas[1]?.marca, "");
  assert.equal(filasParaImportar(r)[0]?.cantidad, "2");
  const hojas = await leerXlsx(bytes);
  assert.deepEqual(hojas.map((h) => h.nombre), ["Inventario", "Movimientos y Préstamos", "Seguimiento Mensual"]);
});

test("el formato del cliente real: cabecera con #, saltos de fila, totales y leyenda finales, marcas vacías", () => {
  const filas = [
    ["INVENTARIO OFICIAL DE HERRAMIENTAS Y EQUIPOS — Ejemplo"], [], ["Responsable del puesto:", null, null, null, "Persona Ejemplo"],
    ["#", "CATEGORÍA", "DESCRIPCIÓN DEL ELEMENTO", "MARCA / MODELO", "ESTADO", "CANT.", "FECHA INVENTARIO", "UBICACIÓN", "RESP. ENTREGA", "ACTIVO", "OBSERVACIONES / INCIDENCIAS"],
    [1, "Maquinaria", "Cortacésped", "Marca / Otra", "Bueno", 1, "10/03/2025", "Almacén", "Persona Ejemplo", "Sí", "Operativo."],
    [2, "Herramienta manual", "Rastrillo", "——", "Regular", 3, "10/03/2025", "Banco", "Persona Ejemplo", "Sí", null],
    [], ["TOTAL DE ELEMENTOS INVENTARIADOS: 2 referencias"], ["LEYENDA DE ESTADOS: ..."],
  ];
  const r = leerInventario([{ nombre: "Inventario 10-Mar-2025", filas }]);
  assert.equal(r.filas.length, 2);
  assert.equal(r.filas[0]?.marca, "Marca / Otra");
  assert.equal(r.filas[1]?.marca, "");
  assert.equal(r.filas[1]?.cantidad, "3");
  assert.equal(r.filas[1]?.estado, "Regular");
  assert.ok(r.avisos.length >= 1);
});

test("sin hoja de inventario se explica qué se busca", () => {
  assert.throws(() => leerInventario([{ nombre: "x", filas: [["a", "b"]] }]), /Descripción del elemento/);
});

test("el CSV lleva BOM, punto y coma y comillas donde hace falta", () => {
  const csv = inventarioACsv([activo({ nombre: 'Con "comillas"; y punto y coma' })]);
  assert.ok(csv.startsWith("\uFEFFCódigo;"));
  assert.ok(csv.includes('"Con ""comillas""; y punto y coma"'));
});

test("formatos por columna y cabecera inmovilizada: el libro conserva números y se lee de vuelta", async () => {
  const bytes = escribirXlsx([{ nombre: "H", filas: [["Persona", "Horas", "Min"], ["Ana", 32.5, 90]], cabeceras: [1], congelar: 1, formatos: ["general", "decimal2", "entero"] }]);
  const [h] = await leerXlsx(bytes);
  assert.deepEqual(h!.filas, [["Persona", "Horas", "Min"], ["Ana", 32.5, 90]]);
  const texto = new TextDecoder("latin1").decode(bytes);
  assert.ok(texto.includes('state="frozen"') && texto.includes('numFmtId="2"'));
});
