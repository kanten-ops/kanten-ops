import assert from "node:assert/strict";
import { test } from "node:test";
import { crearBloqueoLocal } from "../plataforma/bloqueo.ts";
import { crearClaveMemoria } from "../plataforma/clave-webcrypto.ts";
import { crearAlmacenMemoria } from "../plataforma/almacen-memoria.ts";
import { Bandeja, type Clasificador } from "./bandeja.ts";

const clasificar: Clasificador = (e) => {
  const m = (e as Error).message;
  return m === "red" ? { sinRed: true, mensaje: "Sin conexión" } : m === "sesion" ? { sesion: true, mensaje: "Sesión caducada" } : { mensaje: m };
};
const nueva = () => { const almacen = crearAlmacenMemoria(); return { almacen, b: Bandeja.abrir({ almacen, clave: crearClaveMemoria(), bloqueo: crearBloqueoLocal(), nombre: "t" }) }; };

test("las operaciones se guardan cifradas y salen en orden de creación", async () => {
  const { almacen, b } = nueva();
  await b.encolar({ ambito: "v1", fn: "act_visita_tarea", args: { p_tarea: "t1" }, etiqueta: "Tarea" }, 2000);
  await b.encolar({ ambito: "v1", fn: "act_visita_llegar", args: { p_visita: "v1" }, etiqueta: "Llegada" }, 1000);
  const crudo = JSON.stringify(await almacen.listar("bandeja_pendiente"));
  assert.ok(!crudo.includes("act_visita_tarea"), "el contenido no queda en claro");
  assert.deepEqual((await b.pendientes()).map((o) => o.fn), ["act_visita_llegar", "act_visita_tarea"]);
  const enviadas: string[] = [];
  const r = await b.sincronizar(async (fn) => { enviadas.push(fn); }, clasificar);
  assert.deepEqual(enviadas, ["act_visita_llegar", "act_visita_tarea"]);
  assert.deepEqual(r, { enviadas: 2, apartadas: 0, pendientes: 0, detenidoPor: null });
});

test("sin red se detiene y conserva todo; al volver la red se envía lo pendiente", async () => {
  const { b } = nueva();
  for (let i = 0; i < 3; i++) await b.encolar({ ambito: "v", fn: `f${i}`, args: { i }, etiqueta: "x" }, 1000 + i);
  let conRed = false;
  const visto: string[] = [];
  const ej = async (fn: string) => { if (!conRed) throw new Error("red"); visto.push(fn); };
  const r1 = await b.sincronizar(ej, clasificar);
  assert.equal(r1.detenidoPor, "Sin conexión");
  assert.equal(r1.pendientes, 3);
  conRed = true;
  const r2 = await b.sincronizar(ej, clasificar);
  assert.deepEqual(visto, ["f0", "f1", "f2"]);
  assert.equal(r2.pendientes, 0);
});

test("un rechazo definitivo se aparta con su motivo y no bloquea a las demás; se puede reintentar", async () => {
  const { b } = nueva();
  await b.encolar({ ambito: "v", fn: "mala", args: {}, etiqueta: "Mala" }, 1);
  await b.encolar({ ambito: "v", fn: "buena", args: {}, etiqueta: "Buena" }, 2);
  const r = await b.sincronizar(async (fn) => { if (fn === "mala") throw new Error("Faltan fotos"); }, clasificar);
  assert.equal(r.enviadas, 1);
  assert.equal(r.apartadas, 1);
  const ap = await b.apartadas();
  assert.equal(ap[0]?.motivo, "Faltan fotos");
  await b.reintentar(ap[0]!.id);
  assert.equal((await b.pendientes()).length, 1);
  assert.equal((await b.apartadas()).length, 0);
  const r2 = await b.sincronizar(async () => {}, clasificar);
  assert.equal(r2.enviadas, 1);
});

