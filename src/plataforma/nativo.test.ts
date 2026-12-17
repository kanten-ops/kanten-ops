// Pruebas de las capas nativas que se pueden ejecutar en Node: interruptores, lectura de registros NDEF, traducción al plugin
// de SQLite (con un doble que tiene su forma, basado en node:sqlite) y la clave guardada en el almacén cifrado.
// NO prueban el plugin real ni un teléfono.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { adaptarConexionPlugin, nombreBaseSqlite, type ConexionPlugin } from "./almacen-sqlite-nativo.ts";
import { crearAlmacenSql } from "./almacen-sql.ts";
import { crearAlmacenMemoria } from "./almacen-memoria.ts";
import { probarContratoAlmacen } from "./contrato-almacen.ts";
import { capacidadActiva, CAPACIDADES_POR_DEFECTO, leerLista } from "./capacidades.ts";
import { textoDeRegistroNdef } from "./ndef.ts";
import { almacenDiferido, crearClaveEnAlmacen } from "./seleccion.ts";

const bytes = (t: string) => [...new TextEncoder().encode(t)];

test("capacidades: por defecto, las inertes (push, atestación, kiosco) vienen apagadas y el resto encendidas", () => {
  assert.deepEqual(
    Object.entries(CAPACIDADES_POR_DEFECTO).filter(([, v]) => !v).map(([k]) => k).sort(),
    ["atestacion", "kiosco", "notificacionesPush"],
  );
  assert.equal(capacidadActiva("nfc", { fuente: null }), true);
  assert.equal(capacidadActiva("kiosco", { fuente: null }), false);
});

test("capacidades: la lista de la compilación enciende y apaga, y la anulación del aparato manda sobre ella", () => {
  assert.deepEqual(leerLista("kiosco, -nfc, inventada"), { kiosco: true, nfc: false });
  assert.equal(capacidadActiva("kiosco", { lista: "kiosco", fuente: null }), true);
  assert.equal(capacidadActiva("nfc", { lista: "-nfc", fuente: null }), false);
  const fuente = { getItem: (k: string) => (k === "kanten:capacidad:nfc" ? "1" : k === "kanten:capacidad:kiosco" ? "0" : null) };
  assert.equal(capacidadActiva("nfc", { lista: "-nfc", fuente }), true);
  assert.equal(capacidadActiva("kiosco", { lista: "kiosco", fuente }), false);
  assert.equal(capacidadActiva("kiosco", { fuente: { getItem: () => { throw new Error("sin almacenamiento"); } } }), false);
});

test("NDEF: URI con prefijo, URI absoluta y texto; lo demás se ignora", () => {
  const url = "kanten.example/p?e=0123456789abcdef0123456789abcdef&m=0123456789abcdef";
  assert.equal(textoDeRegistroNdef({ tnf: 1, type: bytes("U"), payload: [4, ...bytes(url)] }), `https://${url}`);
  assert.equal(textoDeRegistroNdef({ tnf: 1, type: bytes("U"), payload: [0, ...bytes("https://x.test/a")] }), "https://x.test/a");
  assert.equal(textoDeRegistroNdef({ tnf: 3, type: bytes("https://y.test/b"), payload: [] }), "https://y.test/b");
  assert.equal(textoDeRegistroNdef({ tnf: 1, type: bytes("T"), payload: [2, ...bytes("es"), ...bytes("hola ñ")] }), "hola ñ");
  assert.equal(textoDeRegistroNdef({ tnf: 2, type: bytes("image/png"), payload: [1, 2, 3] }), "");
  assert.equal(textoDeRegistroNdef({ tnf: 1, type: bytes("U"), payload: [] }), "");
});

