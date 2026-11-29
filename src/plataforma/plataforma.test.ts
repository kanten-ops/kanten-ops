// Prueba de que las interfaces de plataforma se pueden implementar y de que la implementación web
// se comporta. Se ejecuta con `npm test` (Node 22 quita los tipos al cargar el archivo).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Plataforma, ProveedorAlmacen } from "./tipos.ts";
import { crearAlmacenMemoria, plataformaWeb } from "./web.ts";

test("la plataforma web declara que no es nativa", () => {
  const p: Plataforma = plataformaWeb;
  assert.equal(p.nombre, "web");
  assert.equal(p.nativa, false);
});

test("una implementación distinta cumple ProveedorAlmacen (comprobado por el compilador)", async () => {
  const filas = new Map<string, string>();
  const otra: ProveedorAlmacen = {
    async poner(c, id, v) {
      filas.set(`${c}/${id}`, JSON.stringify(v));
    },
    async obtener<T>(c: string, id: string) {
      const s = filas.get(`${c}/${id}`);
      return s === undefined ? undefined : (JSON.parse(s) as T);
    },
    async borrar(c, id) {
      filas.delete(`${c}/${id}`);
    },
    async listar<T>(c: string) {
      return [...filas.entries()].filter(([k]) => k.startsWith(`${c}/`)).map(([, s]) => JSON.parse(s) as T);
    },
  };
  await otra.poner("eventos", "a", { n: 1 });
  assert.deepEqual(await otra.obtener("eventos", "a"), { n: 1 });
});

test("el almacén en memoria guarda, lee, lista y borra por colección", async () => {
  const a = crearAlmacenMemoria();
  await a.poner("eventos", "e1", { n: 1 });
  await a.poner("eventos", "e2", { n: 2 });
  await a.poner("otra", "x", { n: 9 });
  assert.deepEqual(await a.obtener("eventos", "e1"), { n: 1 });
  assert.equal(await a.obtener("eventos", "no-existe"), undefined);
  assert.equal((await a.listar("eventos")).length, 2);
  await a.borrar("eventos", "e1");
  assert.equal(await a.obtener("eventos", "e1"), undefined);
  assert.equal((await a.listar("otra")).length, 1);
});

test("el almacén en memoria devuelve copias, no referencias", async () => {
  const a = crearAlmacenMemoria();
  const original = { n: 1 };
  await a.poner("c", "id", original);
  original.n = 99;
  const leido = await a.obtener<{ n: number }>("c", "id");
  assert.equal(leido?.n, 1);
});
