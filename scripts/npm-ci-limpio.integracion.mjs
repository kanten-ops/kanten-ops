// Prueba de integración lenta (no entra en `npm test`): instala las dependencias desde cero con `npm ci` en
// un directorio temporal y comprueba que el Excel se genera y se vuelve a leer con el sustituto de unzipper.
//
// Por qué existe: exceljs depende de unzipper, que arrastra «buffers» y «chainsaw», dos paquetes sin licencia
// declarada. El repositorio los sustituye con el espacio de trabajo vendor/unzipper-stub (una implementación
// mínima de lo que exceljs usa). Si alguien cambia el árbol de dependencias y el sustituto deja de aplicarse,
// o exceljs deja de funcionar con él, esta prueba lo detecta. Uso: npm run prueba:npm-ci
//
// `npm ci` se ejecuta con --ignore-scripts: los scripts de instalación no intervienen en exceljs y en algunos
// entornos sin red completa se quedan colgados.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");

test("npm ci limpio: exceljs escribe y relee un Excel con el sustituto de unzipper", { timeout: 15 * 60_000 }, () => {
  const base = process.env.KANTEN_TMP || tmpdir();
  const dir = mkdtempSync(join(base, "kanten-npm-ci-"));
  try {
    for (const f of ["package.json", "package-lock.json"]) cpSync(join(raiz, f), join(dir, f));
    cpSync(join(raiz, "vendor"), join(dir, "vendor"), { recursive: true });
    const ci = spawnSync("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: dir, encoding: "utf8", timeout: 12 * 60_000 });
    assert.equal(ci.status, 0, `npm ci falló:\n${ci.stdout}\n${ci.stderr}`);

    // El árbol es el esperado: unzipper es el sustituto del repositorio y no se instaló el original ni sus dependencias sin licencia.
    const stub = join(dir, "node_modules", "unzipper");
    assert.ok(existsSync(stub), "falta node_modules/unzipper");
    assert.ok(lstatSync(stub).isSymbolicLink(), "node_modules/unzipper debería enlazar con vendor/unzipper-stub");
    assert.equal(realpathSync(stub), realpathSync(join(dir, "vendor", "unzipper-stub")));
    assert.ok(!existsSync(join(dir, "node_modules", "exceljs", "node_modules", "unzipper")), "exceljs lleva su propio unzipper");
    for (const sinLicencia of ["buffers", "chainsaw", "binary"]) assert.ok(!existsSync(join(dir, "node_modules", sinLicencia)), `se instaló ${sinLicencia}`);

    // Escribir y releer un Excel desde un proceso aparte, resolviendo exceljs desde el directorio limpio.
    const guion = `
      const ExcelJS = require("exceljs");
      (async () => {
        const w = new ExcelJS.Workbook();
        const h = w.addWorksheet("Variables");
        h.addRow(["Código", "Nombre", "Horas"]);
        h.addRow(["E-001", "Ana Prueba", 34]);
        h.addRow(["E-002", "Luis Prueba", 12.5]);
        const bytes = await w.xlsx.writeBuffer();
        if (!(bytes.byteLength > 1000)) throw new Error("Excel demasiado pequeño: " + bytes.byteLength);
        if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("No es un zip");
        const r = new ExcelJS.Workbook();
        await r.xlsx.load(bytes);
        const s = r.getWorksheet("Variables");
        const v = [s.getCell("A2").value, s.getCell("B3").value, s.getCell("C3").value];
        if (JSON.stringify(v) !== JSON.stringify(["E-001", "Luis Prueba", 12.5])) throw new Error("Releído: " + JSON.stringify(v));
        await w.xlsx.writeFile("salida.xlsx");
        const r2 = new ExcelJS.Workbook();
        await r2.xlsx.readFile("salida.xlsx");
        if (r2.getWorksheet("Variables").rowCount !== 3) throw new Error("Filas: " + r2.getWorksheet("Variables").rowCount);
        console.log("EXCEL_OK " + bytes.byteLength);
      })().catch((e) => { console.error(e); process.exit(1); });`;
    writeFileSync(join(dir, "excel.cjs"), guion);
    const x = spawnSync(process.execPath, ["excel.cjs"], { cwd: dir, encoding: "utf8", timeout: 120_000 });
    assert.equal(x.status, 0, `Excel falló:\n${x.stdout}\n${x.stderr}`);
    assert.match(x.stdout, /EXCEL_OK \d+/);
    assert.ok(readFileSync(join(dir, "salida.xlsx")).length > 1000);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
