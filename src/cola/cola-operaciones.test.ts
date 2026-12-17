import assert from "node:assert/strict";
import { test } from "node:test";
import { ErrorApi } from "../lib/api.ts";
import { crearAlmacenMemoria } from "../plataforma/almacen-memoria.ts";
import { crearClaveMemoria } from "../plataforma/clave-webcrypto.ts";
import { ColaOperaciones, esFalloPasajero, type EjecutorTurno, type OperacionTurno } from "./cola-operaciones.ts";

type Llamada = { que: string; id: string; datos: unknown };

/** Servidor simulado e idempotente: guarda lo que le llega por identificador de cliente y puede caerse o rechazar. */
function servidor() {
  const s = {
    caida: null as ErrorApi | null,
    perderRespuesta: false,
    rechazarTarea: null as ErrorApi | null,
    llamadas: [] as Llamada[],
    tareas: new Map<string, boolean>(),
    comentarios: new Map<string, string>(),
    archivos: new Set<string>(),
    adjuntos: new Map<string, string>(),
    subidas: 0,
  };
  const comprobar = () => { if (s.caida) throw s.caida; };
  const e: EjecutorTurno = {
    async marcarTarea(id, tarea, hecha) { comprobar(); if (s.rechazarTarea) throw s.rechazarTarea; s.llamadas.push({ que: "tarea", id, datos: { tarea, hecha } }); s.tareas.set(tarea, hecha); },
    async comentar(id, turno, texto) { comprobar(); s.llamadas.push({ que: "comentario", id, datos: texto }); s.comentarios.set(id, `${turno}:${texto}`); if (s.perderRespuesta) throw sinRed(); },
    async subir(objeto) { comprobar(); s.subidas++; s.archivos.add(objeto); },
    async adjuntar(id, op) { comprobar(); s.llamadas.push({ que: "adjunto", id, datos: op.nombre }); s.adjuntos.set(id, op.objeto); },
  };
  return { s, e };
}

const sinRed = () => new ErrorApi("Sin conexión con el servidor", null, null, true);
const montar = (e: EjecutorTurno, almacen = crearAlmacenMemoria(), clave = crearClaveMemoria()) => ({ cola: ColaOperaciones.abrir({ almacen, clave, ejecutor: e }), almacen, clave });
const T = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";

test("sin red las operaciones quedan guardadas y con red se envían en orden", async () => {
  const { s, e } = servidor();
  const { cola } = montar(e);
  s.caida = sinRed();
  await cola.encolar({ tipo: "comentar", turno_ref: T, texto: "Llegué y la puerta estaba cerrada" });
  await cola.encolar({ tipo: "marcar_tarea", turno_ref: T, tarea: "t1", hecha: true });
  const r1 = await cola.sincronizar();
  assert.equal(r1.sinRed, true);
  assert.equal(r1.enviadas, 0);
  assert.equal(r1.pendientes, 2);
  assert.equal(s.llamadas.length, 0);
  s.caida = null;
  const r2 = await cola.sincronizar();
  assert.equal(r2.enviadas, 2);
  assert.equal(r2.pendientes, 0);
  assert.deepEqual(s.llamadas.map((l) => l.que), ["comentario", "tarea"]);
});

test("si el servidor recibió el comentario pero la respuesta se perdió, reenviar no lo duplica", async () => {
  const { s, e } = servidor();
  const { cola } = montar(e);
  await cola.encolar({ tipo: "comentar", turno_ref: T, texto: "Hecho" });
  s.perderRespuesta = true;
  assert.equal((await cola.sincronizar()).pendientes, 1);
  s.perderRespuesta = false;
  assert.equal((await cola.sincronizar()).enviadas, 1);
  // Mismo identificador de cliente las dos veces: el servidor (idempotente por id) guarda un solo comentario.
  assert.equal(s.comentarios.size, 1);
  assert.equal(new Set(s.llamadas.map((l) => l.id)).size, 1);
});

test("marcar la misma tarea varias veces sin red deja solo la última marca", async () => {
  const { s, e } = servidor();
  const { cola } = montar(e);
  s.caida = sinRed();
  await cola.encolar({ tipo: "marcar_tarea", turno_ref: T, tarea: "t1", hecha: true });
  await cola.encolar({ tipo: "marcar_tarea", turno_ref: T, tarea: "t1", hecha: false });
  await cola.encolar({ tipo: "marcar_tarea", turno_ref: T, tarea: "t2", hecha: true });
  assert.equal((await cola.operaciones()).length, 2);
  s.caida = null;
  await cola.sincronizar();
  assert.equal(s.tareas.get("t1"), false);
  assert.equal(s.tareas.get("t2"), true);
  assert.equal(s.llamadas.length, 2);
});

test("un rechazo definitivo se marca y no bloquea el resto; se puede descartar", async () => {
  const { s, e } = servidor();
  const { cola } = montar(e);
  s.rechazarTarea = new ErrorApi("No tienes permiso para hacer esto", "42501");
  await cola.encolar({ tipo: "marcar_tarea", turno_ref: T, tarea: "t1", hecha: true });
  await cola.encolar({ tipo: "comentar", turno_ref: T, texto: "Aviso" });
  const r = await cola.sincronizar();
  assert.equal(r.rechazadas, 1);
  assert.equal(r.enviadas, 1);
  const ops = await cola.operaciones();
  assert.equal(ops.length, 1);
  assert.equal(ops[0]!.estado, "rechazada");
  assert.match(ops[0]!.motivo ?? "", /permiso/);
  // Una rechazada no se reintenta sola.
  s.rechazarTarea = null;
  assert.equal((await cola.sincronizar()).enviadas, 0);
  await cola.descartar(ops[0]!.id);
  assert.equal((await cola.contar()).rechazadas, 0);
});

