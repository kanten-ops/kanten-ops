// La cola con la pila del contenedor nativo: almacén SQL a través del adaptador de @capacitor-community/sqlite (con un doble
// de su forma sobre node:sqlite, en archivo para poder cerrar y reabrir) y la clave AES-GCM guardada en ese mismo almacén.
// Son las mismas comprobaciones que cola-eventos.test.ts sobre IndexedDB. Prueba la lógica y la traducción; NO el plugin
// ni SQLCipher ni un teléfono.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { adaptarConexionPlugin, type ConexionPlugin } from "../plataforma/almacen-sqlite-nativo.ts";
import { crearAlmacenSql } from "../plataforma/almacen-sql.ts";
import { crearClaveEnAlmacen } from "../plataforma/seleccion.ts";
import type { ProveedorAlmacen } from "../plataforma/tipos.ts";
import { ColaEventos } from "./cola-eventos.ts";
import { conFallos, crearBanco, datosEvento, esperarA } from "./ayudas-prueba.ts";
import { uuidV4 } from "./identificadores.ts";
import { crearAzar, ServidorSimulado, TransporteSimulado } from "./transporte-simulado.ts";

async function abrirAlmacenPlugin(ruta: string): Promise<ProveedorAlmacen> {
  const db = new DatabaseSync(ruta);
  type V = (string | number | null)[];
  const plugin: ConexionPlugin = {
    async run(sql, v = []) { db.prepare(sql).run(...(v as V)); return {}; },
    async query(sql, v = []) { return { values: db.prepare(sql).all(...(v as V)) as Record<string, unknown>[] }; },
    async executeSet(c) {
      db.exec("BEGIN IMMEDIATE");
      try { for (const s of c) db.prepare(s.statement).run(...((s.values ?? []) as V)); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; }
      return {};
    },
  };
  return crearAlmacenSql(adaptarConexionPlugin(plugin, async () => { db.close(); }));
}

