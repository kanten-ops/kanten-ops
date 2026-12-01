// Prueba de contrato de ProveedorAlmacen. Toda implementación (memoria, IndexedDB con Dexie, SQL y,
// cuando exista, SQLite nativo en el teléfono) debe pasarla entera. Se registra con node:test desde
// src/plataforma/almacen.test.ts; para el SQLite nativo habrá que ejecutar estas mismas
// comprobaciones dentro de la app (pendiente del paso 2 nativo).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProveedorAlmacen } from "./tipos.ts";

export function probarContratoAlmacen(nombre: string, fabricar: () => Promise<ProveedorAlmacen>) {
  const con = (titulo: string, fn: (a: ProveedorAlmacen) => Promise<void>) =>
    test(`contrato de almacén (${nombre}): ${titulo}`, async () => {
      const a = await fabricar();
      try {
        await fn(a);
      } finally {
        await a.cerrar();
      }
    });

  con("guarda, lee, sobrescribe y borra", async (a) => {
    await a.poner("c", "x", { n: 1, t: "á", l: [1, 2], o: { p: null } });
    assert.deepEqual(await a.obtener("c", "x"), { n: 1, t: "á", l: [1, 2], o: { p: null } });
    await a.poner("c", "x", { n: 2 });
    assert.deepEqual(await a.obtener("c", "x"), { n: 2 });
    assert.equal(await a.obtener("c", "no-existe"), undefined);
    await a.borrar("c", "x");
    assert.equal(await a.obtener("c", "x"), undefined);
    await a.borrar("c", "x"); // borrar lo que no existe no falla
  });

  con("separa las colecciones", async (a) => {
    await a.poner("uno", "id", 1);
    await a.poner("dos", "id", 2);
    assert.equal(await a.obtener("uno", "id"), 1);
    assert.equal(await a.obtener("dos", "id"), 2);
    assert.equal(await a.contar("uno"), 1);
    assert.deepEqual(await a.listar("dos"), [2]);
  });

  con("lista en orden de identificador, con límite, sentido y continuación", async (a) => {
    for (const id of ["003", "001", "005", "002", "004"]) await a.poner("c", id, { id });
    const ids = async (o?: Parameters<ProveedorAlmacen["listar"]>[1]) => (await a.listar<{ id: string }>("c", o)).map((v) => v.id);
    assert.deepEqual(await ids(), ["001", "002", "003", "004", "005"]);
    assert.deepEqual(await ids({ limite: 2 }), ["001", "002"]);
    assert.deepEqual(await ids({ orden: "desc", limite: 2 }), ["005", "004"]);
    assert.deepEqual(await ids({ despuesDe: "002" }), ["003", "004", "005"]);
    assert.deepEqual(await ids({ despuesDe: "004", orden: "desc" }), ["003", "002", "001"]);
    assert.deepEqual(await ids({ limite: 0 }), []);
  });

  con("filtra y cuenta por índice, y el índice cambia al sobrescribir", async (a) => {
    await a.poner("e", "1", { id: "1" }, "pendiente");
    await a.poner("e", "2", { id: "2" }, "enviado");
    await a.poner("e", "3", { id: "3" }, "pendiente");
    await a.poner("e", "4", { id: "4" });
    assert.equal(await a.contar("e"), 4);
    assert.equal(await a.contar("e", "pendiente"), 2);
    assert.deepEqual((await a.listar<{ id: string }>("e", { indice: "pendiente" })).map((v) => v.id), ["1", "3"]);
    assert.deepEqual((await a.listar<{ id: string }>("e", { indice: "pendiente", orden: "desc", limite: 1 })).map((v) => v.id), ["3"]);
    assert.deepEqual((await a.listar<{ id: string }>("e", { indice: "pendiente", despuesDe: "1" })).map((v) => v.id), ["3"]);
    await a.poner("e", "1", { id: "1" }, "enviado");
    assert.equal(await a.contar("e", "pendiente"), 1);
    assert.equal(await a.contar("e", "enviado"), 2);
    assert.equal(await a.contar("e", "rechazado"), 0);
  });

  con("aplica varias operaciones de una vez", async (a) => {
    await a.poner("c", "viejo", 1);
    await a.aplicar([
      { tipo: "poner", coleccion: "c", id: "a", valor: { v: 1 }, indice: "x" },
      { tipo: "poner", coleccion: "m", id: "cabeza", valor: { seq: 1 } },
      { tipo: "borrar", coleccion: "c", id: "viejo" },
    ]);
    assert.deepEqual(await a.obtener("c", "a"), { v: 1 });
    assert.deepEqual(await a.obtener("m", "cabeza"), { seq: 1 });
    assert.equal(await a.obtener("c", "viejo"), undefined);
    assert.equal(await a.contar("c", "x"), 1);
    await a.aplicar([]);
  });

  con("una escritura atómica que falla no deja nada a medias", async (a) => {
    await a.poner("c", "a", { v: 0 });
    const circular: Record<string, unknown> = {};
    circular.yo = circular;
    await assert.rejects(
      a.aplicar([
        { tipo: "poner", coleccion: "c", id: "a", valor: { v: 1 } },
        { tipo: "poner", coleccion: "c", id: "b", valor: circular },
      ]),
    );
    assert.deepEqual(await a.obtener("c", "a"), { v: 0 });
    assert.equal(await a.obtener("c", "b"), undefined);
  });

  con("devuelve copias, no referencias", async (a) => {
    const original = { n: 1 };
    await a.poner("c", "id", original);
    original.n = 99;
    const leido = await a.obtener<{ n: number }>("c", "id");
    assert.equal(leido?.n, 1);
    if (leido) leido.n = 5;
    assert.equal((await a.obtener<{ n: number }>("c", "id"))?.n, 1);
  });

  con("aguanta escrituras concurrentes sin perder ninguna", async (a) => {
    await Promise.all(Array.from({ length: 50 }, (_, i) => a.poner("c", String(i).padStart(3, "0"), { i }, i % 2 ? "impar" : "par")));
    assert.equal(await a.contar("c"), 50);
    assert.equal(await a.contar("c", "par"), 25);
  });
}
