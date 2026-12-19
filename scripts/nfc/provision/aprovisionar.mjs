#!/usr/bin/env node
// Punto de entrada de la herramienta de provisión de etiquetas NTAG 424 DNA. La lógica está en cli.mjs. Ver LEEME.md.
import { main } from "./cli.mjs";

process.exitCode = await main(process.argv.slice(2));
