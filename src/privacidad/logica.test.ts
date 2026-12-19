import assert from "node:assert/strict";
import { test } from "node:test";
import { DETALLE_MAX, decisionesPosibles, diasHastaVencer, esDerecho, esFinal, fechaLarga, problemaDeResolucion, validarSolicitud } from "./logica.ts";

test("solo se piden derechos que existen", () => {
  for (const d of ["acceso", "rectificacion", "supresion", "limitacion", "oposicion", "portabilidad"]) assert.equal(esDerecho(d), true);
  for (const d of ["", "venganza", null, undefined, 3]) assert.equal(esDerecho(d), false);
});

test("validar una solicitud: derecho conocido y detalle de hasta 2000 caracteres", () => {
  assert.deepEqual(validarSolicitud("acceso", ""), {});
  assert.deepEqual(validarSolicitud("acceso", "x".repeat(DETALLE_MAX)), {});
  assert.ok(validarSolicitud("acceso", "x".repeat(DETALLE_MAX + 1)).detalle);
  assert.ok(validarSolicitud("otra", "").derecho);
});

test("resolver exige explicar la decisión; pasar a en trámite no", () => {
  assert.equal(problemaDeResolucion("en_tramite", ""), null);
  for (const e of ["prorrogada", "resuelta", "denegada"] as const) {
    assert.ok(problemaDeResolucion(e, "   ok "), `${e} con nota corta`);
    assert.equal(problemaDeResolucion(e, "Te enviamos la copia."), null);
  }
  assert.ok(problemaDeResolucion("resuelta", "x".repeat(1001)));
});

test("las decisiones posibles: una cerrada no se reabre y la prórroga se da una sola vez", () => {
  assert.deepEqual(decisionesPosibles({ estado: "resuelta", prorrogada: false }), []);
  assert.deepEqual(decisionesPosibles({ estado: "denegada", prorrogada: true }), []);
  assert.deepEqual(decisionesPosibles({ estado: "recibida", prorrogada: false }), ["en_tramite", "prorrogada", "resuelta", "denegada"]);
  assert.deepEqual(decisionesPosibles({ estado: "en_tramite", prorrogada: false }), ["prorrogada", "resuelta", "denegada"]);
  assert.deepEqual(decisionesPosibles({ estado: "prorrogada", prorrogada: true }), ["en_tramite", "resuelta", "denegada"]);
  assert.equal(esFinal("resuelta"), true);
  assert.equal(esFinal("en_tramite"), false);
});

test("días hasta el vencimiento: positivos antes, negativos después", () => {
  const ahora = Date.parse("2027-01-10T12:00:00Z");
  assert.equal(diasHastaVencer("2027-01-20T12:00:00Z", ahora), 10);
  assert.equal(diasHastaVencer("2027-01-10T18:00:00Z", ahora), 1);
  assert.equal(diasHastaVencer("2027-01-05T12:00:00Z", ahora), -5);
});

test("la fecha se escribe en castellano y en la zona de Madrid", () => {
  assert.equal(fechaLarga("2027-01-15T23:30:00Z"), "16 de enero de 2027");
});
