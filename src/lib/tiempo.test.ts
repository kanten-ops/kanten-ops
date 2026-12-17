import assert from "node:assert/strict";
import { test } from "node:test";
import {
  diaSemana, diasEntre, fechaLocal, formatearDuracion, horaLocal, instanteDe, lunesDe, minutosEntre, moverADia, rangoSemana, sumarDias,
} from "./tiempo.ts";

const MAD = "Europe/Madrid";

test("el lunes de cualquier día de la semana", () => {
  assert.equal(lunesDe("2026-12-17"), "2026-12-14"); // jueves
  assert.equal(lunesDe("2026-12-14"), "2026-12-14");
  assert.equal(lunesDe("2026-12-20"), "2026-12-14"); // domingo
  assert.equal(lunesDe("2027-01-01"), "2026-12-28"); // cambio de año
  assert.equal(diaSemana("2026-12-14"), 0);
  assert.equal(diaSemana("2026-12-20"), 6);
});

test("sumar días cruza meses y años, y diasEntre es su inversa", () => {
  assert.equal(sumarDias("2026-12-30", 3), "2027-01-02");
  assert.equal(sumarDias("2024-02-28", 2), "2024-03-01");
  assert.equal(diasEntre("2026-12-14", "2026-12-20"), 6);
  assert.equal(diasEntre("2026-12-20", "2026-12-14"), -6);
});

test("una hora local de invierno y una de verano pasan a UTC con su desfase", () => {
  assert.equal(instanteDe("2026-12-14", "08:00", MAD), "2026-12-14T07:00:00.000Z");
  assert.equal(instanteDe("2026-07-14", "08:00", MAD), "2026-07-14T06:00:00.000Z");
  assert.equal(instanteDe("2026-12-14", "08:00", "UTC"), "2026-12-14T08:00:00.000Z");
  assert.equal(instanteDe("2026-12-14", "08:00", "America/Mexico_City"), "2026-12-14T14:00:00.000Z");
});

test("el cambio de hora de primavera y de otoño", () => {
  // 29-03-2026: a las 02:00 locales se pasa a las 03:00. A las 09:00 ya es CEST (UTC+2).
  assert.equal(instanteDe("2026-03-29", "09:00", MAD), "2026-03-29T07:00:00.000Z");
  assert.equal(instanteDe("2026-03-28", "23:30", MAD), "2026-03-28T22:30:00.000Z");
  // 25-10-2026: a las 03:00 locales se vuelve a las 02:00. A las 09:00 ya es CET (UTC+1).
  assert.equal(instanteDe("2026-10-25", "09:00", MAD), "2026-10-25T08:00:00.000Z");
});

test("fecha y hora locales son la inversa de instanteDe, también cuando el día local difiere del UTC", () => {
  const i = instanteDe("2026-12-14", "00:30", MAD); // 23:30 UTC del día anterior
  assert.equal(i, "2026-12-13T23:30:00.000Z");
  assert.equal(fechaLocal(i, MAD), "2026-12-14");
  assert.equal(horaLocal(i, MAD), "00:30");
  assert.equal(fechaLocal(i, "UTC"), "2026-12-13");
  for (const h of ["00:00", "07:15", "12:00", "23:59"]) assert.equal(horaLocal(instanteDe("2026-06-01", h, MAD), MAD), h);
});

test("mover un turno a otro día conserva la hora local, también al cruzar un cambio de hora", () => {
  const i = instanteDe("2026-03-27", "08:00", MAD);
  const j = moverADia(i, MAD, "2026-03-30");
  assert.equal(horaLocal(j, MAD), "08:00");
  assert.equal(fechaLocal(j, MAD), "2026-03-30");
  assert.equal(minutosEntre(i, j), 3 * 24 * 60 - 60);
});

test("duraciones y rangos de semana", () => {
  assert.equal(formatearDuracion(510), "8 h 30 min");
  assert.equal(formatearDuracion(45), "45 min");
  assert.equal(formatearDuracion(480), "8 h");
  assert.equal(rangoSemana("2026-12-14"), "14 – 20 dic 2026");
  assert.equal(rangoSemana("2026-12-28"), "28 dic 2026 – 3 ene 2027");
  assert.equal(rangoSemana("2026-11-30"), "30 nov – 6 dic 2026");
});
