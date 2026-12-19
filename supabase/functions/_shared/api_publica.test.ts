// Pruebas de la capa HTTP de la API pública con un doble de la base de datos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LLAMADAS, leerParametros, manejar, tiposDe, type DependenciasApi, type RespuestaDb } from "./api_publica.ts";

const TOKEN = "opk_" + "ab12cd34" + "_" + "0".repeat(64);
const UUID = "6776b177-39a6-4b4f-bb17-315053ae0f3e";

function db(r: RespuestaDb = { estado: 200, cuerpo: { datos: [], siguiente: null }, ritmo: { limite: 60, restante: 59, reinicio_s: 40 } }) {
  const llamadas: { funcion: string; args: unknown[] }[] = [];
  const dep: DependenciasApi = { llamar: async (funcion, args) => { llamadas.push({ funcion, args }); return r; } };
  return { dep, llamadas };
}
const get = (ruta: string, qs = "", auth: string | null = `Bearer ${TOKEN}`, metodo = "GET") => ({ metodo, ruta, consulta: new URLSearchParams(qs), autorizacion: auth });

test("fichajes: valida y pasa los parámetros en el orden de la función SQL, con la clave primero", async () => {
  const { dep, llamadas } = db();
  const r = await manejar(dep, get("/v1/fichajes", `desde=2026-11-01&hasta=2026-11-07&worker_ref=${UUID.toUpperCase()}&todos=true&limite=25&cursor=abc_-9`));
  assert.equal(r.status, 200);
  assert.deepEqual(llamadas, [{ funcion: "api_fichajes", args: [TOKEN, "2026-11-01", "2026-11-07", UUID, true, 25, "abc_-9"] }]);
  assert.equal(LLAMADAS["/v1/fichajes"]!.tipos.length, 7, "tantos tipos como argumentos");
  for (const l of Object.values(LLAMADAS)) assert.equal(l.tipos.length, l.params.length + 1, l.funcion);
});

test("las banderas ausentes valen false y los parámetros ausentes, nulo", async () => {
  const { dep, llamadas } = db();
  await manejar(dep, get("/v1/ausencias", "desde=2026-11-01&hasta=2026-11-30"));
  assert.deepEqual(llamadas[0]!.args, [TOKEN, "2026-11-01", "2026-11-30", false, null, null, null]);
  await manejar(dep, get("/v1/estado"));
  assert.deepEqual(llamadas[1], { funcion: "api_estado", args: [TOKEN] });
});

test("cabeceras de ritmo, sin caché y sin CORS", async () => {
  const { dep } = db();
  const r = await manejar(dep, get("/v1/estado"));
  assert.equal(r.cabeceras["x-ratelimit-limit"], "60");
  assert.equal(r.cabeceras["x-ratelimit-remaining"], "59");
  assert.equal(r.cabeceras["x-ratelimit-reset"], "40");
  assert.equal(r.cabeceras["cache-control"], "no-store");
  assert.equal(r.cabeceras["access-control-allow-origin"], undefined, "es una API de servidor a servidor: sin CORS");
});

test("429 lleva Retry-After y 401 lleva WWW-Authenticate", async () => {
  const r429 = await manejar(db({ estado: 429, cuerpo: { error: { codigo: "ritmo_excedido", mensaje: "x" } }, ritmo: { limite: 2, restante: 0, reinicio_s: 17 } }).dep, get("/v1/estado"));
  assert.equal(r429.status, 429);
  assert.equal(r429.cabeceras["retry-after"], "17");
  const r401 = await manejar(db({ estado: 401, cuerpo: { error: { codigo: "clave_revocada", mensaje: "x" } } }).dep, get("/v1/estado"));
  assert.match(r401.cabeceras["www-authenticate"]!, /^Bearer/);
});

test("sin clave, con otro esquema o con una clave mal formada: 401 sin tocar la base", async () => {
  const { dep, llamadas } = db();
  for (const a of [null, "", `Basic ${TOKEN}`, "Bearer", "Bearer opk_nada", `Bearer ${TOKEN}x`, `Bearer ${TOKEN.toUpperCase()}`]) {
    const r = await manejar(dep, get("/v1/estado", "", a));
    assert.equal(r.status, 401, String(a));
    assert.equal((r.cuerpo as { error: { codigo: string } }).error.codigo, "clave_invalida");
    assert.ok(!JSON.stringify(r.cuerpo).includes(TOKEN), "el error no repite la clave");
  }
  assert.equal(llamadas.length, 0);
});

