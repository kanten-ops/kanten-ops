import assert from "node:assert/strict";
import { test } from "node:test";
import { ErrorApi } from "../lib/api.ts";
import { crearAlmacenMemoria } from "../plataforma/almacen-memoria.ts";
import { crearClaveMemoria } from "../plataforma/clave-webcrypto.ts";
import { clasificarError, clasificarRespuesta, crearEnviador, MAX_INTENTOS_DESCONOCIDOS } from "./envio.ts";
import { AlmacenInstantaneas } from "./instantanea.ts";
import { ColaMutaciones, type ArgsSolicitarAusencia, type Enviador, type ResultadoEnvio } from "./mutaciones.ts";

const ARGS: ArgsSolicitarAusencia = { worker_ref: "w1", clase: "solicitada", categoria: "vacaciones", desde: "2026-12-28", hasta: "2026-12-30", dias: null };

test("instantáneas: se guardan cifradas, con marca de hora y versión", async () => {
  const almacen = crearAlmacenMemoria();
  let t = 1000;
  const inst = new AlmacenInstantaneas(almacen, crearClaveMemoria(), () => t);
  const a = await inst.guardar("turnos", [{ turno_ref: "t1", sede: "Sede Centro" }]);
  assert.equal(a.cambio, true);
  t = 2000;
  const b = await inst.guardar("turnos", [{ turno_ref: "t1", sede: "Sede Centro" }]);
  assert.equal(b.cambio, false, "mismo contenido, misma versión");
  assert.equal(b.version, a.version);
  const leido = await inst.leer<{ sede: string }[]>("turnos");
  assert.equal(leido?.actualizadoEn, 2000);
  assert.equal(leido?.datos[0]?.sede, "Sede Centro");
  const crudo = JSON.stringify(await almacen.listar("sinred_instantaneas"));
  assert.ok(!crudo.includes("Sede Centro"), "no hay texto legible en el almacén");
  const c = await inst.guardar("turnos", []);
  assert.equal(c.cambio, true);
  assert.equal(await inst.leer("nada"), null);
  await inst.borrarTodo();
  assert.equal(await inst.leer("turnos"), null);
});

test("instantáneas: un contenido movido de tipo o una clave distinta no se descifra y se descarta", async () => {
  const almacen = crearAlmacenMemoria();
  const inst = new AlmacenInstantaneas(almacen, crearClaveMemoria());
  await inst.guardar("turnos", { a: 1 });
  const fila = (await almacen.obtener<Record<string, unknown>>("sinred_instantaneas", "turnos"))!;
  await almacen.poner("sinred_instantaneas", "saldos", { ...fila, tipo: "saldos" });
  assert.equal(await inst.leer("saldos"), null, "los datos asociados atan el sobre a su tipo");
  const otra = new AlmacenInstantaneas(almacen, crearClaveMemoria());
  assert.equal(await otra.leer("turnos"), null);
});

function colaCon(enviador: Enviador, extra: { t?: () => number } = {}) {
  const almacen = crearAlmacenMemoria();
  const clave = crearClaveMemoria();
  return ColaMutaciones.abrir({ almacen, clave, enviador, ahoraMs: extra.t ?? Date.now, azar: () => 1, esperaBaseMs: 1000, esperaMaxMs: 60_000 }).then((c) => ({ c, almacen, clave }));
}

test("mutaciones: se encolan cifradas, se envían en orden y una vez", async () => {
  const enviadas: string[] = [];
  const { c, almacen } = await colaCon(async (m) => { enviadas.push(m.id); return { tipo: "ok", resultado: { estado: "solicitada", id: `a-${enviadas.length}` } }; });
  const a = await c.encolar("solicitar_ausencia", ARGS);
  const b = await c.encolar("solicitar_ausencia", { ...ARGS, desde: "2027-01-02", hasta: "2027-01-02" });
  assert.ok(!JSON.stringify(await almacen.listar("sinred_mutaciones")).includes("vacaciones"), "las fechas y el tipo van cifrados");
  assert.deepEqual(await c.contar(), { pendientes: 2, rechazadas: 0 });
  const r = await c.sincronizar({ forzar: true });
  assert.deepEqual([r.enviadas, r.pendientes], [2, 0]);
  assert.deepEqual(enviadas, [a.id, b.id]);
  const r2 = await c.sincronizar({ forzar: true });
  assert.equal(r2.enviadas, 0, "lo ya enviado no se vuelve a enviar");
  assert.equal(enviadas.length, 2);
  assert.equal((await c.listar()).every((m) => m.estado === "enviada" && m.resultado !== null), true);
});

test("mutaciones: un fallo pasajero deja todo pendiente, espera y reintenta con la MISMA clave", async () => {
  let ahora = 10_000;
  const claves: string[] = [];
  let falla = true;
  const { c } = await colaCon(async (m) => {
    claves.push(m.id);
    return falla ? { tipo: "reintentar", error: "Sin conexión" } : { tipo: "ok", resultado: { estado: "solicitada" } };
  }, { t: () => ahora });
  const a = await c.encolar("solicitar_ausencia", ARGS);
  const b = await c.encolar("solicitar_ausencia", { ...ARGS, categoria: "asuntos_propios" });
  let r = await c.sincronizar();
  assert.equal(r.error, "Sin conexión");
  assert.deepEqual(claves, [a.id], "no se adelanta la segunda: FIFO");
  r = await c.sincronizar();
  assert.equal(r.omitido, true, "dentro de la espera no se intenta");
  ahora += 5000;
  falla = false;
  r = await c.sincronizar();
  assert.equal(r.enviadas, 2);
  assert.deepEqual(claves, [a.id, a.id, b.id], "el reintento usa la clave de idempotencia original");
  const l = await c.listar();
  assert.equal(l[0]!.intentos, 2);
});

