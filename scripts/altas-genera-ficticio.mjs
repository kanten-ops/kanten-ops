#!/usr/bin/env node
// Escribe src/altas/ejemplos/contactos-ficticios.csv (28 columnas, datos inventados) y el .xlsx
// equivalente. Uso: node --experimental-strip-types scripts/altas-genera-ficticio.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import Papa from "papaparse";
import { escribirXlsx } from "../src/lib/xlsx.ts";
import { generarContactosFicticios } from "../src/altas/ficticio.ts";

const { cabeceras, filas } = generarContactosFicticios(160, 7);
mkdirSync("src/altas/ejemplos", { recursive: true });
writeFileSync("src/altas/ejemplos/contactos-ficticios.csv", "\uFEFF" + Papa.unparse({ fields: cabeceras, data: filas }, { newline: "\r\n" }));
writeFileSync("src/altas/ejemplos/contactos-ficticios.xlsx", escribirXlsx([{ nombre: "Contactos", filas: [cabeceras, ...filas], cabeceras: [1], congelar: 1 }]));
console.log("Escritos", filas.length, "contactos ficticios");
