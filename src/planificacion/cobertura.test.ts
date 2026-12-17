import assert from "node:assert/strict";
import { test } from "node:test";
import { instanteDe } from "../lib/tiempo.ts";
import { calcularCobertura, huecosDeCobertura, necesidadesDelDia, resumenPorDia } from "./cobertura.ts";
import type { NecesidadFila } from "./tipos.ts";

const TZ = "Europe/Madrid";
const LUNES = "2026-12-21";
const nec = (extra: Partial<NecesidadFila>): NecesidadFila => ({
  id: "n", sede_id: "s", dia_semana: 0, fecha: null, hora_inicio: "08:00", hora_fin: "14:00", puesto_id: null, personas: 2, vigente_desde: null, vigente_hasta: null, ...extra,
});
const c = (ref: string | null, ini: string, fin: string, puesto: string | null = null) => ({ worker_ref: ref, inicio: instanteDe(LUNES, ini, TZ), fin: instanteDe(LUNES, fin, TZ), puesto_id: puesto });

test("las necesidades recurrentes caen en su día de la semana y respetan la vigencia", () => {
  assert.equal(necesidadesDelDia([nec({})], "2026-12-21").length, 1);
  assert.equal(necesidadesDelDia([nec({})], "2026-12-22").length, 0);
  assert.equal(necesidadesDelDia([nec({ vigente_desde: "2027-01-01" })], "2026-12-21").length, 0);
  assert.equal(necesidadesDelDia([nec({ dia_semana: null, fecha: "2026-12-24" })], "2026-12-24").length, 1);
});

test("déficit y exceso se miden en el peor y el mejor momento de la franja", () => {
  const f = calcularCobertura({ necesidades: [nec({})], dias: [LUNES], tz: TZ, celdas: [c("a", "08:00", "14:00"), c("b", "10:00", "14:00")] });
  assert.equal(f.length, 1);
  assert.equal(f[0]?.minimo, 1);
  assert.equal(f[0]?.maximo, 2);
  assert.equal(f[0]?.deficit, 1);
  assert.equal(f[0]?.exceso, 0);
  const g = calcularCobertura({ necesidades: [nec({})], dias: [LUNES], tz: TZ, celdas: [c("a", "08:00", "14:00"), c("b", "08:00", "14:00"), c("d", "09:00", "11:00")] });
  assert.equal(g[0]?.deficit, 0);
  assert.equal(g[0]?.exceso, 1);
});

test("los turnos sin persona no cubren, salvo que se pida", () => {
  const celdas = [c("a", "08:00", "14:00"), c(null, "08:00", "14:00")];
  assert.equal(calcularCobertura({ necesidades: [nec({})], dias: [LUNES], tz: TZ, celdas })[0]?.minimo, 1);
  assert.equal(calcularCobertura({ necesidades: [nec({})], dias: [LUNES], tz: TZ, celdas, incluirSinAsignar: true })[0]?.minimo, 2);
});

test("una necesidad con puesto solo cuenta turnos de ese puesto", () => {
  const f = calcularCobertura({ necesidades: [nec({ puesto_id: "p" })], dias: [LUNES], tz: TZ, celdas: [c("a", "08:00", "14:00", "p"), c("b", "08:00", "14:00", "q")] });
  assert.equal(f[0]?.minimo, 1);
});

test("los huecos son tramos continuos en los que falta una persona", () => {
  const h = huecosDeCobertura({ necesidades: [nec({})], dias: [LUNES], tz: TZ, celdas: [c("a", "08:00", "11:00"), c("b", "08:00", "14:00")] });
  assert.equal(h.length, 1);
  assert.equal(h[0]?.inicio, instanteDe(LUNES, "11:00", TZ));
  assert.equal(h[0]?.fin, instanteDe(LUNES, "14:00", TZ));
  const vacio = huecosDeCobertura({ necesidades: [nec({})], dias: [LUNES], tz: TZ, celdas: [] });
  assert.equal(vacio.length, 2);
});

test("el resumen por día recoge el peor déficit", () => {
  const f = calcularCobertura({ necesidades: [nec({}), nec({ id: "m", hora_inicio: "16:00", hora_fin: "20:00", personas: 3 })], dias: [LUNES, "2026-12-22"], tz: TZ, celdas: [c("a", "08:00", "14:00"), c("b", "08:00", "14:00")] });
  const r = resumenPorDia(f, [LUNES, "2026-12-22"]);
  assert.equal(r[LUNES]?.deficit, 3);
  assert.equal(r[LUNES]?.hay, true);
  assert.equal(r["2026-12-22"]?.hay, false);
});
