#!/usr/bin/env node
// Compila la exportación estática que empaqueta Capacitor (salida: out-app/).
//
// Hace dos cosas que un simple «KANTEN_BUILD=app next build» no hace:
//  1. Funciona igual en macOS, Linux y Windows (la variable de entorno se pasa desde Node).
//  2. Retira el service worker que una compilación anterior de la PWA haya dejado en public/,
//     porque la exportación copia public/ entero y el contenedor no debe llevar service worker.
//     La PWA lo regenera en su próxima `npm run build`.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const publico = join(raiz, "public");

for (const f of readdirSync(publico)) {
  if (/^(sw|swe-worker-.*)\.js(\.map)?$/.test(f)) rmSync(join(publico, f));
}

// Dirección del servidor y clave pública (anon) de Supabase. Se fijan al compilar y nunca se escriben en el
// repositorio. Orden: variables KANTEN_SUPABASE_URL y KANTEN_SUPABASE_ANON_KEY (o las NEXT_PUBLIC_ de siempre),
// después el archivo .env.app.local de la raíz (que Git ignora) con líneas CLAVE=valor. La dirección tiene por
// defecto el proyecto de ensayo. La clave anon es pública por diseño (la protege la RLS), pero se mantiene fuera del código.
const URL_ENSAYO = "https://dzpgjnicbxcvqwywfngt.supabase.co";
function leerArchivoLocal() {
  const f = join(raiz, ".env.app.local");
  const salida = {};
  if (!existsSync(f)) return salida;
  for (const linea of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(linea);
    if (m && !linea.trim().startsWith("#")) salida[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return salida;
}
const local = leerArchivoLocal();
const dato = (...n) => n.map((k) => process.env[k] || local[k]).find(Boolean);
const url = dato("KANTEN_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL") || URL_ENSAYO;
const clave = dato("KANTEN_SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY") || "";
if (!clave) {
  console.warn(
    "\nAVISO: falta la clave pública de Supabase (KANTEN_SUPABASE_ANON_KEY). La app se compila, pero no podrá conectar:\n" +
      "  mostrará «Falta configurar la conexión con el servidor». Véase docs/GUIA_APP_EN_TU_MOVIL.md.\n",
  );
}

const siguiente = join(raiz, "node_modules", "next", "dist", "bin", "next");
const r = spawnSync(process.execPath, [siguiente, "build", "--webpack"], {
  cwd: raiz,
  stdio: "inherit",
  env: { ...process.env, KANTEN_BUILD: "app", NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: clave },
});
process.exit(r.status ?? 1);
