import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BLOQUEADO_CON_GRACIA_VENCIDA, SIGUE_FUNCIONANDO, cuandoEn, describirCuentaAtras, fechaDeSede, formatearCuentaAtras, gravedad, hayBanda, horasEnPalabras,
  mensajeGracia, problemaDeHoras, problemaDeMotivo, problemaDeNota, puedeMarcar, relojDe, segundosHasta, textoBanda, tramoDe, ROTULO_EVENTO,
} from "./logica.ts";

test("la cuenta atrás parte de la hora del servidor y avanza con el reloj monótono, no con el del dispositivo", () => {
  const vence = "2026-12-22T14:00:00Z";
  const reloj = relojDe("2026-12-22T13:00:00Z", 5_000);
  assert.equal(segundosHasta(vence, reloj, 5_000), 3600, "al recibir la respuesta queda 1 hora");
  assert.equal(segundosHasta(vence, reloj, 65_000), 3540, "un minuto después quedan 59 minutos");
  assert.equal(segundosHasta(vence, reloj, 5_000 + 3_600_000), 0, "al vencer queda cero");
  assert.equal(segundosHasta(vence, reloj, 5_000 + 9_999_999), 0, "y nunca sale negativa");
});

test("una fecha ilegible o ausente no inventa tiempo", () => {
  const reloj = relojDe("2026-12-22T13:00:00Z", 0);
  assert.equal(segundosHasta(null, reloj, 0), 0);
  assert.equal(segundosHasta("mañana", reloj, 0), 0);
  assert.equal(relojDe("no es una fecha", 7).servidorMs, 0);
});

test("los tramos de aviso son los de 24, 6 y 1 hora, con sus bordes", () => {
  assert.equal(tramoDe(86401), null);
  assert.equal(tramoDe(86400), "24h");
  assert.equal(tramoDe(21601), "24h");
  assert.equal(tramoDe(21600), "6h");
  assert.equal(tramoDe(3601), "6h");
  assert.equal(tramoDe(3600), "1h");
  assert.equal(tramoDe(0), "1h");
});

test("la cuenta atrás se escribe con días, horas, minutos y segundos solo cuando hacen falta", () => {
  assert.equal(formatearCuentaAtras(259_200), "3 d 00 h 00 min 00 s");
  assert.equal(formatearCuentaAtras(90_061), "1 d 01 h 01 min 01 s");
  assert.equal(formatearCuentaAtras(3_723), "01 h 02 min 03 s");
  assert.equal(formatearCuentaAtras(62), "01 min 02 s");
  assert.equal(formatearCuentaAtras(9), "9 s");
  assert.equal(formatearCuentaAtras(0), "0 s");
  assert.equal(formatearCuentaAtras(-5), "0 s");
});

test("el lector de pantalla recibe palabras y sin segundos", () => {
  assert.equal(describirCuentaAtras(259_200), "3 días");
  assert.equal(describirCuentaAtras(90_061), "1 día y 1 hora");
  assert.equal(describirCuentaAtras(3_723), "1 hora y 2 minutos");
  assert.equal(describirCuentaAtras(3_600), "1 hora");
  assert.equal(describirCuentaAtras(180), "3 minutos");
  assert.equal(describirCuentaAtras(60), "1 minuto");
  assert.equal(describirCuentaAtras(30), "0 minutos");
  assert.equal(describirCuentaAtras(0), "0 minutos");
  assert.equal(describirCuentaAtras(2 * 86400 + 5 * 3600 + 300), "2 días y 5 horas");
});

test("la gravedad sube con el tramo y nunca depende solo del color", () => {
  assert.equal(gravedad("en_gracia", null), "info");
  assert.equal(gravedad("en_gracia", "24h"), "aviso");
  assert.equal(gravedad("en_gracia", "6h"), "aviso");
  assert.equal(gravedad("en_gracia", "1h"), "error");
  assert.equal(gravedad("vencida", null), "error");
  assert.equal(gravedad("aceptada", null), "ok");
  assert.equal(gravedad("sin_iniciar", null), "info");
});

test("la banda solo se enseña con la gracia en curso o vencida", () => {
  assert.equal(hayBanda("en_gracia"), true);
  assert.equal(hayBanda("vencida"), true);
  assert.equal(hayBanda("aceptada"), false);
  assert.equal(hayBanda("sin_iniciar"), false);
  assert.match(textoBanda("en_gracia", "2 días"), /quedan 2 días/);
  assert.match(textoBanda("vencida", ""), /confirma el acta/);
  assert.equal(textoBanda("aceptada", ""), "");
});

