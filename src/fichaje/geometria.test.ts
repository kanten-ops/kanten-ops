import assert from "node:assert/strict";
import { test } from "node:test";
import { circuloComoAnillo, evaluarLocal } from "./geometria.ts";
import type { GeocercaVigente } from "./tipos.ts";

const poli: GeocercaVigente = { fuente: "poligono", tipo: "poligono", modo: "exigir", version: 1,
  anillo: [[-3.704, 40.4165], [-3.703, 40.4165], [-3.703, 40.4175], [-3.704, 40.4175], [-3.704, 40.4165]] };

test("polígono: dentro, fuera y precisión que no permite decidir", () => {
  assert.equal(evaluarLocal(poli, { lat: 40.417, lon: -3.7035, precisionM: 9 }).resultado, "dentro");
  assert.equal(evaluarLocal(poli, { lat: 40.42, lon: -3.7035, precisionM: 9 }).resultado, "fuera");
  assert.equal(evaluarLocal(poli, { lat: 40.417, lon: -3.7035, precisionM: 400 }).resultado, "desconocida");
  assert.equal(evaluarLocal(poli, null).resultado, "desconocida");
});

test("círculo: la distancia es al borde", () => {
  const c: GeocercaVigente = { fuente: "sede", tipo: "circulo", centro: [-3.70379, 40.416775], radio_m: 200, modo: "avisar", version: 0 };
  const r = evaluarLocal(c, { lat: 40.416775, lon: -3.70379, precisionM: 5 });
  assert.equal(r.resultado, "dentro");
  assert.equal(r.distanciaM, 200);
  assert.equal(evaluarLocal(c, { lat: 40.4200, lon: -3.70379, precisionM: 5 }).resultado, "fuera");
});

test("el círculo como anillo está cerrado y a la distancia pedida", () => {
  const a = circuloComoAnillo([-3.70379, 40.416775], 100, 24);
  assert.equal(a.length, 25);
  assert.deepEqual(a[0], a[24]);
});
