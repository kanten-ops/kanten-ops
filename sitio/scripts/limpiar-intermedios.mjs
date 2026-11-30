#!/usr/bin/env node
// Borra sitio/.next tras exportar. La exportación ya está en node_modules/.cache/sitio-estatico y los
// intermedios de .next harían que el ESLint de la raíz del repositorio analizara código generado.
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
rmSync(fileURLToPath(new URL("../.next", import.meta.url)), { recursive: true, force: true });
