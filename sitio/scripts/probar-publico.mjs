#!/usr/bin/env node
// Prueba el modo público de principio a fin, en dos variantes de compilación:
//   1. con contacto (KANTEN_CONTACTO de prueba): el formulario abre un mailto: con asunto y cuerpo.
//   2. sin contacto: el formulario muestra «Canal de contacto pendiente de configurar» y el botón queda desactivado.
// En cada una compila con KANTEN_PUBLICO=1 (a node_modules/.cache/sitio-estatico-publico) y pasa los
// términos vigilados, el peso por página y la prueba de extremo a extremo. No toca la exportación del
// prototipo privado. Las direcciones de prueba terminan en .invalid (reservado, no existe) y no son reales.
// Uso: npm run test:publico   (necesita Playwright con Chromium, igual que npm run test:e2e)
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SITIO = fileURLToPath(new URL("..", import.meta.url));
const BASE = { ...process.env, KANTEN_PUBLICO: "1", KANTEN_URL_SITIO: process.env.KANTEN_URL_SITIO ?? "https://prueba.invalid" };
delete BASE.KANTEN_DESPLIEGUE;
delete BASE.KANTEN_CONTACTO;

const variantes = [
  { nombre: "público con contacto", env: { ...BASE, KANTEN_CONTACTO: "pilotos@prueba.invalid" } },
  { nombre: "público sin contacto", env: BASE },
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
console.log("\nOK: modo público superado en las dos variantes (con y sin contacto).");
