#!/usr/bin/env node
// Comprobación de licencias de TODO el árbol de dependencias (directas y transitivas).
//
// Regla del proyecto (CLAUDE.md, sección 9, y plan de la fase 1, bloque A3):
// no se admiten dependencias AGPL, SSPL, GPL, BSL ni sin licencia. Las licencias
// permisivas pasan. Cualquier otra exige una excepción escrita, con motivo, en
// scripts/license-exceptions.json, que revisa una persona.
//
// Uso: node scripts/check-licenses.mjs [--sbom ruta.json]
//   Sin --sbom, genera un inventario CycloneDX temporal con todas las dependencias.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, "..");

const PERMITIDAS = new Set([
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "0BSD",
  "BlueOak-1.0.0",
  "CC0-1.0",
  "Unlicense",
  "Python-2.0",
]);

// Licencias que el proyecto prohíbe de forma expresa. LGPL no entra aquí: se trata como
// «no permitida sin excepción», porque exige una decisión escrita, no un rechazo automático.
const PROHIBIDA = /^(AGPL|SSPL|GPL|BUSL|BSL)/i;

function leerExcepciones() {
  const ruta = join(AQUI, "license-exceptions.json");
  const lista = JSON.parse(readFileSync(ruta, "utf8"));
  for (const e of lista) {
    for (const campo of ["paquete", "licencia", "motivo", "alcance"]) {
      if (typeof e[campo] !== "string" || e[campo].trim() === "") {
        throw new Error(`Excepción mal formada en license-exceptions.json: falta «${campo}» en ${JSON.stringify(e)}`);
      }
    }
  }
  return lista;
}

function coincide(patron, nombre) {
  return patron.endsWith("*") ? nombre.startsWith(patron.slice(0, -1)) : nombre === patron;
}

// Evalúa una expresión SPDX sencilla: OR, AND, paréntesis y WITH.
function evaluar(expresion, aceptable) {
  const fichas = expresion
    .replace(/\(/g, " ( ")
    .replace(/\)/g, " ) ")
    .split(/\s+/)
    .filter(Boolean)
    .map((f) => (/^(or|and|with)$/i.test(f) ? f.toUpperCase() : f));
  let i = 0;
  const atomo = () => {
    const f = fichas[i++];
    if (f === "(") {
      const v = alternativas();
      i++; // cierra el paréntesis
      return v;
    }
    if (f === undefined) return false;
    let v = aceptable(f);
    if (fichas[i] === "WITH") i += 2; // «GPL-2.0 WITH Classpath-exception» se evalúa por la licencia base
    return v;
  };
  const conjuncion = () => {
    let v = atomo();
    while (fichas[i] === "AND") {
      i++;
      const r = atomo();
      v = v && r;
    }
    return v;
  };
  const alternativas = () => {
    let v = conjuncion();
    while (fichas[i] === "OR") {
      i++;
      const r = conjuncion();
      v = v || r;
    }
    return v;
  };
  return alternativas();
}

function licenciaDe(componente) {
  const entradas = componente.licenses ?? [];
  const textos = entradas.map((l) => l.expression ?? l.license?.id ?? l.license?.name).filter(Boolean);
  // Varias entradas se tratan como obligaciones acumuladas, la lectura más estricta.
  return textos.length ? textos.join(" AND ") : null;
}

function cargarInventario() {
  const i = process.argv.indexOf("--sbom");
  if (i !== -1 && process.argv[i + 1]) {
    return JSON.parse(readFileSync(process.argv[i + 1], "utf8"));
  }
  const dir = mkdtempSync(join(tmpdir(), "kanten-licencias-"));
  const salida = join(dir, "inventario.json");
  try {
    execFileSync(
      join(RAIZ, "node_modules", ".bin", "cyclonedx-npm"),
      ["--output-format", "JSON", "--output-file", salida],
      { cwd: RAIZ, stdio: ["ignore", "ignore", "pipe"] },
    );
    return JSON.parse(readFileSync(salida, "utf8"));
  } catch (e) {
    console.error("ERROR: no se pudo generar el inventario de dependencias.");
    console.error(String(e.stderr ?? e.message ?? e).split("\n").slice(0, 6).join("\n"));
    process.exit(2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const excepciones = leerExcepciones();
const inventario = cargarInventario();
const componentes = inventario.components ?? [];

const fallos = [];
const usadas = new Set();
let conExcepcion = 0;

for (const c of componentes) {
  const nombre = c.group ? `${c.group}/${c.name}` : c.name;
  const id = `${nombre}@${c.version}`;
  const lic = licenciaDe(c);

  if (!lic) {
    fallos.push(`${id}: no declara licencia. Un paquete sin licencia no se puede usar.`);
    continue;
  }
  if (evaluar(lic, (t) => PERMITIDAS.has(t))) continue;

  const ex = excepciones.find((e) => coincide(e.paquete, nombre) && e.licencia === lic);
  if (ex) {
    usadas.add(ex);
    conExcepcion++;
    continue;
  }

  const prohibida = lic.split(/[\s()]+/).some((t) => PROHIBIDA.test(t));
  fallos.push(
    prohibida
      ? `${id}: licencia ${lic}, PROHIBIDA por el proyecto (AGPL, SSPL, GPL y BSL no se incorporan).`
      : `${id}: licencia ${lic}, que no está en la lista de permitidas ni tiene excepción escrita en scripts/license-exceptions.json.`,
  );
}

// Una excepción que ya no se usa es ruido que debe retirarse, porque una excepción vieja
// podría amparar mañana un paquete distinto.
const sobrantes = excepciones.filter((e) => !usadas.has(e));

console.log(`Licencias comprobadas: ${componentes.length} paquetes, ${conExcepcion} con excepción escrita.`);
if (sobrantes.length) {
  console.log("Aviso: excepciones que ya no se usan y conviene retirar:");
  for (const e of sobrantes) console.log(`  - ${e.paquete} (${e.licencia})`);
}
if (fallos.length) {
  console.error(`\nFALLO de licencias: ${fallos.length} paquete(s) no permitido(s).`);
  for (const f of fallos) console.error(`  - ${f}`);
  // Dentro de GitHub Actions, cada fallo sale también como aviso visible en la propia ejecución.
  if (process.env.GITHUB_ACTIONS === "true") {
    for (const f of fallos) console.error(`::error title=Licencia no permitida::${f}`);
  }
  process.exit(1);
}
console.log("OK: todas las licencias son permitidas o tienen excepción escrita.");
