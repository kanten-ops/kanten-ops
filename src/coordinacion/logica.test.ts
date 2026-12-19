import assert from "node:assert/strict";
import { test } from "node:test";
import { PANTALLAS_COORDINACION, coberturaDe, fichaCorta, haceCuanto, resumenCoordinacion, rondaAsignable, urgentes, turnosDeHoy } from "./logica.ts";
import { datosVacios, type DatosPanel } from "../paneles/datos.ts";
import type { Celda } from "../lib/tipos.ts";
import type { TurnoAbierto } from "../planificacion/tipos.ts";
import type { IncidenciaFila } from "../pausas/tipos.ts";
import type { Alerta, FilaSeguimiento } from "../rondas/tipos.ts";

const AHORA = Date.parse("2026-12-19T10:00:00Z"); // 11:00 en Madrid
const ronda = (o: Partial<FilaSeguimiento>): FilaSeguimiento => ({
  id: "r", nombre: "Ronda", sede_id: "s1", ruta_id: "ru", inicio_previsto: "2026-12-19T09:00:00Z", fin_previsto: "2026-12-19T11:00:00Z", estado: "programada", situacion: "programada",
  worker_ref: null, trabajador: null, sin_asignar: true, iniciada_en: null, cerrada_en: null, marcas: [], prorroga_min: 0, puntos_total: 4, puntos_leidos: 0, obligatorios_pendientes: 4, siguiente: null, alertas_abiertas: 0, ...o,
});
const alerta = (id: number, severidad: Alerta["severidad"], creada_en: string, estado: Alerta["estado"] = "abierta"): Alerta => ({
  id, sede_id: "s1", ronda_id: null, punto_id: null, worker_ref: null, tipo: "ronda_omitida", severidad, detalle: {}, estado, creada_en, reconocida_en: null, cerrada_en: null, comentario: null, avisos: 0,
});
const incidencia = (id: string, detectada_en: string, estado: IncidenciaFila["estado"] = "abierta"): IncidenciaFila => ({
  id, sede_id: "s1", worker_ref: "w", dia: "2026-12-19", tipo: "sin_salida", ref: null, detalle: {}, detectada_en, estado,
} as IncidenciaFila);

test("el resumen cuenta lo que hay y deja en nulo lo que no se pudo pedir", () => {
  const d: DatosPanel = {
    ...datosVacios(),
    resumen: { desde: "", hasta: "", sede_id: null, rol: "dispatcher", truncado: false, trabajadores: 20, presentes: 7, presentes_por_sede: [], fichajes_hoy: { entradas: 9, salidas: 2 }, horas_diarias: [] },
    alertas: [alerta(1, "critica", "2026-12-19T09:00:00Z"), alerta(2, "aviso", "2026-12-19T09:30:00Z")],
    rondas: { evaluado_en: null, ahora: "", resumen: {}, alertas_abiertas: 2, rondas: [ronda({ id: "1", situacion: "en_curso", estado: "en_curso", sin_asignar: false }), ronda({ id: "2", situacion: "retrasada", estado: "programada" }), ronda({ id: "3" }), ronda({ id: "4", estado: "completada", situacion: "completada", sin_asignar: true })] },
  };
  const abiertos = [{ fin: "2026-12-19T12:00:00Z" }, { fin: "2026-12-19T08:00:00Z" }] as TurnoAbierto[];
  const r = resumenCoordinacion(d, abiertos, AHORA);
  assert.equal(r.presentes, 7);
  assert.equal(r.entradasHoy, 9);
  assert.equal(r.alertas, 2);
  assert.equal(r.alertasCriticas, 1);
  assert.equal(r.rondasEnCurso, 1);
  assert.equal(r.rondasRetrasadas, 1);
  assert.equal(r.rondasSinAsignar, 2, "una ronda completada sin asignar ya no es asignable");
  assert.equal(r.turnosSinCubrir, 1, "un turno abierto que ya terminó no se cuenta");
  assert.equal(r.incidencias, null, "sin el módulo de pausas no hay dato y no es un cero");
  assert.equal(r.ausentesHoy, null);
  const v = resumenCoordinacion(datosVacios(), null, AHORA);
  assert.equal(v.presentes, null);
  assert.equal(v.turnosSinCubrir, null);
  assert.equal(v.rondasEnCurso, null);
});

