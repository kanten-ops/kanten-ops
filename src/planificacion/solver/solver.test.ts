import assert from "node:assert/strict";
import { test } from "node:test";
import { instanteDe } from "../../lib/tiempo.ts";
import { resolver } from "./busqueda.ts";
import type { DatosSolver, DatosTrabajador, DatosCelda } from "./modelo.ts";

const TZ = "Europe/Madrid";
const LUNES = "2026-12-21";
const dia = (n: number) => { const d = new Date(`${LUNES}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const t = (ref: string, extra: Partial<DatosTrabajador> = {}): DatosTrabajador => ({ worker_ref: ref, nombre: ref, contrato: null, competencias: [], preferencias: [], bolsa_min: 0, ...extra });
const celda = (id: string, d: number, ini: string, fin: string, ref: string | null = null, puesto: string | null = null, desc = 0): DatosCelda => ({
  id, worker_ref: ref, inicio: instanteDe(dia(d), ini, TZ), fin: instanteDe(fin > ini ? dia(d) : dia(d + 1), fin, TZ), puesto_id: puesto, descanso_min: desc,
});
const base = (trabajadores: DatosTrabajador[], celdas: DatosCelda[], extra: Partial<DatosSolver> = {}): DatosSolver => ({
  cuadrante: { id: "c", sede_id: "s", desde: LUNES, hasta: dia(6), zona_horaria: TZ },
  politica: { descanso_min_entre_jornadas_h: 11, pausa_min_misma_jornada_min: 60, jornada_max_h: 12 },
  puestos: [{ id: "p1", nombre: "Jardín", descanso_min: 30 }, { id: "p2", nombre: "Piscina", descanso_min: 0 }],
  trabajadores, celdas, contexto: [], ausencias: [], necesidades: [], ...extra,
});
const OP = { semilla: 7, iteraciones: 4000, modo: "asignar" as const };

test("asigna todos los turnos abiertos y respeta el descanso entre jornadas", () => {
  // Turnos de noche seguidos de turnos de mañana: nadie puede encadenarlos con menos de 11 h.
  const celdas = [celda("a", 0, "22:00", "06:00"), celda("b", 1, "07:00", "15:00"), celda("c", 1, "22:00", "06:00"), celda("d", 2, "07:00", "15:00")];
  const r = resolver(base([t("ana"), t("luis")], celdas), OP);
  assert.equal(r.resumen.sin_cubrir, 0);
  assert.equal(r.puntuacion.factible, true);
  const quien = (id: string) => r.asignaciones.find((x) => x.celda_id === id)?.worker_ref;
  assert.notEqual(quien("a"), quien("b"), "la noche del lunes y la mañana del martes (dos horas después) no van a la misma persona");
  assert.notEqual(quien("c"), quien("d"));
});

test("misma semilla, misma propuesta; el resultado no depende del orden de ejecución", () => {
  const celdas = Array.from({ length: 14 }, (_, i) => celda(`x${i}`, Math.floor(i / 2), i % 2 === 0 ? "07:00" : "15:00", i % 2 === 0 ? "15:00" : "23:00"));
  const d = base([t("a"), t("b"), t("c")], celdas);
  const r1 = resolver(d, OP);
  const r2 = resolver(d, OP);
  assert.deepEqual(r1.asignaciones, r2.asignaciones);
  assert.equal(r1.puntuacion.blandas, r2.puntuacion.blandas);
});

test("no asigna a quien está ausente y lo explica cuando nadie puede", () => {
  const celdas = [celda("a", 0, "08:00", "16:00")];
  const aus = [{ worker_ref: "ana", desde: dia(0), hasta: dia(0), clase: "solicitada", franja: "dia_completo" as const, hora_desde: null, hora_hasta: null }];
  const r1 = resolver(base([t("ana"), t("luis")], celdas, { ausencias: aus }), OP);
  assert.equal(r1.asignaciones[0]?.worker_ref, "luis");
  const r2 = resolver(base([t("ana")], celdas, { ausencias: aus }), OP);
  assert.equal(r2.resumen.sin_cubrir, 1);
  assert.equal(r2.puntuacion.factible, false);
  assert.deepEqual(r2.sin_cubrir[0]?.motivos[0]?.restricciones, ["no_disponible"]);
});

test("la media jornada de la mañana de una ausencia no bloquea la tarde", () => {
  const aus = [{ worker_ref: "ana", desde: dia(0), hasta: dia(0), clase: "solicitada", franja: "manana" as const, hora_desde: null, hora_hasta: null }];
  const r = resolver(base([t("ana")], [celda("tarde", 0, "15:00", "21:00")], { ausencias: aus }), OP);
  assert.equal(r.asignaciones[0]?.worker_ref, "ana");
  const r2 = resolver(base([t("ana")], [celda("mañana", 0, "08:00", "14:00")], { ausencias: aus }), OP);
  assert.equal(r2.resumen.sin_cubrir, 1);
});

test("solo asigna un puesto a quien lo tiene entre sus competencias", () => {
  const celdas = [celda("a", 0, "08:00", "16:00", null, "p2"), celda("b", 1, "08:00", "16:00", null, "p1")];
  const r = resolver(base([t("ana", { competencias: ["p1"] }), t("luis", { competencias: ["p2"] })], celdas), OP);
  const quien = (id: string) => r.asignaciones.find((x) => x.celda_id === id)?.worker_ref;
  assert.equal(quien("a"), "luis");
  assert.equal(quien("b"), "ana");
});

test("tiene en cuenta los turnos fijos y los publicados de alrededor", () => {
  // Luis cerró el domingo anterior hasta las 23:00: el lunes a las 07:00 no tiene 11 h de descanso.
  const ctx = [{ worker_ref: "luis", inicio: instanteDe(dia(-1), "15:00", TZ), fin: instanteDe(dia(-1), "23:00", TZ), descanso_min: 0 }];
  const r = resolver(base([t("luis"), t("ana")], [celda("a", 0, "07:00", "15:00")], { contexto: ctx }), OP);
  assert.equal(r.asignaciones[0]?.worker_ref, "ana");
  // Un turno fijo de Ana el lunes lo ocupa: el abierto del mismo horario no se le asigna.
  const r2 = resolver(base([t("ana"), t("luis")], [celda("fijo", 0, "07:00", "15:00", "ana"), celda("abierto", 0, "07:00", "15:00")]), OP);
  assert.equal(r2.asignaciones.find((x) => x.celda_id === "abierto")?.worker_ref, "luis");
  assert.equal(r2.asignaciones.some((x) => x.celda_id === "fijo"), false, "los turnos con persona no se tocan");
});

test("equilibra las horas entre personas y acerca a cada una a su contrato", () => {
  const celdas = Array.from({ length: 10 }, (_, i) => celda(`x${i}`, i % 5, "08:00", "16:00", null, null, 30));
  const ds = base([t("a", { contrato: { horas_semana: 15, anualizado: false } }), t("b", { contrato: { horas_semana: 30, anualizado: false } }), t("c")], celdas);
  const r = resolver(ds, { ...OP, iteraciones: 12000 });
  const m = Object.fromEntries(r.resumen.minutos_por_persona.map((x) => [x.worker_ref, x.minutos]));
  assert.ok((m.b ?? 0) > (m.a ?? 0), "quien tiene más horas de contrato hace más turnos");
  assert.equal(r.resumen.sin_cubrir, 0);
});

test("un contrato anualizado no se persigue semana a semana", () => {
  const celdas = Array.from({ length: 5 }, (_, i) => celda(`x${i}`, i, "08:00", "16:00"));
  const r = resolver(base([t("a", { contrato: { horas_semana: 10, anualizado: true } }), t("b")], celdas), OP);
  assert.equal(r.hallazgos.some((h) => h.restriccion === "horas_de_contrato" && h.worker_ref === "a"), false);
});

test("respeta los días que la persona prefiere evitar si hay alternativa", () => {
  const r = resolver(base([t("a", { preferencias: [{ dia_semana: 0, tipo: "evitar" }] }), t("b")], [celda("lun", 0, "08:00", "16:00")]), OP);
  assert.equal(r.asignaciones[0]?.worker_ref, "b");
});

test("modo necesidades: crea los turnos que faltan para cubrir la franja y los asigna", () => {
  const nec = [{ id: "n1", sede_id: "s", dia_semana: 0, fecha: null, hora_inicio: "08:00", hora_fin: "14:00", puesto_id: null, personas: 2, vigente_desde: null, vigente_hasta: null }];
  const r = resolver(base([t("a"), t("b"), t("c")], [celda("fijo", 0, "08:00", "14:00", "a")], { necesidades: nec }), { ...OP, modo: "necesidades" });
  assert.equal(r.resumen.turnos_nuevos, 1);
  assert.equal(r.nuevas.length, 1);
  assert.notEqual(r.nuevas[0]?.worker_ref, null);
  assert.notEqual(r.nuevas[0]?.worker_ref, "a", "no duplica a quien ya cubre la franja");
});

test("sin turnos variables devuelve una propuesta vacía y factible", () => {
  const r = resolver(base([t("a")], [celda("fijo", 0, "08:00", "16:00", "a")]), OP);
  assert.equal(r.asignaciones.length, 0);
  assert.equal(r.puntuacion.factible, true);
});

test("explica la puntuación por restricción", () => {
  const r = resolver(base([t("a", { contrato: { horas_semana: 40, anualizado: false } }), t("b")], [celda("x", 0, "08:00", "12:00")]), OP);
  assert.ok(r.resumen.restricciones.some((x) => x.restriccion === "horas_de_contrato"));
  assert.ok(r.hallazgos.every((h) => typeof h.detalle === "string" && h.detalle.length > 0));
});

test("un cuadrante grande se resuelve en un tiempo razonable", () => {
  const celdas: DatosCelda[] = [];
  for (let d = 0; d < 7; d++) for (const [i, f] of [["06:00", "14:00"], ["14:00", "22:00"], ["22:00", "06:00"]] as const) for (let k = 0; k < 4; k++) celdas.push(celda(`c${d}-${i}-${k}`, d, i, f));
  const tr = Array.from({ length: 24 }, (_, i) => t(`p${i}`, { contrato: { horas_semana: 36, anualizado: false } }));
  const ini = Date.now();
  const r = resolver(base(tr, celdas), { semilla: 3, iteraciones: 8000, modo: "asignar", tiempoMaxMs: 8000 });
  assert.ok(Date.now() - ini < 15000, "tarda menos de 15 s");
  assert.equal(r.resumen.sin_cubrir, 0);
  assert.equal(r.puntuacion.duras, 0);
});
