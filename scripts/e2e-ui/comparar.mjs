#!/usr/bin/env node
// Compara dos carpetas de capturas del mismo nombre, píxel a píxel (decodifica con sharp, que ya está en node_modules).
// Uso: node scripts/e2e-ui/comparar.mjs <antes> <despues>. Sale con 1 si alguna difiere.
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const sharp = require("sharp");
const [a, b] = process.argv.slice(2);
let distintas = 0;
for (const f of readdirSync(a).filter((x) => x.endsWith(".png"))) {
  const ia = await sharp(join(a, f)).raw().toBuffer({ resolveWithObject: true });
  const ib = await sharp(join(b, f)).raw().toBuffer({ resolveWithObject: true });
  if (ia.info.width !== ib.info.width || ia.info.height !== ib.info.height) { distintas++; console.log(`DIFIERE ${f}: tamaño ${ia.info.width}x${ia.info.height} frente a ${ib.info.width}x${ib.info.height}`); continue; }
  let n = 0;
  for (let i = 0; i < ia.data.length; i += ia.info.channels) {
    if (ia.data[i] !== ib.data[i] || ia.data[i + 1] !== ib.data[i + 1] || ia.data[i + 2] !== ib.data[i + 2]) n++;
  }
  if (n) { distintas++; console.log(`DIFIERE ${f}: ${n} píxeles`); } else console.log(`IGUAL   ${f}`);
}
process.exit(distintas ? 1 : 0);
