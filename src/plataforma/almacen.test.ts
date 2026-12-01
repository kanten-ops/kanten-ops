// Contrato de ProveedorAlmacen para las tres implementaciones que corren en Node: memoria,
// IndexedDB con Dexie (sobre fake-indexeddb, solo dependencia de desarrollo) y SQL (sobre
// node:sqlite, que usa el mismo motor que el SQLite del teléfono, sin el cifrado de SQLCipher).
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { IDBKeyRange, indexedDB } from "fake-indexeddb";
import { crearAlmacenIndexedDb } from "./almacen-indexeddb.ts";
import { crearAlmacenMemoria } from "./almacen-memoria.ts";
import { crearAlmacenSql, type ConexionSql } from "./almacen-sql.ts";
import { probarContratoAlmacen } from "./contrato-almacen.ts";

let n = 0;
export const nombreUnico = (base: string) => `${base}-${process.pid}-${++n}`;

/** Adaptador de node:sqlite a ConexionSql. En el teléfono, el de @capacitor-community/sqlite. */
export function conexionNodeSqlite(ruta = ":memory:"): ConexionSql {
  const db = new DatabaseSync(ruta);
  return {
    async ejecutar(sql, p = []) {
      db.prepare(sql).run(...p);
    },
    async consultar<F>(sql: string, p: (string | number | null)[] = []) {
      return db.prepare(sql).all(...p) as F[];
    },
    async transaccion(sentencias) {
      db.exec("BEGIN IMMEDIATE");
      try {
        for (const s of sentencias) db.prepare(s.sql).run(...s.parametros);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    async cerrar() {
      db.close();
    },
  };
}

probarContratoAlmacen("memoria", async () => crearAlmacenMemoria());
probarContratoAlmacen("IndexedDB con Dexie", async () => crearAlmacenIndexedDb({ nombre: nombreUnico("contrato"), indexedDB, IDBKeyRange }));
probarContratoAlmacen("SQL sobre node:sqlite", async () => crearAlmacenSql(conexionNodeSqlite()));

test("IndexedDB: lo guardado sobrevive a cerrar y reabrir la base", async () => {
  const nombre = nombreUnico("reabrir");
  const a = crearAlmacenIndexedDb({ nombre, indexedDB, IDBKeyRange });
  await a.aplicar([{ tipo: "poner", coleccion: "e", id: "1", valor: { v: 1 }, indice: "pendiente" }]);
  await a.cerrar();
  const b = crearAlmacenIndexedDb({ nombre, indexedDB, IDBKeyRange });
  assert.deepEqual(await b.obtener("e", "1"), { v: 1 });
  assert.equal(await b.contar("e", "pendiente"), 1);
  await b.cerrar();
});

test("SQL: una transacción con una sentencia que falla se deshace entera", async () => {
  const c = conexionNodeSqlite();
  const a = await crearAlmacenSql(c);
  await a.poner("c", "a", { v: 0 });
  await assert.rejects(
    c.transaccion([
      { sql: "INSERT OR REPLACE INTO documentos (coleccion, id, indice, valor) VALUES (?, ?, ?, ?)", parametros: ["c", "a", "", '{"v":1}'] },
      { sql: "INSERT INTO documentos (coleccion, id, indice, valor) VALUES (?, ?, ?, ?)", parametros: ["c", "b", "", null] },
    ]),
  );
  assert.deepEqual(await a.obtener("c", "a"), { v: 0 });
  assert.equal(await a.obtener("c", "b"), undefined);
  await a.cerrar();
});

test("SQL: lo guardado sobrevive a cerrar y reabrir el archivo", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "kanten-sql-"));
  try {
    const ruta = join(dir, "cola.db");
    const a = await crearAlmacenSql(conexionNodeSqlite(ruta));
    await a.poner("e", "1", { v: 1 }, "pendiente");
    await a.cerrar();
    const b = await crearAlmacenSql(conexionNodeSqlite(ruta));
    assert.deepEqual(await b.obtener("e", "1"), { v: 1 });
    assert.equal(await b.contar("e", "pendiente"), 1);
    await b.cerrar();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
