// Pruebas de la comprobación de licencias. Se ejecutan con: npm test
// Cada caso fabrica un inventario falso y comprueba que la regla lo acepta o lo rechaza.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "check-licenses.mjs");

function comprobar(componentes) {
  const dir = mkdtempSync(join(tmpdir(), "kanten-test-"));
  const ruta = join(dir, "inventario.json");
  writeFileSync(ruta, JSON.stringify({ components: componentes }));
  try {
    const r = spawnSync(process.execPath, [SCRIPT, "--sbom", ruta], { encoding: "utf8" });
    return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const paquete = (name, licencia, extra = {}) => ({
  name,
  version: "1.0.0",
  licenses: licencia === null ? [] : [{ expression: licencia }],
  ...extra,
});

test("acepta licencias permisivas", () => {
  const r = comprobar([paquete("a", "MIT"), paquete("b", "Apache-2.0"), paquete("c", "ISC")]);
  assert.equal(r.codigo, 0);
});

test("rechaza una dependencia AGPL con mensaje claro", () => {
  const r = comprobar([paquete("pieza-agpl", "AGPL-3.0-only")]);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /pieza-agpl@1\.0\.0/);
  assert.match(r.salida, /PROHIBIDA/);
});

test("rechaza GPL, SSPL y BSL", () => {
  for (const lic of ["GPL-3.0-or-later", "SSPL-1.0", "BUSL-1.1"]) {
    const r = comprobar([paquete("x", lic)]);
    assert.equal(r.codigo, 1, lic);
    assert.match(r.salida, /PROHIBIDA/, lic);
  }
});

test("rechaza un paquete sin licencia", () => {
  const r = comprobar([paquete("sin-licencia", null)]);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /no declara licencia/);
});

test("LGPL sin excepción escrita se rechaza, pero no como prohibida", () => {
  const r = comprobar([paquete("pieza-lgpl", "LGPL-3.0-or-later")]);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /excepción escrita/);
  assert.doesNotMatch(r.salida, /PROHIBIDA/);
});

test("una alternativa permitida dentro de OR basta", () => {
  assert.equal(comprobar([paquete("o", "(MIT OR GPL-3.0-only)")]).codigo, 0);
});

test("con AND deben ser todas permitidas", () => {
  assert.equal(comprobar([paquete("y", "MIT AND GPL-3.0-only")]).codigo, 1);
});

test("una excepción solo ampara su licencia exacta", () => {
  // axe-core tiene excepción para MPL-2.0. Si mañana cambiara a GPL, debe fallar.
  assert.equal(comprobar([paquete("axe-core", "MPL-2.0")]).codigo, 0);
  assert.equal(comprobar([paquete("axe-core", "GPL-3.0-only")]).codigo, 1);
});

test("la excepción de un paquete no ampara a otro con el mismo tipo de licencia", () => {
  assert.equal(comprobar([paquete("otro-paquete", "MPL-2.0")]).codigo, 1);
});
