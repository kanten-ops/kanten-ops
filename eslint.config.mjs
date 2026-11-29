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
    "node_modules/**",
    // Los scripts de docs/ generan los PDF y las imágenes de los documentos. No son código de la aplicación.
    "docs/**",
    // Banco de pruebas de la subetapa 1.4. No es código de la aplicación.
    "experimentos/**",
    "next-env.d.ts",
    "public/sw.js",
    "public/swe-worker-*.js",
  ]),
]);
