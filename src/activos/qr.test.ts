import assert from "node:assert/strict";
import { test } from "node:test";
import { codigoDeQr, matrizQr, svgQr, textoQr } from "./qr.ts";

test("el código sale de cualquier forma de lo leído", () => {
  assert.equal(codigoDeQr("AC-000123"), "AC-000123");
  assert.equal(codigoDeQr("https://app.ejemplo.invalid/app/activos/ver?c=AC-000045"), "AC-000045");
  assert.equal(codigoDeQr(textoQr("AC-000777", "https://x.test")), "AC-000777");
  assert.equal(codigoDeQr("  ac-000009 "), "AC-000009");
  assert.equal(codigoDeQr("https://otra.web/producto/123"), null);
});

test("la matriz del QR es cuadrada, con los tres localizadores", () => {
  const m = matrizQr(textoQr("AC-000001"));
  assert.ok(m.length >= 21 && m.length % 4 === 1);
  assert.ok(m.every((f) => f.length === m.length));
  for (const [y, x] of [[0, 0], [0, m.length - 7], [m.length - 7, 0]] as const) {
    assert.equal(m[y]?.[x], true);
    assert.equal(m[y + 3]?.[x + 3], true);
    assert.equal(m[y + 1]?.[x + 1], false);
  }
});

test("el SVG lleva su margen y es determinista", () => {
  const a = svgQr("AC-000001");
  assert.equal(a, svgQr("AC-000001"));
  assert.ok(a.startsWith("<svg") && a.includes("viewBox"));
  assert.notEqual(a, svgQr("AC-000002"));
});
