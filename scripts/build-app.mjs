#!/usr/bin/env node
// Compila la exportación estática que empaqueta Capacitor (salida: out-app/).
//
// Hace dos cosas que un simple «KANTEN_BUILD=app next build» no hace:
//  1. Funciona igual en macOS, Linux y Windows (la variable de entorno se pasa desde Node).
//  2. Retira el service worker que una compilación anterior de la PWA haya dejado en public/,
//     porque la exportación copia public/ entero y el contenedor no debe llevar service worker.
//     La PWA lo regenera en su próxima `npm run build`.
import { spawnSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const publico = join(raiz, "public");

for (const f of readdirSync(publico)) {
  if (/^(sw|swe-worker-.*)\.js(\.map)?$/.test(f)) rmSync(join(publico, f));
}

const siguiente = join(raiz, "node_modules", "next", "dist", "bin", "next");
const r = spawnSync(process.execPath, [siguiente, "build", "--webpack"], {
  cwd: raiz,
  stdio: "inherit",
  env: { ...process.env, KANTEN_BUILD: "app" },
});
process.exit(r.status ?? 1);
