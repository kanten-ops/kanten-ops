import assert from "node:assert/strict";
import { test } from "node:test";
import { alertasDistintas, alertasPorTurno, resumenAlertas, textoAlertas } from "./alertas.ts";
import type { AlertaLegal } from "./tipos.ts";

const a = (o: Partial<AlertaLegal>): AlertaLegal => ({ worker_ref: "w1", turno_ref: "t1", regla: "jornada_maxima", texto: "Trabaja 10 h", valor_min: 600, limite_min: 540, dia: "2026-12-14", ...o });

test("agrupa por turno y deja fuera las alertas sin turno", () => {
  const lista = [a({}), a({ regla: "descanso_entre_jornadas", texto: "Descansa 8 h" }), a({ turno_ref: null, regla: "descanso_semanal", texto: "Sin descanso semanal" }), a({ turno_ref: "t2" })];
  const g = alertasPorTurno(lista);
  assert.deepEqual(Object.keys(g).sort(), ["t1", "t2"]);
  assert.equal(g.t1!.length, 2);
  assert.equal(textoAlertas(g.t1!), "Trabaja 10 h\nDescansa 8 h");
});

test("el resumen cuenta por regla y por persona", () => {
  const r = resumenAlertas([a({}), a({ worker_ref: "w2" }), a({ regla: "semana_maxima", texto: "47 h" })]);
  assert.equal(r.total, 3);
  assert.equal(r.personas, 2);
  assert.equal(r.porRegla.jornada_maxima, 2);
  assert.equal(r.porRegla.semana_maxima, 1);
});

test("la semana máxima repetida en cada turno de la semana se muestra una sola vez", () => {
  const rep = ["t1", "t2", "t3", "t4"].map((t, i) => a({ turno_ref: t, regla: "semana_maxima", texto: "Trabaja 47 h en la semana; el máximo es 40 h", dia: `2026-12-${14 + i}` }));
  assert.equal(alertasDistintas(rep).length, 1);
  // Una jornada máxima en dos turnos distintos sigue siendo dos avisos.
  assert.equal(alertasDistintas([a({}), a({ turno_ref: "t2" })]).length, 2);
});
