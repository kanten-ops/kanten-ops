// Prueba de que la plataforma web se declara bien y de que la implementación en memoria sigue
// disponible desde web.ts. El contrato completo de ProveedorAlmacen está en almacen.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Plataforma, ProveedorAlmacen } from "./tipos.ts";
import { crearAlmacenMemoria, plataformaWeb } from "./web.ts";

test("la plataforma web declara que no es nativa", () => {
  const p: Plataforma = plataformaWeb;
  assert.equal(p.nombre, "web");
  assert.equal(p.nativa, false);
});

test("el almacén en memoria se obtiene también desde web.ts", async () => {
  const a: ProveedorAlmacen = crearAlmacenMemoria();
  await a.poner("eventos", "e1", { n: 1 });
  assert.deepEqual(await a.obtener("eventos", "e1"), { n: 1 });
});

test("el almacén en memoria rechaza valores que no son JSON", async () => {
  const a = crearAlmacenMemoria();
  await assert.rejects(a.poner("c", "f", () => 1));
});