test("mutaciones: un rechazo del servidor no bloquea la cola y queda explicado hasta descartarlo", async () => {
  const { c } = await colaCon(async (m) => (m.args.categoria === "vacaciones"
    ? { tipo: "rechazo", motivo: "categoria_sin_saldo", explicacion: "Ese tipo de ausencia no tiene saldo en tu empresa." }
    : { tipo: "ok", resultado: { estado: "solicitada" } }));
  await c.encolar("solicitar_ausencia", ARGS);
  await c.encolar("solicitar_ausencia", { ...ARGS, categoria: "asuntos_propios" });
  const r = await c.sincronizar({ forzar: true });
  assert.deepEqual([r.enviadas, r.rechazadas], [1, 1]);
  const rech = (await c.listar()).find((m) => m.estado === "rechazada")!;
  assert.match(rech.explicacion!, /no tiene saldo/);
  assert.equal(rech.motivo, "categoria_sin_saldo");
  await c.descartar(rech.id);
  assert.equal((await c.listar()).some((m) => m.estado === "rechazada"), false);
});

test("mutaciones: lo que quedó «enviando» al cerrarse la app vuelve a pendiente y se reenvía", async () => {
  const almacen = crearAlmacenMemoria();
  const clave = crearClaveMemoria();
  const n: string[] = [];
  const colgado: Enviador = () => new Promise<ResultadoEnvio>(() => {});
  const c1 = await ColaMutaciones.abrir({ almacen, clave, enviador: colgado });
  const m = await c1.encolar("solicitar_ausencia", ARGS);
  void c1.sincronizar({ forzar: true }); // se queda enviando: la app «se cierra»
  await new Promise((r) => setTimeout(r, 20));
  assert.equal((await c1.listar())[0]!.estado, "enviando");
  const c2 = await ColaMutaciones.abrir({ almacen, clave, enviador: async (x) => { n.push(x.id); return { tipo: "ok", resultado: {} }; } });
  assert.equal((await c2.listar())[0]!.estado, "pendiente");
  await c2.sincronizar({ forzar: true });
  assert.deepEqual(n, [m.id]);
});

test("clasificación: red y sesión se reintentan; reglas y permisos se explican; lo raro acaba rechazado", () => {
  assert.equal(clasificarError(new ErrorApi("Sin conexión con el servidor", null, null, true), 1).tipo, "reintentar");
  assert.equal(clasificarError(new ErrorApi("JWT expired", "PGRST301"), 1).tipo, "reintentar");
  const permiso = clasificarError(new ErrorApi("Un operario solo actúa sobre sí mismo", "42501"), 1);
  assert.equal(permiso.tipo, "rechazo");
  const modulo = clasificarError(new ErrorApi("Módulo no contratado: ausencias", "42501", "modulo_no_contratado"), 1);
  assert.equal(modulo.tipo === "rechazo" && /no está contratada/.test(modulo.explicacion), true);
  assert.equal(clasificarError(new ErrorApi("Ausencia mal formada", "22023"), 1).tipo, "rechazo");
  assert.equal(clasificarError(new ErrorApi("boom", "XX000"), 1).tipo, "reintentar");
  assert.equal(clasificarError(new ErrorApi("boom", "XX000"), MAX_INTENTOS_DESCONOCIDOS).tipo, "rechazo");
  assert.equal(clasificarError(new ErrorApi("bad gateway", "502"), 99).tipo, "reintentar");
  const r = clasificarRespuesta({ estado: "rechazado", motivo: "fecha_pasada_requiere_administrador" });
  assert.equal(r.tipo === "rechazo" && /fechas ya habían pasado/.test(r.explicacion), true);
  assert.equal(clasificarRespuesta({ estado: "solicitada", id: "x" }).tipo, "ok");
});

test("envío: llama a la función idempotente con la clave de la mutación", async () => {
  const llamadas: { f: string; a: Record<string, unknown> }[] = [];
  const cliente = { rpc: async (f: string, a: Record<string, unknown>) => { llamadas.push({ f, a }); return { data: { estado: "solicitada", id: "z" }, error: null }; } } as never;
  const env = crearEnviador(cliente);
  const r = await env({ id: "k-1", tipo: "solicitar_ausencia", args: ARGS, estado: "enviando", creadaEn: 1, intentos: 1, ultimoIntento: 1, enviadaEn: null, resultado: null, explicacion: null, motivo: null });
  assert.equal(r.tipo, "ok");
  assert.equal(llamadas[0]!.f, "solicitar_ausencia_idem");
  assert.equal(llamadas[0]!.a.p_clave, "k-1");
  const rota = crearEnviador({ rpc: async () => { throw new TypeError("Failed to fetch"); } } as never);
  const r2 = await rota({ id: "k-2", tipo: "solicitar_ausencia", args: ARGS, estado: "enviando", creadaEn: 1, intentos: 1, ultimoIntento: 1, enviadaEn: null, resultado: null, explicacion: null, motivo: null });
  assert.equal(r2.tipo, "reintentar");
});