test("un adjunto sube el archivo una sola vez aunque el registro falle y se reintente", async () => {
  const { s, e } = servidor();
  const { cola } = montar(e);
  const op: OperacionTurno = { tipo: "adjuntar", turno_ref: T, nombre: "foto.jpg", mime: "image/jpeg", bytes: 4, huella: "\\xabcd", objeto: "t/ref/uuid-foto.jpg", contenido: Uint8Array.from([1, 2, 3, 4]) };
  await cola.encolar(op);
  // El archivo sube bien pero el alta del adjunto falla por red.
  const original = e.adjuntar;
  e.adjuntar = async () => { throw sinRed(); };
  const r1 = await cola.sincronizar();
  assert.equal(r1.pendientes, 1);
  assert.equal(s.subidas, 1);
  e.adjuntar = original;
  const r2 = await cola.sincronizar();
  assert.equal(r2.enviadas, 1);
  assert.equal(s.subidas, 1, "no se vuelve a subir");
  assert.equal(s.adjuntos.size, 1);
});

test("el contenido va cifrado en reposo y no se descifra con otro identificador", async () => {
  const { e } = servidor();
  const almacen = crearAlmacenMemoria();
  const { cola } = montar(e, almacen);
  const id = await cola.encolar({ tipo: "comentar", turno_ref: T, texto: "texto secreto del trabajador" });
  const filas = await almacen.listar<{ sobre: string; id: string }>("ops_turno");
  assert.equal(filas.length, 1);
  assert.ok(!JSON.stringify(filas[0]).includes("secreto"), "el texto no está en claro");
  assert.equal(filas[0]!.id, id);
  // Mover el sobre a otro registro rompe la autenticación (dato asociado = identificador).
  await almacen.poner("ops_turno", "000000000001", { ...filas[0]!, id: "otro-id" }, "pendiente");
  await assert.rejects(() => cola.operaciones());
});

test("al reabrir con el mismo almacén y la misma clave las pendientes siguen ahí, en orden", async () => {
  const { s, e } = servidor();
  const almacen = crearAlmacenMemoria();
  const clave = crearClaveMemoria();
  s.caida = sinRed();
  const a = montar(e, almacen, clave);
  await a.cola.encolar({ tipo: "comentar", turno_ref: T, texto: "uno" });
  await a.cola.encolar({ tipo: "comentar", turno_ref: T, texto: "dos" });
  s.caida = null;
  const b = montar(e, almacen, clave);
  const ops = await b.cola.operaciones(T);
  assert.deepEqual(ops.map((o) => (o.tipo === "comentar" ? o.texto : "")), ["uno", "dos"]);
  await b.cola.sincronizar();
  assert.deepEqual([...s.comentarios.values()], [`${T}:uno`, `${T}:dos`]);
});

test("los fallos de servidor repetidos acaban en rechazo; los de red nunca", async () => {
  const { s, e } = servidor();
  const { cola } = montar(e);
  await cola.encolar({ tipo: "comentar", turno_ref: T, texto: "x" });
  s.caida = new ErrorApi("Bad gateway", null);
  for (let i = 0; i < 7; i++) assert.equal((await cola.sincronizar()).pendientes, 1);
  assert.equal((await cola.sincronizar()).rechazadas, 1);
  s.caida = sinRed();
  await cola.encolar({ tipo: "comentar", turno_ref: T, texto: "y" });
  for (let i = 0; i < 30; i++) await cola.sincronizar();
  assert.equal((await cola.contar()).pendientes, 1);
});

test("clasificación de fallos", () => {
  assert.equal(esFalloPasajero(new ErrorApi("x", null, null, true)), true);
  assert.equal(esFalloPasajero(new ErrorApi("x", "PGRST301")), true);
  assert.equal(esFalloPasajero(new ErrorApi("x", "08006")), true);
  assert.equal(esFalloPasajero(new ErrorApi("x", "42501")), false);
  assert.equal(esFalloPasajero(new ErrorApi("x", "22023")), false);
});

test("la última vista de un turno se guarda cifrada y se recupera sin red", async () => {
  const { e } = servidor();
  const almacen = crearAlmacenMemoria();
  const { cola } = montar(e, almacen);
  assert.equal(await cola.leerVista("turno:1"), null);
  await cola.guardarVista("turno:1", { nota: "llave en el cuadro azul", tareas: ["a", "b"] });
  assert.ok(!JSON.stringify(await almacen.obtener("ops_turno_vistas", "turno:1")).includes("llave"));
  assert.deepEqual(await cola.leerVista("turno:1"), { nota: "llave en el cuadro azul", tareas: ["a", "b"] });
  // Otra clave de cifrado no puede leerla.
  const otra = montar(e, almacen, crearClaveMemoria());
  assert.equal(await otra.cola.leerVista("turno:1"), null);
});