test("método y ruta: solo GET, y rutas conocidas", async () => {
  const { dep, llamadas } = db();
  for (const m of ["POST", "PUT", "DELETE", "PATCH", "HEAD"]) {
    const r = await manejar(dep, get("/v1/fichajes", "", `Bearer ${TOKEN}`, m));
    assert.equal(r.status, 405, m);
    assert.equal(r.cabeceras.allow, "GET");
  }
  assert.equal((await manejar(dep, get("/v1/nominas"))).status, 404);
  assert.equal((await manejar(dep, get("/"))).status, 404);
  assert.equal((await manejar(dep, get("/v1/fichajes/", "desde=2026-11-01&hasta=2026-11-02"))).status, 200, "la barra final se tolera");
  assert.equal(llamadas.length, 1);
});

test("parámetros: fechas reales, identificadores, enteros, banderas, desconocidos y repetidos", () => {
  const ok = (qs: string, p: Parameters<typeof leerParametros>[1]) => leerParametros(new URLSearchParams(qs), p);
  const f = (qs: string, p: Parameters<typeof leerParametros>[1]) => { const r = ok(qs, p); assert.ok("fallo" in r, qs); return (r as { fallo: string }).fallo; };
  assert.match(f("desde=2026-02-30", ["desde"]), /fecha AAAA-MM-DD/);
  assert.match(f("desde=01/11/2026", ["desde"]), /fecha AAAA-MM-DD/);
  assert.match(f("desde=2026-13-01", ["desde"]), /fecha/);
  assert.match(f("worker_ref=no-es-uuid", ["worker_ref"]), /identificador/);
  assert.match(f("periodo=1' or 1=1--", ["periodo"]), /identificador/);
  assert.match(f("limite=abc", ["limite"]), /entero/);
  assert.match(f("limite=-1", ["limite"]), /entero/);
  assert.match(f("limite=1000", ["limite"]), /entero/);
  assert.match(f("cursor=con espacios", ["cursor"]), /cursor/);
  assert.match(f("cursor=" + "a".repeat(201), ["cursor"]), /cursor/);
  assert.match(f("todos=quizas", ["todos"]), /true o false/);
  assert.match(f("otra=1", ["desde"]), /no existe en esta ruta/);
  assert.match(f("desde=2026-11-01&desde=2026-11-02", ["desde"]), /se repite/);
  assert.deepEqual(ok("desde=2026-02-28&todos=0", ["desde", "todos"]), { args: ["2026-02-28", false] });
  assert.deepEqual(ok("desde=2028-02-29", ["desde"]), { args: ["2028-02-29"] }, "el 29 de febrero de un año bisiesto");
});

test("un parámetro inválido da 400 sin llamar a la base", async () => {
  const { dep, llamadas } = db();
  const r = await manejar(dep, get("/v1/fichajes", "desde=ayer&hasta=hoy"));
  assert.equal(r.status, 400);
  assert.equal((r.cuerpo as { error: { codigo: string } }).error.codigo, "parametro_invalido");
  assert.equal(llamadas.length, 0);
  assert.equal((await manejar(dep, get("/v1/estado", "x=" + "a".repeat(2100)))).status, 400);
});

test("un fallo de la base da 500 genérico, sin detalles", async () => {
  const dep: DependenciasApi = { llamar: async () => { throw new Error("password authentication failed for user ops_integracion"); } };
  const r = await manejar(dep, get("/v1/estado"));
  assert.equal(r.status, 500);
  assert.ok(!JSON.stringify(r.cuerpo).includes("password"));
});

test('el origen (huella SHA-256 de la IP) viaja como último argumento solo si es válido', async () => {
  const llamadas: { funcion: string; args: unknown[] }[] = [];
  const dep: DependenciasApi = { llamar: async (funcion, args) => { llamadas.push({ funcion, args }); return { estado: 200, cuerpo: {} }; } };
  const h = 'ab'.repeat(32);
  const base = { metodo: 'GET', ruta: '/v1/estado', consulta: new URLSearchParams(), autorizacion: `Bearer ${TOKEN}` };
  await manejar(dep, { ...base, origen: h });
  await manejar(dep, { ...base, origen: null });
  await manejar(dep, { ...base, origen: '203.0.113.9' });
  await manejar(dep, { ...base });
  assert.deepEqual(llamadas.map((l) => l.args), [[TOKEN, h], [TOKEN], [TOKEN], [TOKEN]], 'una dirección IP en claro no pasa: solo la huella de 64 cifras');
  assert.deepEqual(tiposDe('api_estado', 2), ['text', 'text']);
  assert.deepEqual(tiposDe('api_estado', 1), ['text']);
  assert.deepEqual(tiposDe('api_fichajes', 8), [...LLAMADAS['/v1/fichajes']!.tipos, 'text']);
  assert.throws(() => tiposDe('otra', 1));
});