/** Doble con la forma de SQLiteDBConnection del plugin, sobre node:sqlite. Imita el defecto de iPhone de anteponer ios_columns. */
function dobleDelPlugin(opciones: { iosColumnas?: boolean } = {}) {
  const db = new DatabaseSync(":memory:");
  const llamadas: string[] = [];
  const plugin: ConexionPlugin = {
    async run(sql, valores = [], transaccion) {
      llamadas.push(`run:${String(transaccion)}`);
      db.prepare(sql).run(...(valores as (string | number | null)[]));
      return {};
    },
    async query(sql, valores = []) {
      llamadas.push("query");
      const values = db.prepare(sql).all(...(valores as (string | number | null)[])) as Record<string, unknown>[];
      return { values: opciones.iosColumnas ? [{ ios_columns: ["x"] }, ...values] : values };
    },
    async executeSet(conjunto, transaccion) {
      llamadas.push(`set:${String(transaccion)}`);
      db.exec("BEGIN");
      try {
        for (const s of conjunto) db.prepare(s.statement).run(...((s.values ?? []) as (string | number | null)[]));
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      return {};
    },
  };
  return { plugin, llamadas, cerrado: { v: false }, db };
}

probarContratoAlmacen("SQL a través del adaptador del plugin", async () => {
  const d = dobleDelPlugin();
  return crearAlmacenSql(adaptarConexionPlugin(d.plugin, async () => { d.db.close(); }));
});
probarContratoAlmacen("SQL a través del adaptador del plugin (con ios_columns)", async () => {
  const d = dobleDelPlugin({ iosColumnas: true });
  return crearAlmacenSql(adaptarConexionPlugin(d.plugin, async () => { d.db.close(); }));
});

test("adaptador del plugin: escribe sin transacción propia y agrupa las operaciones atómicas en executeSet con transacción", async () => {
  const d = dobleDelPlugin();
  const a = await crearAlmacenSql(adaptarConexionPlugin(d.plugin, async () => {}));
  d.llamadas.length = 0;
  await a.poner("c", "1", { v: 1 });
  await a.aplicar([{ tipo: "poner", coleccion: "c", id: "2", valor: { v: 2 } }, { tipo: "borrar", coleccion: "c", id: "1" }]);
  assert.deepEqual(d.llamadas, ["run:false", "set:true"]);
  assert.equal(await a.obtener("c", "1"), undefined);
  assert.deepEqual(await a.obtener("c", "2"), { v: 2 });
});

test("nombre de base: solo minúsculas, números y guion bajo, y de largo acotado", () => {
  assert.equal(nombreBaseSqlite("kanten-cola-3F2A"), "kanten_kanten_cola_3f2a");
  assert.match(nombreBaseSqlite("Ñandú con/espacios".repeat(8)), /^[a-z0-9_]{1,60}$/);
});

test("almacén diferido: abre una vez al primer uso, reintenta si falla y cierra lo abierto", async () => {
  let aperturas = 0;
  let fallar = true;
  const a = almacenDiferido(async () => {
    aperturas++;
    if (fallar) throw new Error("no abre");
    return crearAlmacenMemoria();
  });
  assert.equal(aperturas, 0);
  await assert.rejects(a.poner("c", "1", 1), /no abre/);
  fallar = false;
  await a.poner("c", "1", 1);
  assert.equal(await a.obtener("c", "1"), 1);
  assert.equal(aperturas, 2);
  await a.cerrar();
});

test("clave en almacén: cifra y descifra, persiste en el almacén y no se descifra con otra clave ni con otros datos asociados", async () => {
  const almacen = crearAlmacenMemoria();
  const k1 = crearClaveEnAlmacen(almacen, "cola-v1");
  const claro = new TextEncoder().encode("evento ficticio");
  const aad = new TextEncoder().encode("id-1");
  const sobre = await k1.cifrar(claro, aad);
  assert.deepEqual(await crearClaveEnAlmacen(almacen, "cola-v1").descifrar(sobre, aad), claro);
  await assert.rejects(k1.descifrar(sobre, new TextEncoder().encode("id-2")));
  await assert.rejects(crearClaveEnAlmacen(almacen, "otra").descifrar(sobre, aad));
  assert.equal(typeof (await almacen.obtener<string>("claves", "cola-v1")), "string");
});
