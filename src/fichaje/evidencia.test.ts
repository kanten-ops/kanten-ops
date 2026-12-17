import assert from "node:assert/strict";
import { test } from "node:test";
import { compromisoPosicion, fotoRequerida, rutaFoto } from "./evidencia.ts";

test("el compromiso de posición coincide con el que calcula la base (format %s:%s:%s:%s)", async () => {
  // Valor calculado por PostgreSQL con la misma fórmula que api.fichar.
  const h = await compromisoPosicion("11111111-1111-4111-8111-111111111111", 40.417, -3.7035, 9);
  assert.equal(h, "bba1ebd82a35fff57032822f94bd022890c9f81da64e364de12f50bb1d0f6b68");
  assert.notEqual(h, await compromisoPosicion("11111111-1111-4111-8111-111111111111", 40.417, -3.7036, 9));
});

test("la foto: 0 % nunca, 100 % siempre y el resto, de forma estable por evento", async () => {
  assert.equal(await fotoRequerida("x", 0), false);
  assert.equal(await fotoRequerida("x", 100), true);
  // PostgreSQL da 36 para este evento: con 50 % toca foto, con 30 % no.
  assert.equal(await fotoRequerida("22222222-2222-4222-8222-222222222222", 50), true);
  assert.equal(await fotoRequerida("22222222-2222-4222-8222-222222222222", 30), false);
  let n = 0;
  for (let i = 0; i < 400; i++) if (await fotoRequerida(`e-${i}`, 25)) n++;
  assert.ok(n > 60 && n < 140, `con 25 % se pidió ${n} de 400`);
});

test("la ruta de la foto es cliente/sede/evento.jpg", () => {
  assert.equal(rutaFoto("t", "s", "e"), "t/s/e.jpg");
});
