import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "node_modules/**",
    // Los scripts de docs/ generan los PDF y las imágenes de los documentos. No son código de la aplicación.
    "docs/**",
    "next-env.d.ts",
    "public/sw.js",
    "public/swe-worker-*.js",
  ]),
]);
