// El lector propio (src/lib/xlsx.ts) con archivos .xlsx hechos por programas distintos, con los mismos contactos ficticios
// (scripts/xlsx-genera-origenes.py): XlsxWriter y openpyxl (estructura de Excel), LibreOffice (real) y una exportación de
// Google Hojas imitada a mano. Cubre cadenas compartidas, fechas en serie (base 1900 y 1904), hojas vacías y ocultas,
// celdas combinadas, fórmulas con valor guardado y archivos dañados.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ErrorLectura, leerTabla } from "../altas/lector.ts";
import { leerXlsx, serieAFecha } from "./xlsx.ts";

const archivo = (n: string) => new Uint8Array(readFileSync(new URL(`./xlsx-origenes/${n}`, import.meta.url)));
const ORIGENES = ["excel-xlsxwriter.xlsx", "excel-base1904.xlsx", "excel-openpyxl.xlsx", "libreoffice.xlsx", "google-hojas.xlsx"];

const ESPERADA = [
  ["Ana", "Prueba Uno", "ana.uno@prueba.invalid", "600111222", "1990-03-05", "Limpieza"],
  ["Beto", "Prueba Dos", "beto.dos@prueba.invalid", "+34 611 222 333", "1985-12-31", "Limpieza"],
  ["Cira", "Prueba Tres", "cira.tres@prueba.invalid", "622333444", "2000-01-01T08:30", "Mantenimiento"],
  ["Dani", "Ñandú Cuatro", "dani@prueba.invalid", "", "1999-02-28", "Mantenimiento"],
];
const NOTAS = [null, "con «comillas» y <etiquetas> & más", "línea 1\nlínea 2", ""];

for (const nombre of ORIGENES) {
  test(`xlsx de ${nombre}: mismas filas, fechas, combinadas y hojas`, async () => {
    const t = await leerTabla(archivo(nombre), nombre);
    assert.deepEqual(t.cabeceras, ["Nombre", "Apellido", "Email 1", "Teléfono 1", "Fecha de nacimiento", "Puesto", "Nota"]);
    assert.equal(t.filas.length, 4);
    t.filas.forEach((f, i) => {
      assert.deepEqual(f.slice(0, 6), ESPERADA[i], `fila ${i + 2}`);
      if (NOTAS[i] !== null) assert.equal(f[6], NOTAS[i], `nota de la fila ${i + 2}`);
    });
    // La fórmula de la primera fila solo tiene valor guardado si el programa lo guardó (openpyxl no calcula).
    assert.ok(["Anax", ""].includes(t.filas[0]![6]!), `fórmula: «${t.filas[0]![6]}»`);
    assert.ok(!t.hojas.includes("Oculta"), "las hojas ocultas no se ofrecen");
    assert.equal(t.hoja, "Contactos");
  });
}

test("sin interpretar fechas el lector devuelve el número de serie y las combinadas solo tienen la primera celda", async () => {
  const [h] = await leerXlsx(archivo("excel-xlsxwriter.xlsx"));
  assert.equal(h!.nombre, "Contactos");
  assert.equal(h!.filas[1]![4], 32937, "5/3/1990 es la serie 32937");
  assert.equal(h!.filas[2]![5] ?? null, null, "la celda combinada no se rellena si no se pide");
  const libro = await leerXlsx(archivo("excel-xlsxwriter.xlsx"), { fechas: true, rellenarCombinadas: true });
  assert.equal(libro[0]!.filas[1]![4], "1990-03-05");
  assert.equal(libro[0]!.filas[2]![5], "Limpieza");
  assert.equal(libro.find((x) => x.nombre === "Oculta")?.oculta, true);
  assert.deepEqual(libro.find((x) => x.nombre === "Vacía")?.filas.flat().filter((c) => c !== null), [], "una hoja vacía se lee como vacía");
});

test("números de serie: base 1900 con el error del 29/02/1900, base 1904, horas", () => {
  assert.equal(serieAFecha(1), "1900-01-01");
  assert.equal(serieAFecha(59), "1900-02-28");
  assert.equal(serieAFecha(61), "1900-03-01");
  assert.equal(serieAFecha(45658), "2025-01-01");
  assert.equal(serieAFecha(45658.5), "2025-01-01T12:00");
  assert.equal(serieAFecha(0, true), "1904-01-01");
  assert.equal(serieAFecha(0.25), "06:00");
});

test("archivos dañados: error claro en castellano, nunca un fallo sin explicar", async () => {
  const bueno = archivo("excel-xlsxwriter.xlsx");
  await assert.rejects(() => leerTabla(bueno.subarray(0, 300), "cortado.xlsx"), (e: unknown) => e instanceof ErrorLectura && /xlsx|Excel/i.test((e as Error).message));
  await assert.rejects(() => leerTabla(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4, 5, 6, 7, 8, 9]), "roto.xlsx"), ErrorLectura);
  const sinLibro = bueno.slice();
  // Se destroza el nombre de la parte del libro en el directorio central: el archivo ya no es un libro de Excel.
  const txt = new TextDecoder("latin1").decode(sinLibro);
  const pos = txt.lastIndexOf("xl/workbook.xml");
  sinLibro.set(new TextEncoder().encode("xl/librodes.xml"), pos);
  await assert.rejects(() => leerTabla(sinLibro, "sinlibro.xlsx"), (e: unknown) => e instanceof ErrorLectura && /libro de Excel|Excel/.test((e as Error).message));
  const antiguo = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]);
  await assert.rejects(() => leerTabla(antiguo, "viejo.xlsx"), (e: unknown) => e instanceof ErrorLectura && /antiguo/.test((e as Error).message));
  await assert.rejects(() => leerTabla(new Uint8Array(0), "vacio.xlsx"), ErrorLectura);
  // Una parte comprimida corrupta dentro de un zip bien formado
  const malo = bueno.slice();
  const i = txt.indexOf("xl/worksheets/sheet1.xml") + "xl/worksheets/sheet1.xml".length;
  for (let k = i + 4; k < i + 40; k++) malo[k] = 0xff;
  await assert.rejects(() => leerTabla(malo, "corrupto.xlsx"), ErrorLectura);
});
