import assert from "node:assert/strict";
import { test } from "node:test";
import { ajustarAPaso, apilarEnCarriles, desplazarConAjuste, filaDeY, marcasEscala, tiempoAX, vistaDeDias, xATiempo } from "./linea-tiempo.ts";

const TZ = "Europe/Madrid";
const h = (iso: string) => Date.parse(iso);

test("tiempo y píxeles son lineales y reversibles", () => {
  const v = vistaDeDias("2026-12-14", 7, TZ, 1008);
  assert.equal(tiempoAX(v.inicio, v), 0);
  assert.equal(tiempoAX(v.fin, v), 1008);
  const t = h("2026-12-16T10:00:00Z");
  assert.ok(Math.abs(xATiempo(tiempoAX(t, v), v) - t) < 1);
});

test("el arrastre ajusta el inicio a 15 minutos y conserva la duración", () => {
  const v = vistaDeDias("2026-12-14", 1, TZ, 24 * 40); // 40 px por hora
  const ini = h("2026-12-14T07:00:00Z");
  const fin = h("2026-12-14T15:00:00Z");
  // 17 px son 25,5 min: se ajusta a 30.
  const r = desplazarConAjuste(ini, fin, 17, v, 15);
  assert.equal(r.inicio - ini, 30 * 60_000);
  assert.equal(r.fin - r.inicio, 8 * 3_600_000);
  assert.equal(ajustarAPaso(v.inicio + 8 * 60_000, v, 15), v.inicio + 15 * 60_000);
});

test("los turnos solapados se apilan en carriles y los contiguos comparten carril", () => {
  const e = [
    { id: "a", inicio: h("2026-12-14T08:00:00Z"), fin: h("2026-12-14T12:00:00Z") },
    { id: "b", inicio: h("2026-12-14T10:00:00Z"), fin: h("2026-12-14T14:00:00Z") },
    { id: "c", inicio: h("2026-12-14T12:00:00Z"), fin: h("2026-12-14T16:00:00Z") },
    { id: "d", inicio: h("2026-12-14T11:00:00Z"), fin: h("2026-12-14T13:00:00Z") },
  ];
  const r = apilarEnCarriles(e);
  assert.equal(r.carril.a, 0);
  assert.equal(r.carril.b, 1);
  assert.equal(r.carril.c, 0); // a termina justo cuando c empieza
  assert.equal(r.carril.d, 2);
  assert.equal(r.carriles, 3);
  assert.equal(apilarEnCarriles([]).carriles, 1);
});

test("las marcas de escala se adaptan al zoom y marcan la medianoche local", () => {
  const dia = marcasEscala(vistaDeDias("2026-12-14", 1, TZ, 24 * 60), TZ);
  assert.equal(dia.length, 24);
  assert.equal(marcasEscala(vistaDeDias("2026-12-14", 1, TZ, 24 * 40), TZ).length, 12, "a 40 px por hora las marcas van cada 2 h");
  assert.equal(dia[0]!.mayor, true);
  assert.equal(dia[0]!.etiqueta, "14/12");
  assert.equal(dia[8]!.etiqueta, "08:00");
  const semana = marcasEscala(vistaDeDias("2026-12-14", 7, TZ, 7 * 24 * 6), TZ);
  assert.equal(semana.filter((m) => m.mayor).length, 7);
  assert.ok(semana.length < 7 * 24, "con menos zoom hay menos marcas por día");
  for (let i = 1; i < semana.length; i++) assert.ok(semana[i]!.x > semana[i - 1]!.x);
});

test("el día del cambio de hora de octubre dura 25 horas y sus marcas siguen siendo locales", () => {
  const v = vistaDeDias("2026-10-25", 1, TZ, 25 * 40);
  assert.equal((v.fin - v.inicio) / 3_600_000, 25);
  const m = marcasEscala(v, TZ);
  assert.equal(m[0]!.etiqueta, "25/10");
  assert.ok(m.every((x) => x.x >= 0 && x.x < v.ancho));
});

test("la fila bajo una coordenada se acota a los extremos", () => {
  assert.equal(filaDeY(10, [30, 50, 30]), 0);
  assert.equal(filaDeY(35, [30, 50, 30]), 1);
  assert.equal(filaDeY(500, [30, 50, 30]), 2);
  assert.equal(filaDeY(-5, [30, 50, 30]), 0);
});
