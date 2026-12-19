import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "out-app/**",
    // Proyectos nativos generados por Capacitor (Gradle, Xcode). No son código de la aplicación.
    "android/**",
    "ios/**",
    "build/**",
    // Exportación estática del sitio público: código generado, no fuente.
    "sitio/out/**",
    "node_modules/**",
    // Los scripts de docs/ generan los PDF y las imágenes de los documentos. No son código de la aplicación.
    "docs/**",
    // Banco de pruebas de la subetapa 1.4. No es código de la aplicación.
    "experimentos/**",
    // Punto de entrada de la función de borde en Deno (importaciones npm:, global Deno). Su lógica
    // está en supabase/functions/_shared, que sí se analiza.
    "supabase/functions/dispositivos/**",
    "supabase/functions/acceso/**",
    // Punto de entrada de la función de borde del asistente (Deno, importaciones npm:). Su lógica
    // está en supabase/functions/_shared/asistente.ts, que sí se analiza.
    "supabase/functions/asistente/**",
    // Punto de entrada de la función de borde del alta pública (Deno, importaciones npm:). Su lógica está en _shared/alta_publica.ts.
    "supabase/functions/alta-publica/**",
    // Función de borde del asistente externo y sus adaptadores del Vercel AI SDK (Deno, importaciones npm:). Su lógica
    // está en _shared/ia_externa_*.ts, que sí se analiza; los adaptadores se prueban bajo Deno con un proveedor simulado.
    "supabase/functions/asistente-externo/**",
    "supabase/functions/_shared/ia_externa_proveedores.ts",
    "supabase/functions/_shared/ia_externa_proveedores.deno_test.ts",
    // Punto de entrada de la función de borde de la llave del teléfono (Deno). Su lógica está en _shared/passkey.ts.
    "supabase/functions/fichaje-passkey/**",
    "supabase/functions/fichaje-foto/**",
    // Punto de entrada de la función de borde del fichaje con etiqueta NFC (Deno). Su lógica está en _shared/fichaje_nfc.ts.
    "supabase/functions/fichaje-nfc/**",
    "scripts/e2e-fichaje/deno-lanzador.ts",
    "scripts/e2e-ia/deno-lanzador.ts",
    // Punto de entrada de la función de borde del archivo público de visitas (Deno). Su lógica está en _shared/archivo_publico.ts.
    "supabase/functions/publico-visita-archivo/**",
    "supabase/functions/ronda-lectura/**",
    "next-env.d.ts",
    "public/sw.js",
    "public/maplibre-gl-worker.mjs",
    "public/swe-worker-*.js",
  ]),
]);