test("la hora de cada sede se escribe con su zona y sin convertirla otra vez", () => {
  assert.equal(fechaDeSede("2026-12-22T14:30:00", "Europe/Madrid"), "22-12-2026 14:30 (Europe/Madrid)");
  assert.equal(fechaDeSede("2026-12-22T13:30:00", "Atlantic/Canary"), "22-12-2026 13:30 (Atlantic/Canary)");
  assert.equal(fechaDeSede(null, "Europe/Madrid"), "");
  assert.equal(fechaDeSede("basura", "Europe/Madrid"), "");
  assert.notEqual(cuandoEn("2026-12-22T12:00:00Z", "Europe/Madrid"), cuandoEn("2026-12-22T12:00:00Z", "Atlantic/Canary"));
  assert.equal(cuandoEn(null, "Europe/Madrid"), "");
});

test("las horas se leen en días cuando son enteros", () => {
  assert.equal(horasEnPalabras(72), "72 horas (3 días)");
  assert.equal(horasEnPalabras(24), "24 horas (1 día)");
  assert.equal(horasEnPalabras(720), "720 horas (30 días)");
  assert.equal(horasEnPalabras(36), "36 horas");
});

test("validar horas: de 24 horas a 30 días, y de 1 hora en una prórroga", () => {
  assert.equal(problemaDeHoras(72), null);
  assert.equal(problemaDeHoras(24), null);
  assert.equal(problemaDeHoras(720), null);
  assert.ok(problemaDeHoras(23));
  assert.ok(problemaDeHoras(721));
  assert.ok(problemaDeHoras(72.5));
  assert.ok(problemaDeHoras(Number.NaN));
  assert.equal(problemaDeHoras(1, 1), null);
  assert.ok(problemaDeHoras(0, 1));
});

test("validar un motivo: de 10 a 500 caracteres y sin caracteres de control", () => {
  assert.ok(problemaDeMotivo("corto"));
  assert.ok(problemaDeMotivo("         corto       "));
  assert.equal(problemaDeMotivo("El cliente confirmó el nuevo plazo"), null);
  assert.ok(problemaDeMotivo("x".repeat(501)));
  assert.ok(problemaDeMotivo("motivo\ncon salto de línea"));
  assert.ok(problemaDeMotivo("motivo con dirección \u202E invertida"));
});

test("validar la nota de instalación: opcional, hasta 500 caracteres y sin caracteres de control", () => {
  assert.equal(problemaDeNota(""), null);
  assert.equal(problemaDeNota("Instalación hecha en las dos sedes"), null);
  assert.ok(problemaDeNota("x".repeat(501)));
  assert.ok(problemaDeNota("a\tb"));
});

test("marcar la instalación pide una modalidad que exista", () => {
  const r = { modalidades: [{ id: "guiada", nombre: "Guiada", horas: 72 }] };
  assert.equal(puedeMarcar(r, "guiada", ""), true);
  assert.equal(puedeMarcar(r, "otra", ""), false);
  assert.equal(puedeMarcar(r, "", ""), false);
  assert.equal(puedeMarcar(r, "guiada", "x".repeat(501)), false);
});

test("los errores del servidor se explican en castellano", () => {
  assert.match(mensajeGracia("42501", "gracia_vencida", "x"), /confirmar el acta/);
  assert.match(mensajeGracia("23505", "gracia_ya_iniciada", "x"), /Solo la plataforma/);
  assert.match(mensajeGracia("22023", "maximo_30_dias", "x"), /30 días/);
  assert.match(mensajeGracia("42501", null, "x"), /segundo factor/);
  assert.equal(mensajeGracia("XX000", null, "mensaje de la base"), "mensaje de la base");
});

test("el texto de la pantalla promete lo que hace el servidor y no usa guiones parentéticos", () => {
  const todos = [...BLOQUEADO_CON_GRACIA_VENCIDA, ...SIGUE_FUNCIONANDO, ...Object.values(ROTULO_EVENTO)].join(" ");
  assert.doesNotMatch(todos, /[\u2013\u2014]| - /);
  assert.match(SIGUE_FUNCIONANDO.join(" "), /fichaje/);
  assert.match(SIGUE_FUNCIONANDO.join(" "), /Ningún dato se borra/);
  assert.equal(BLOQUEADO_CON_GRACIA_VENCIDA.length, 3);
});
