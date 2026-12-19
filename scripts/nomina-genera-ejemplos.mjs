#!/usr/bin/env node
// Regenera los archivos de ejemplo de docs/integraciones/ejemplos con el código actual. Uso: node scripts/nomina-genera-ejemplos.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generarEjemplos } from "../src/nomina/formatos/ejemplos.ts";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "integraciones", "ejemplos");
await mkdir(dir, { recursive: true });
for (const [nombre, bytes] of Object.entries(await generarEjemplos())) {
  await writeFile(join(dir, nombre), bytes);
  console.log(`${nombre}: ${bytes.length} bytes`);
}
