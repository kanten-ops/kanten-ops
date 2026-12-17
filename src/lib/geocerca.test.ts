import assert from "node:assert/strict";
import { test } from "node:test";
import { distanciaM, evaluarGeocerca } from "./geocerca.ts";

const puertaDelSol = { latitud: 40.416775, longitud: -3.70379 };
const zona = { ...puertaDelSol, radioM: 200 };

test("distancia conocida: Madrid a Barcelona ronda los 505 km", () => {
  const d = distanciaM(puertaDelSol, { latitud: 41.385064, longitud: 2.173404 });
  assert.ok(d > 500_000 && d < 510_000, String(d));
  assert.equal(distanciaM(puertaDelSol, puertaDelSol), 0);
});

test("cien metros al norte son unos cien metros", () => {
  const d = distanciaM(puertaDelSol, { latitud: puertaDelSol.latitud + 0.0009, longitud: puertaDelSol.longitud });
  assert.ok(d > 99 && d < 101, String(d));
});

test("dentro, fuera y desconocida según la precisión", () => {
  assert.equal(evaluarGeocerca({ ...puertaDelSol, precisionM: 20 }, zona), "dentro");
  // 1.1 km al norte con 30 m de precisión: claramente fuera.
  assert.equal(evaluarGeocerca({ latitud: puertaDelSol.latitud + 0.01, longitud: puertaDelSol.longitud, precisionM: 30 }, zona), "fuera");
  // En el borde con mucha imprecisión no se puede decidir.
  assert.equal(evaluarGeocerca({ latitud: puertaDelSol.latitud + 0.0017, longitud: puertaDelSol.longitud, precisionM: 150 }, zona), "desconocida");
  // Dentro por poco, pero con una precisión peor que el radio: no se afirma.
  assert.equal(evaluarGeocerca({ ...puertaDelSol, precisionM: 500 }, zona), "desconocida");
});

test("sin posición o sin zona, desconocida", () => {
  assert.equal(evaluarGeocerca(null, zona), "desconocida");
  assert.equal(evaluarGeocerca({ ...puertaDelSol, precisionM: 10 }, null), "desconocida");
});
