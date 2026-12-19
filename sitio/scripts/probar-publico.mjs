#!/usr/bin/env node
// Prueba el modo público de principio a fin, en dos variantes de compilación:
//   1. con OPS_CONTACTO de prueba: el formulario de demo y la agenda abren un mailto: a esa dirección.
//   2. sin OPS_CONTACTO: el destino es el correo de ventas de src/datos/contacto.json.
// En cada una compila con OPS_PUBLICO=1 (a node_modules/.cache/sitio-estatico-publico) y pasa los
// términos vigilados, el peso por página y la prueba de extremo a extremo. No toca la exportación del
// prototipo privado. Las direcciones de prueba terminan en .invalid (reservado, no existe) y no son reales.
// Uso: npm run test:publico   (necesita Playwright con Chromium, igual que npm run test:e2e)
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const BASE = { ...process.env, OPS_PUBLICO: "1", OPS_URL_SITIO: process.env.OPS_URL_SITIO ?? "https://prueba.invalid" };
delete BASE.OPS_DESPLIEGUE;
delete BASE.OPS_CONTACTO;

const variantes = [
  { nombre: "público con OPS_CONTACTO de prueba", env: { ...BASE, OPS_CONTACTO: "pilotos@prueba.invalid" } },
  { nombre: "público con el contacto de contacto.json", env: BASE },
];
const pasos = [
  ["npm", ["run", "build", "--silent"]],
  ["node", ["scripts/terminos-vigilados.mjs"]],
  ["node", ["scripts/medir-peso.mjs"]],
  ["node", ["scripts/e2e.mjs"]],
];

for (const v of variantes) {
  console.log(`\n=== ${v.nombre} ===`);
  for (const [cmd, args] of pasos) {
    console.log(`$ ${cmd} ${args.join(" ")}`);
    const r = spawnSync(cmd, args, { cwd: SITIO, env: v.env, stdio: "inherit" });
    if (r.status !== 0) {
      console.error(`\nFALLO en «${v.nombre}»: ${cmd} ${args.join(" ")}`);
      process.exit(r.status ?? 1);
    }
  }
}
console.log("\nOK: modo público superado en las dos variantes (OPS_CONTACTO de prueba y contacto.json).");
