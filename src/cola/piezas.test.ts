// Piezas pequeñas de la cola: identificadores, recibo y contrato del contenido frente a la migración.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CLAVES_PERMITIDAS, componerContenido } from "./contenido.ts";
import { aBase64, desdeBase64, uuidV4, uuidV7 } from "./identificadores.ts";
import { ALFABETO_RECIBO, codigoRecibo, horaMinuto, textoRecibo, type Recibo } from "./recibo.ts";
import { datosEvento } from "./ayudas-prueba.ts";

test("uuidV7: formato, versión, variante y orden por tiempo", () => {
  const a = uuidV7(1_000);
  const b = uuidV7(2_000);
  for (const u of [a, b]) assert.match(u, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.ok(a < b, "un UUID v7 posterior se ordena después");
  const ms = Date.UTC(2026, 11, 1);
  const u = uuidV7(ms);
  assert.equal(parseInt(u.slice(0, 8) + u.slice(9, 13), 16), ms, "48 bits de milisegundos al principio");
  assert.match(uuidV4(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(new Set(Array.from({ length: 2000 }, () => uuidV7(5))).size, 2000, "sin colisiones en el mismo milisegundo");
});

test("base64 de ida y vuelta, también con muchos bytes", () => {
  const b = Uint8Array.from({ length: 70_000 }, (_, i) => (i * 7919) % 256);
  assert.deepEqual(desdeBase64(aBase64(b)), b);
});

test("código del recibo: formato de la maqueta, sin caracteres ambiguos y estable por evento", () => {
  assert.ok(!/[IO01]/.test(ALFABETO_RECIBO));
  assert.equal(ALFABETO_RECIBO.length, 32);
  const id = uuidV7();
  assert.match(codigoRecibo(id), /^[A-HJ-NP-Z2-9]{2}-[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(codigoRecibo(id), codigoRecibo(id));
  assert.equal(codigoRecibo("00000000-0000-7000-8000-000000000000"), "AA-AAAA");
  assert.equal(codigoRecibo("00000000-0000-7000-8000-ffffffffffff"), "99-9999");
  const distintos = new Set(Array.from({ length: 1000 }, () => codigoRecibo(uuidV7())));
  assert.ok(distintos.size > 990, "30 bits: colisiones muy raras en mil eventos");
});

test("texto del recibo con los textos de la maqueta y la hora en HH:MM", () => {
  const base: Recibo = { event_id: uuidV7(), codigo: "AB-CDEF", event_type: "entrada", estado: "pendiente", guardado_en: 0, enviado_en: null, motivo: null };
  assert.equal(textoRecibo(base), "Guardado en tu móvil, pendiente de envío");
  assert.equal(textoRecibo({ ...base, estado: "enviando" }), "Guardado en tu móvil, pendiente de envío");
  const enviado = { ...base, estado: "enviado" as const, enviado_en: Date.UTC(2026, 11, 1, 7, 5) };
  assert.equal(textoRecibo(enviado, undefined, "Europe/Madrid"), "Guardado en tu móvil, enviado a las 08:05");
  assert.equal(horaMinuto(Date.UTC(2026, 6, 1, 22, 59), "Europe/Madrid"), "00:59");
  assert.equal(textoRecibo({ ...base, estado: "rechazado", motivo: "x" }), "Guardado en tu móvil, no aceptado por el servidor");
});

test("las claves permitidas coinciden con las de ledger.extraer en la migración", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20261127000100_libro_inmutable.sql", import.meta.url), "utf8");
  const bloque = /v_permitidas constant text\[\] := array\[([\s\S]*?)\];/.exec(sql)?.[1];
  assert.ok(bloque, "se encontró la lista en la migración");
  const claves = [...bloque.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  assert.deepEqual(claves, [...CLAVES_PERMITIDAS]);
});

test("el contenido tiene orden de claves fijo: los mismos datos dan los mismos bytes", () => {
  const aparato = {
    event_id: uuidV7(),
    device_id: uuidV4(),
    device_seq: 3,
    device_prev_hash: "a".repeat(64),
    boot_id: uuidV4(),
    t_mono: 12,
    t_wall: "2026-12-01T09:00:00.000Z",
  };
  const uno = componerContenido(datosEvento({ geocerca: "dentro", precision_m: 15 }), aparato);
  const dos = componerContenido({ precision_m: 15, geocerca: "dentro", ...datosEvento() }, { ...aparato });
  assert.equal(uno, dos);
  assert.deepEqual(Object.keys(JSON.parse(uno)), CLAVES_PERMITIDAS.filter((k) => k in JSON.parse(uno)));
});
