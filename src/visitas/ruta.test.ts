import assert from "node:assert/strict";
import { test } from "node:test";
import { ordenarPorCercania, ordenarPorHora, textoDistancia } from "./ruta.ts";

const p = (id: string, lat: number, lon: number, hora: string | null = null) => ({ id, punto: { latitud: lat, longitud: lon }, hora });

test("ordena desde la posición actual por la parada más cercana en cada paso", () => {
  const r = ordenarPorCercania([p("lejos", 37.45, -5.9), p("cerca", 37.39, -5.99), p("medio", 37.41, -5.95)], { latitud: 37.389, longitud: -5.99 });
  assert.deepEqual(r.orden, ["cerca", "medio", "lejos"]);
  assert.equal(r.tramosM.length, 3);
  assert.ok(r.totalM > 5000);
});

test("2-opt corrige el cruce que deja el vecino más próximo", () => {
  // Cuatro puntos en cuadrado: cualquier orden con cruce es más largo que el perímetro abierto.
  const cuadro = [p("a", 0, 0), p("c", 0.01, 0.01), p("b", 0, 0.01), p("d", 0.01, 0)];
  const r = ordenarPorCercania(cuadro, { latitud: 0, longitud: -0.001 });
  const largo = (ids: string[]) => ordenarPorCercania(ids.map((i) => cuadro.find((c) => c.id === i)!), { latitud: 0, longitud: -0.001 }).totalM;
  assert.ok(largo(r.orden) <= largo(["a", "c", "b", "d"]));
  assert.equal(new Set(r.orden).size, 4);
});

test("sin posición de origen empieza por la primera de la lista y las visitas sin coordenadas van al final por hora", () => {
  const r = ordenarPorCercania([{ id: "x", punto: null, hora: "12:00" }, p("a", 1, 1), { id: "y", punto: null, hora: "09:00" }, p("b", 1.1, 1.1)], null);
  assert.deepEqual(r.orden, ["a", "b", "y", "x"]);
  assert.equal(r.tramosM[2], null);
});

test("es determinista y no pierde paradas", () => {
  const ps = Array.from({ length: 12 }, (_, i) => p(`p${i}`, 37 + Math.sin(i) * 0.05, -6 + Math.cos(i * 2) * 0.05));
  const a = ordenarPorCercania(ps, { latitud: 37, longitud: -6 });
  assert.deepEqual(a, ordenarPorCercania(ps, { latitud: 37, longitud: -6 }));
  assert.equal(a.orden.length, 12);
});

test("por hora y rótulos de distancia", () => {
  assert.deepEqual(ordenarPorHora([p("b", 0, 0, "10:00"), p("a", 0, 0, "08:30"), p("c", 0, 0, null)]), ["a", "b", "c"]);
  assert.equal(textoDistancia(430), "430 m");
  assert.equal(textoDistancia(2340), "2,3 km");
  assert.equal(textoDistancia(null), "");
});
