import assert from "node:assert/strict";
import { test } from "node:test";
import { diasDeSemana, minutosNetos, montarRejilla, SIN_ASIGNAR, type Filtros } from "./rejilla.ts";
import type { Celda, Trabajador } from "./tipos.ts";
import { instanteDe } from "./tiempo.ts";

const TZ = "Europe/Madrid";
const lunes = "2026-12-14";
const t = (id: string, nombre: string, estado = "activo"): Trabajador => ({
  id, worker_ref: `ref-${id}`, sede_id: "s", estado, caduca_en: null, con_cuenta: false, nombre,
});
const celda = (id: string, ref: string | null, dia: string, ini: string, fin: string, puesto: string | null = null, desc = 0): Celda => ({
  id, worker_ref: ref, inicio: instanteDe(dia, ini, TZ), fin: instanteDe(dia, fin, TZ), puesto_id: puesto, descanso_min: desc, nota: null, estado: "nuevo",
});
const sinFiltro: Filtros = { equipoId: null, puestoId: null, texto: "" };
const trabajadores = [t("1", "Ana"), t("2", "Luis"), t("3", "Baja", "baja")];

test("siete días desde el lunes", () => {
  assert.deepEqual(diasDeSemana(lunes), ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
});

test("las horas netas restan el descanso", () => {
  assert.equal(minutosNetos(celda("a", "x", lunes, "08:00", "16:00", null, 30)), 450);
  assert.equal(minutosNetos(celda("a", "x", lunes, "08:00", "16:00")), 480);
});

test("una fila por persona activa, con sus turnos en su día y el total", () => {
  const m = montarRejilla({
    desde: lunes, tz: TZ, trabajadores, miembros: [], ausencias: [], filtros: sinFiltro,
    celdas: [celda("a", "ref-1", lunes, "08:00", "16:00", null, 30), celda("b", "ref-1", "2026-12-15", "08:00", "12:00"), celda("c", "ref-2", lunes, "14:00", "22:00")],
  });
  assert.deepEqual(m.filas.map((f) => f.trabajador?.nombre), ["Ana", "Luis"]);
  assert.equal(m.filas[0]!.celdas[lunes]!.length, 1);
  assert.equal(m.filas[0]!.minutos, 450 + 240);
  assert.deepEqual(m.totales[0], { minutos: 450 + 480, personas: 2 });
  assert.deepEqual(m.totales[1], { minutos: 240, personas: 1 });
});

test("el día de un turno es el día local de la sede, no el de UTC", () => {
  const m = montarRejilla({
    desde: lunes, tz: TZ, trabajadores, miembros: [], ausencias: [], filtros: sinFiltro,
    celdas: [celda("a", "ref-1", lunes, "00:30", "06:00")], // 23:30 UTC del domingo anterior
  });
  assert.equal(m.filas[0]!.celdas[lunes]!.length, 1);
});

test("los turnos sin asignar van a su fila y no cuentan como persona", () => {
  const m = montarRejilla({
    desde: lunes, tz: TZ, trabajadores, miembros: [], ausencias: [], filtros: sinFiltro,
    celdas: [celda("a", null, lunes, "08:00", "16:00"), celda("b", null, lunes, "16:00", "20:00")],
  });
  assert.equal(m.sinAsignar.clave, SIN_ASIGNAR);
  assert.equal(m.sinAsignar.celdas[lunes]!.length, 2);
  assert.equal(m.totales[0]!.personas, 0);
  assert.equal(m.totales[0]!.minutos, 720);
});

test("el filtro por equipo deja solo a sus miembros y oculta el sin asignar", () => {
  const m = montarRejilla({
    desde: lunes, tz: TZ, trabajadores, ausencias: [],
    miembros: [{ equipo_id: "e1", trabajador_id: "2", sede_id: "s" }],
    filtros: { ...sinFiltro, equipoId: "e1" },
    celdas: [celda("a", "ref-1", lunes, "08:00", "16:00"), celda("b", "ref-2", lunes, "08:00", "16:00"), celda("c", null, lunes, "08:00", "16:00")],
  });
  assert.deepEqual(m.filas.map((f) => f.trabajador?.nombre), ["Luis"]);
  assert.equal(m.sinAsignar.celdas[lunes]!.length, 0);
  assert.equal(m.ocultos, 2);
});

test("el filtro por puesto deja los turnos de ese puesto y las personas que los tienen", () => {
  const m = montarRejilla({
    desde: lunes, tz: TZ, trabajadores, miembros: [], ausencias: [], filtros: { ...sinFiltro, puestoId: "p1" },
    celdas: [celda("a", "ref-1", lunes, "08:00", "16:00", "p1"), celda("b", "ref-2", lunes, "08:00", "16:00", "p2"), celda("c", null, lunes, "08:00", "16:00", "p1")],
  });
  assert.deepEqual(m.filas.map((f) => f.trabajador?.nombre), ["Ana"]);
  assert.equal(m.sinAsignar.celdas[lunes]!.length, 1);
  assert.equal(m.ocultos, 1);
});

test("el filtro de texto busca por nombre sin distinguir mayúsculas", () => {
  const m = montarRejilla({
    desde: lunes, tz: TZ, trabajadores, miembros: [], ausencias: [], celdas: [], filtros: { ...sinFiltro, texto: "lu" },
  });
  assert.deepEqual(m.filas.map((f) => f.trabajador?.nombre), ["Luis"]);
});

test("las ausencias aprobadas se reparten por los días del rango", () => {
  const m = montarRejilla({
    desde: lunes, tz: TZ, trabajadores, miembros: [], celdas: [], filtros: sinFiltro,
    ausencias: [{ id: "x", worker_ref: "ref-1", clase: "solicitada", categoria: "vacaciones", desde: "2026-12-16", hasta: "2026-12-18", estado: "aprobada" }],
  });
  const dias = diasDeSemana(lunes);
  assert.deepEqual(dias.map((d) => m.filas[0]!.ausencias[d]!.length), [0, 0, 1, 1, 1, 0, 0]);
});

test("un turno de una persona de baja se muestra, no se pierde", () => {
  const m = montarRejilla({
    desde: lunes, tz: TZ, trabajadores, miembros: [], ausencias: [], filtros: sinFiltro,
    celdas: [celda("a", "ref-3", lunes, "08:00", "16:00")],
  });
  assert.equal(m.filas.some((f) => f.clave === "ref-3" && f.celdas[lunes]!.length === 1), true);
});