const conCarpeta = async (fn: (dir: string) => Promise<void>) => {
  const dir = mkdtempSync(join(tmpdir(), "kanten-nativa-"));
  try { await fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
};

test("nativa: 50 eventos sin red sobreviven a cerrar y reabrir el almacén y suben sin pérdidas ni duplicados", async () => {
  await conCarpeta(async (dir) => {
    const ruta = join(dir, "cola.db");
    const servidor = new ServidorSimulado();
    const deviceId = uuidV4();
    const abrir = async (t: TransporteSimulado) => {
      const almacen = await abrirAlmacenPlugin(ruta);
      return { almacen, cola: await ColaEventos.abrir({ almacen, clave: crearClaveEnAlmacen(almacen, "cola-v1"), transporte: t, deviceId, tamLote: 20 }) };
    };
    const t1 = new TransporteSimulado(servidor, 11);
    t1.probabilidades = { red_caida: 1 }; // sin red
    const a = await abrir(t1);
    for (let i = 0; i < 50; i++) await a.cola.encolar(datosEvento());
    assert.equal((await a.cola.contadores()).pendientes, 50);
    await a.almacen.cerrar();

    const b = await abrir(new TransporteSimulado(servidor, 12)); // «reinicio del teléfono»
    assert.equal((await b.cola.contadores()).pendientes, 50, "lo guardado sigue ahí y se descifra con la clave guardada en el mismo almacén");
    for (let i = 0; i < 10 && (await b.cola.contadores()).pendientes > 0; i++) await b.cola.sincronizar({ forzar: true });
    assert.deepEqual(await b.cola.contadores(), { pendientes: 0, enviando: 0, enviados: 50, rechazados: 0, retenidos: 0 });
    assert.equal(servidor.eventos.size, 50);
    assert.deepEqual(await servidor.problemasDeCadena(), []);
    await b.almacen.cerrar();
  });
});

test("nativa: cierre con el envío en vuelo, al reabrir no se pierde ni se duplica nada", async () => {
  await conCarpeta(async (dir) => {
    const ruta = join(dir, "cola.db");
    const servidor = new ServidorSimulado();
    const deviceId = uuidV4();
    const abrir = async (t: TransporteSimulado) => {
      const almacen = await abrirAlmacenPlugin(ruta);
      return { almacen, cola: await ColaEventos.abrir({ almacen, clave: crearClaveEnAlmacen(almacen, "cola-v1"), transporte: t, deviceId, tamLote: 20 }) };
    };
    const t1 = new TransporteSimulado(servidor, 3);
    const a = await abrir(t1);
    for (let i = 0; i < 20; i++) await a.cola.encolar(datosEvento());
    t1.guion.push("colgar");
    void a.cola.sincronizar();
    await esperarA(() => t1.lotesColgados === 1);
    const procesados = servidor.eventos.size;
    assert.ok(procesados > 0 && procesados < 20);
    await a.almacen.cerrar();
    const b = await abrir(new TransporteSimulado(servidor, 4));
    assert.deepEqual(await b.cola.contadores(), { pendientes: 20, enviando: 0, enviados: 0, rechazados: 0, retenidos: 0 });
    await b.cola.sincronizar();
    assert.deepEqual(await b.cola.contadores(), { pendientes: 0, enviando: 0, enviados: 20, rechazados: 0, retenidos: 0 });
    assert.equal(servidor.eventos.size, 20);
    assert.deepEqual(await servidor.problemasDeCadena(), []);
    await b.almacen.cerrar();
  });
});

test("nativa: 60 ciclos de caída y recuperación con escrituras interrumpidas, cero pérdidas y cero duplicados", async () => {
  await conCarpeta(async (dir) => {
    const almacen = conFallos(await abrirAlmacenPlugin(join(dir, "ciclos.db")));
    const semilla = Number(process.env.KANTEN_SEMILLA ?? 2026);
    const b = await crearBanco({ almacen, clave: crearClaveEnAlmacen(almacen, "cola-v1"), semilla, tamLote: 6 });
    const azar = crearAzar(semilla + 77);
    let cola = b.cola;
    const guardados = new Set<string>();
    for (let ciclo = 0; ciclo < 60; ciclo++) {
      for (let i = 0, n = Math.floor(azar() * 4); i < n; i++) {
        if (azar() < 0.05) {
          almacen.fallarProximaEscritura = true;
          await assert.rejects(cola.encolar(datosEvento()));
          continue;
        }
        guardados.add((await cola.encolar(datosEvento({ event_type: azar() < 0.5 ? "entrada" : "salida" }))).event_id);
      }
      b.transporte.probabilidades = azar() < 0.6
        ? { red_caida: 0.3, caida_a_mitad: 0.2, respuesta_perdida: 0.2, error_5xx: 0.15, error_5xx_tras_procesar: 0.15, conflicto_409: 0.15, desordenar: 0.5 }
        : { desordenar: 0.2 };
      if (azar() < 0.08) cola = await b.reabrir();
      else {
        b.reloj.avanzar(Math.floor(azar() * 30_000));
        try { await cola.sincronizar({ forzar: azar() < 0.5 }); } catch { /* escritura interrumpida */ }
        almacen.fallarProximaEscritura = false;
      }
    }
    b.transporte.probabilidades = {};
    for (let i = 0; i < 50 && (await cola.contadores()).pendientes > 0; i++) {
      await cola.sincronizar({ forzar: true });
      b.reloj.avanzar(60_000);
    }
    assert.equal(b.servidor.eventos.size, guardados.size, "el servidor tiene exactamente los eventos guardados");
    for (const id of guardados) assert.ok(b.servidor.eventos.has(id));
    assert.equal(b.servidor.rechazados, 0);
    assert.deepEqual(await b.servidor.problemasDeCadena(), []);
    assert.equal((await cola.contadores()).pendientes, 0);
  });
});