test("lo urgente pone primero las alertas críticas, luego las de alerta, las incidencias y los avisos", () => {
  const u = urgentes(
    [alerta(1, "aviso", "2026-12-19T09:50:00Z"), alerta(2, "critica", "2026-12-19T08:00:00Z"), alerta(3, "alerta", "2026-12-19T09:00:00Z"), alerta(4, "critica", "2026-12-19T09:00:00Z", "reconocida")],
    [incidencia("x", "2026-12-19T09:55:00Z"), incidencia("y", "2026-12-19T09:00:00Z", "resuelta")],
  );
  assert.deepEqual(u.map((x) => x.id), ["a2", "a3", "ix", "a1"]);
  assert.equal(urgentes([], [], 3).length, 0);
  assert.equal(urgentes(null, null).length, 0);
  const muchas = Array.from({ length: 10 }, (_, i) => alerta(i + 10, "alerta", `2026-12-19T0${i}:00:00Z`));
  assert.equal(urgentes(muchas, null, 4).length, 4);
});

test("los turnos de hoy se sitúan en el día de la sede y se clasifican por la hora", () => {
  const c = (id: string, inicio: string, fin: string, worker: string | null, estado: Celda["estado"] = "publicado"): Celda => ({ id, worker_ref: worker, inicio, fin, puesto_id: null, descanso_min: 0, nota: null, estado });
  const celdas = [
    c("manana", "2026-12-19T06:00:00Z", "2026-12-19T09:00:00Z", "w1"),
    c("ahora", "2026-12-19T09:00:00Z", "2026-12-19T13:00:00Z", "w2"),
    c("tarde", "2026-12-19T14:00:00Z", "2026-12-19T18:00:00Z", null),
    c("ayer-noche", "2026-12-18T22:00:00Z", "2026-12-19T06:00:00Z", "w3"),
    c("borrador", "2026-12-19T15:00:00Z", "2026-12-19T19:00:00Z", "w4", "nuevo"),
    c("manana-dia-siguiente", "2026-12-20T06:00:00Z", "2026-12-20T09:00:00Z", "w5"),
  ];
  const t = turnosDeHoy(celdas, "s1", "Europe/Madrid", AHORA);
  assert.deepEqual(t.map((x) => [x.id, x.situacion]), [["manana", "terminado"], ["ahora", "en_curso"], ["tarde", "pendiente"]]);
  assert.deepEqual(coberturaDe(t), { total: 3, asignados: 2, sinAsignar: 1, enCurso: 1, pendientes: 1, terminados: 1 });
  assert.equal(coberturaDe([]).total, 0);
});

test("un turno de noche entra en el día en que empieza, en la zona horaria de la sede", () => {
  const noche: Celda = { id: "n", worker_ref: "w", inicio: "2026-12-19T22:00:00Z", fin: "2026-12-20T06:00:00Z", puesto_id: null, descanso_min: 0, nota: null, estado: "publicado" };
  // 23:00 en Madrid del día 19; en Canarias son las 22:00 del mismo día 19.
  assert.equal(turnosDeHoy([noche], "s", "Europe/Madrid", AHORA).length, 1);
  assert.equal(turnosDeHoy([noche], "s", "Atlantic/Canary", AHORA).length, 1);
  assert.equal(turnosDeHoy([noche], "s", "Asia/Tokyo", AHORA).length, 0, "en Tokio ese turno empieza el día 20 y hoy es 19");
});

test("el dispatcher no ve nombres: una ficha corta identifica sin decir quién es", () => {
  assert.equal(fichaCorta("3f2a9c1e-5b7d-4e86-9a10-2c4d6e8f0a12"), "Ficha 3f2a9c");
  assert.equal(fichaCorta(null), "Sin asignar");
  assert.equal(fichaCorta("3f2a9c1e-5b7d-4e86-9a10-2c4d6e8f0a12", "Ana"), "Ana");
});

test("solo se asigna una ronda que no ha empezado", () => {
  assert.equal(rondaAsignable(ronda({ estado: "programada" })), true);
  for (const estado of ["en_curso", "completada", "incompleta", "omitida", "cancelada"] as const) assert.equal(rondaAsignable(ronda({ estado })), false, estado);
});

test("el tiempo transcurrido se dice en minutos, horas y días", () => {
  assert.equal(haceCuanto("2026-12-19T09:59:40Z", AHORA), "ahora mismo");
  assert.equal(haceCuanto("2026-12-19T09:55:00Z", AHORA), "hace 5 min");
  assert.equal(haceCuanto("2026-12-19T07:00:00Z", AHORA), "hace 3 h");
  assert.equal(haceCuanto("2026-12-18T09:00:00Z", AHORA), "hace 1 día");
  assert.equal(haceCuanto("2026-12-15T09:00:00Z", AHORA), "hace 4 días");
});

test("las cinco pantallas del dispatcher existen una vez y solo el chat pide módulo", () => {
  assert.equal(new Set(PANTALLAS_COORDINACION.map((p) => p.href)).size, 5);
  assert.deepEqual(PANTALLAS_COORDINACION.filter((p) => p.modulo).map((p) => [p.href, p.modulo]), [["/consola/coordinacion/mensajes", "equipo"]]);
});
