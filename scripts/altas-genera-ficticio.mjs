#!/usr/bin/env node
// Escribe src/altas/ejemplos/contactos-ficticios.csv (28 columnas, datos inventados) y el .xlsx
// equivalente. Uso: node --experimental-strip-types scripts/altas-genera-ficticio.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import Papa from "papaparse";
import ExcelJS from "exceljs";
import { generarContactosFicticios } from "../src/altas/ficticio.ts";

const { cabeceras, filas } = generarContactosFicticios(160, 7);
mkdirSync("src/altas/ejemplos", { recursive: true });
writeFileSync("src/altas/ejemplos/contactos-ficticios.csv", "\uFEFF" + Papa.unparse({ fields: cabeceras, data: filas }, { newline: "\r\n" }));
const libro = new ExcelJS.Workbook();
const hoja = libro.addWorksheet("Contactos");
hoja.addRow(cabeceras);
for (const f of filas) hoja.addRow(f);
await libro.xlsx.writeFile("src/altas/ejemplos/contactos-ficticios.xlsx");
console.log("Escritos", filas.length, "contactos ficticios");