test("una operación movida a otro registro no se descifra (dato asociado)", async () => {
  const { almacen, b } = nueva();
  const op = await b.encolar({ ambito: "v", fn: "f", args: {}, etiqueta: "x" }, 5);
  const crudo = await almacen.obtener<{ v: number; c: string; k: string }>("bandeja_pendiente", op.id);
  await almacen.poner("bandeja_pendiente", "otro-id", { ...crudo, k: "otro-id" });
  await assert.rejects(() => b.pendientes());
});

test("los oyentes se enteran de los cambios", async () => {
  const { b } = nueva();
  let n = 0;
  const quitar = b.suscribir(() => n++);
  await b.encolar({ ambito: "v", fn: "f", args: {}, etiqueta: "x" });
  await b.sincronizar(async () => {}, clasificar);
  quitar();
  await b.encolar({ ambito: "v", fn: "f", args: {}, etiqueta: "x" });
  assert.equal(n, 2);
});

test("la copia local de lectura se guarda cifrada y se recupera", async () => {
  const { almacen, b } = nueva();
  await b.guardarCache("ruta-2026-12-17", { visitas: [{ cliente: "Casa Ejemplo" }] });
  assert.ok(!JSON.stringify(await almacen.listar("bandeja_cache")).includes("Casa Ejemplo"));
  assert.deepEqual((await b.leerCache<{ visitas: { cliente: string }[] }>("ruta-2026-12-17"))?.valor.visitas[0]?.cliente, "Casa Ejemplo");
  assert.equal(await b.leerCache("no-existe"), null);
});

test("lo que se encola mientras se envía otra operación sale en la misma pasada, en orden", async () => {
  const { b } = nueva();
  await b.encolar({ ambito: "i", fn: "act_incidencia", args: { n: 1 }, etiqueta: "Parte" }, 1000);
  const enviadas: string[] = [];
  let primera = true;
  const r = await b.sincronizar(async (fn) => {
    enviadas.push(fn);
    // El trabajador manda otra cosa mientras la primera se sube (foto a Storage, ida y vuelta al servidor).
    if (primera) { primera = false; await b.encolar({ ambito: "i", fn: "act_acusar_incidencia", args: { n: 2 }, etiqueta: "Acuse" }, 2000); await new Promise((ok) => setTimeout(ok, 20)); }
  }, clasificar);
  assert.deepEqual(enviadas, ["act_incidencia", "act_acusar_incidencia"]);
  assert.deepEqual(r, { enviadas: 2, apartadas: 0, pendientes: 0, detenidoPor: null });
});

test("dos sincronizaciones a la vez no envían una operación dos veces ni se saltan ninguna", async () => {
  const { b } = nueva();
  for (let i = 0; i < 4; i++) await b.encolar({ ambito: "v", fn: `f${i}`, args: { i }, etiqueta: "x" }, 1000 + i);
  const vistas: string[] = [];
  const ej = async (fn: string) => { await new Promise((ok) => setTimeout(ok, 5)); vistas.push(fn); };
  const [a, c] = await Promise.all([b.sincronizar(ej, clasificar), b.sincronizar(ej, clasificar)]);
  assert.deepEqual(vistas, ["f0", "f1", "f2", "f3"]);
  assert.equal(a.enviadas + c.enviadas, 4);
});

test("un rechazo definitivo aparta la operación y las siguientes, encoladas durante el envío, siguen saliendo", async () => {
  const { b } = nueva();
  await b.encolar({ ambito: "i", fn: "mala", args: {}, etiqueta: "x" }, 1000);
  const r = await b.sincronizar(async (fn) => {
    if (fn === "mala") { await b.encolar({ ambito: "i", fn: "buena", args: {}, etiqueta: "y" }, 2000); throw new Error("Permiso denegado"); }
  }, clasificar);
  assert.equal(r.apartadas, 1);
  assert.equal(r.enviadas, 1);
  assert.equal((await b.apartadas())[0]?.fn, "mala");
});
