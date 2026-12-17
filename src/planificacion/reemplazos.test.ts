import assert from "node:assert/strict";
import { test } from "node:test";
import { instanteDe } from "../lib/tiempo.ts";
import { huecosPorCubrir, sugerirReemplazos } from "./reemplazos.ts";
import type { DatosCelda, DatosSolver, DatosTrabajador } from "./solver/modelo.ts";

const TZ = "Europe/Madrid";
const LUNES = "2026-12-21";
const dia = (n: number) => { const d = new Date(`${LUNES}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const t = (ref: string, extra: Partial<DatosTrabajador> = {}): DatosTrabajador => ({ worker_ref: ref, nombre: ref.toUpperCase(), contrato: null, competencias: [], preferencias: [], bolsa_min: 0, ...extra });
const celda = (id: string, d: number, ini: string, fin: string, ref: string | null, puesto: string | null = null, desc = 0): DatosCelda => ({
  id, worker_ref: ref, inicio: instanteDe(dia(d), ini, TZ), fin: instanteDe(fin > ini ? dia(d) : dia(d + 1), fin, TZ), puesto_id: puesto, descanso_min: desc,
});
const base = (trabajadores: DatosTrabajador[], celdas: DatosCelda[], extra: Partial<DatosSolver> = {}): DatosSolver => ({
  cuadrante: { id: "c", sede_id: "s", desde: LUNES, hasta: dia(6), zona_horaria: TZ },
  politica: { descanso_min_entre_jornadas_h: 11, pausa_min_misma_jornada_min: 60, jornada_max_h: 12 },
  puestos: [{ id: "p1", nombre: "Jardín", descanso_min: 30 }], trabajadores, celdas, contexto: [], ausencias: [], necesidades: [], ...extra,
});

test("un candidato con otro turno a la misma hora no es apto y el libre sí", () => {
  const d = base([t("ana"), t("luis"), t("eva")], [celda("x", 0, "08:00", "14:00", "ana"), celda("y", 0, "09:00", "13:00", "luis")]);
  const r = sugerirReemplazos(d, "x")!;
  assert.equal(r.candidatos.find((c) => c.worker_ref === "luis")!.apto, false);
  assert.match(r.candidatos.find((c) => c.worker_ref === "luis")!.razones[0]!.texto, /otro turno a esa hora/);
  assert.equal(r.candidatos[0]!.worker_ref, "eva", "la libre va la primera");
  assert.equal(r.candidatos[0]!.apto, true);
  assert.equal(r.candidatos.at(-1)!.worker_ref, "luis", "y quien no puede, la última");
});

test("no sugiere a quien incumpliría el descanso entre jornadas", () => {
  const d = base([t("ana"), t("luis"), t("eva")], [celda("x", 1, "07:00", "15:00", "ana"), celda("n", 0, "22:00", "06:00", "luis")]);
  const c = sugerirReemplazos(d, "x")!.candidatos;
  assert.equal(c.find((x) => x.worker_ref === "luis")!.apto, false);
  assert.match(c.find((x) => x.worker_ref === "luis")!.razones.map((r) => r.texto).join("|"), /descanso mínimo/);
});

test("quien está ausente ese día queda fuera y quien no tiene la competencia también", () => {
  const ausencia = { worker_ref: "luis", desde: dia(0), hasta: dia(0), clase: "solicitada", franja: "dia_completo" as const, hora_desde: null, hora_hasta: null };
  const d = base([t("ana"), t("luis"), t("eva", { competencias: ["p2"] }), t("pau", { competencias: ["p1"] })], [celda("x", 0, "08:00", "14:00", "ana", "p1")], { ausencias: [ausencia] });
  const c = sugerirReemplazos(d, "x")!.candidatos;
  assert.equal(c.find((x) => x.worker_ref === "luis")!.apto, false);
  assert.equal(c.find((x) => x.worker_ref === "eva")!.apto, false);
  assert.equal(c.find((x) => x.worker_ref === "pau")!.apto, true);
});

test("entre aptos va antes quien le falta para su contrato y se explica", () => {
  const d = base([t("ana"), t("falta", { contrato: { horas_semana: 40, anualizado: false } }), t("sobra", { contrato: { horas_semana: 6, anualizado: false } })],
    [celda("x", 0, "08:00", "14:00", "ana"), celda("s1", 1, "08:00", "14:00", "sobra")]);
  const c = sugerirReemplazos(d, "x")!.candidatos;
  assert.equal(c[0]!.worker_ref, "falta");
  assert.ok(c[0]!.razones.some((r) => r.tipo === "ventaja" && /contrato/.test(r.texto)));
  assert.ok(c.find((x) => x.worker_ref === "sobra")!.razones.some((r) => r.tipo === "aviso" && /horas extra/.test(r.texto)));
});

test("una preferencia de día mejora la posición y evitar la empeora", () => {
  const d = base([t("ana"), t("quiere", { preferencias: [{ dia_semana: 0, tipo: "preferir" }] }), t("evita", { preferencias: [{ dia_semana: 0, tipo: "evitar" }] })], [celda("x", 0, "08:00", "14:00", "ana")]);
  const c = sugerirReemplazos(d, "x")!.candidatos;
  assert.deepEqual(c.map((x) => x.worker_ref), ["quiere", "evita"]);
  assert.ok(c[1]!.razones.some((r) => /prefiere no trabajar/.test(r.texto)));
});

test("lo que la persona ya incumplía sin el turno no se le achaca al turno", () => {
  // Luis ya está solapado consigo mismo; añadirle un turno libre no es lo que lo rompe.
  const d = base([t("ana"), t("luis")], [celda("x", 3, "08:00", "14:00", "ana"), celda("a", 0, "08:00", "14:00", "luis"), celda("b", 0, "09:00", "13:00", "luis")]);
  const c = sugerirReemplazos(d, "x")!.candidatos;
  assert.equal(c[0]!.apto, true);
});

test("huecos: los turnos sin persona y los de quien tiene una ausencia que se cruza", () => {
  const ausencia = { worker_ref: "ana", desde: dia(1), hasta: dia(1), clase: "solicitada", franja: "manana" as const, hora_desde: null, hora_hasta: null };
  const d = base([t("ana"), t("luis")], [celda("a", 0, "08:00", "14:00", null), celda("b", 1, "08:00", "13:00", "ana"), celda("c", 1, "15:00", "20:00", "ana"), celda("d", 2, "08:00", "14:00", "luis")], { ausencias: [ausencia] });
  const h = huecosPorCubrir(d);
  assert.deepEqual(h.map((x) => `${x.celda_id}:${x.motivo}`), ["a:sin_asignar", "b:ausencia"]);
  assert.equal(h[1]!.nombre, "ANA");
});

test("un turno que no existe no devuelve nada", () => {
  assert.equal(sugerirReemplazos(base([t("ana")], []), "zzz"), null);
});
