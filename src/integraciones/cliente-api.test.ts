// Pruebas del cliente de la API y de la conversión, contra un servidor HTTP local que imita a la API (paginación, 429, errores).
import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { aCsv, construirTabla } from "../nomina/exportar.ts";
import { destinoPorId } from "../nomina/formatos/catalogo.ts";
import type { PerfilExport } from "../nomina/tipos.ts";
import { ClienteApi, ErrorApi } from "./cliente-api.ts";
import { informeDesdeApi, type LineaApiHoras, type PeriodoApi } from "./conversion.ts";

const CLAVE = "opk_ab12cd34_" + "1".repeat(64);
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

async function servidor(h: (req: IncomingMessage, res: ServerResponse, n: number) => void) {
  let n = 0;
  const s = createServer((req, res) => h(req, res, ++n));
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, cerrar: () => new Promise<void>((r) => s.close(() => r())), llamadas: () => n };
}
const json = (res: ServerResponse, st: number, c: unknown, cab: Record<string, string> = {}) => { res.writeHead(st, { "content-type": "application/json", ...cab }); res.end(JSON.stringify(c)); };

test("el cliente rechaza claves mal formadas y direcciones que no son https", () => {
  assert.throws(() => new ClienteApi({ url: "https://x.test", clave: "opk_mal" }), /forma opk_/);
  assert.throws(() => new ClienteApi({ url: "http://servidor.ejemplo.test", clave: CLAVE }), /https/);
  assert.doesNotThrow(() => new ClienteApi({ url: "http://localhost:3000", clave: CLAVE }));
});

test("envía la clave como Bearer, los parámetros sin vacíos y lee las cabeceras de ritmo", async () => {
  let visto: IncomingMessage | undefined;
  const s = await servidor((req, res) => { visto = req; json(res, 200, { datos: [], siguiente: null }, { "x-ratelimit-limit": "60", "x-ratelimit-remaining": "59", "x-ratelimit-reset": "30" }); });
  try {
    const c = new ClienteApi({ url: s.url + "/", clave: CLAVE });
    const r = await c.get("/v1/fichajes", { desde: "2026-11-01", hasta: "2026-11-07", cursor: null, todos: undefined, limite: 25 });
    assert.equal(visto!.headers.authorization, `Bearer ${CLAVE}`);
    assert.equal(visto!.url, "/v1/fichajes?desde=2026-11-01&hasta=2026-11-07&limite=25");
    assert.deepEqual(r.ritmo, { limite: 60, restante: 59, reinicio_s: 30 });
  } finally { await s.cerrar(); }
});

test("sigue los cursores hasta el final y en orden", async () => {
  const paginas: Record<string, { datos: number[]; siguiente: string | null }> = { "": { datos: [1, 2], siguiente: "p2" }, p2: { datos: [3], siguiente: "p3" }, p3: { datos: [4, 5], siguiente: null } };
  const s = await servidor((req, res) => json(res, 200, paginas[new URL(req.url!, "http://x").searchParams.get("cursor") ?? ""]));
  try {
    assert.deepEqual(await new ClienteApi({ url: s.url, clave: CLAVE }).todas("/v1/ausencias", { desde: "2026-11-01", hasta: "2026-11-30" }), [1, 2, 3, 4, 5]);
    assert.equal(s.llamadas(), 3);
  } finally { await s.cerrar(); }
});

test("un servidor que repite el cursor no hace un bucle infinito", async () => {
  const s = await servidor((_req, res) => json(res, 200, { datos: [1], siguiente: "igual" }));
  try {
    await assert.rejects(new ClienteApi({ url: s.url, clave: CLAVE }).todas("/v1/horas"), /repitió un cursor/);
  } finally { await s.cerrar(); }
});

test("ante un 429 espera lo que dice Retry-After y reintenta; si sigue, falla con el código", async () => {
  const esperas: number[] = [];
  const s = await servidor((_req, res, n) => n < 3 ? json(res, 429, { error: { codigo: "ritmo_excedido", mensaje: "Límite" } }, { "retry-after": "7" }) : json(res, 200, { datos: ["ok"], siguiente: null }));
  try {
    const c = new ClienteApi({ url: s.url, clave: CLAVE, dormir: async (ms) => { esperas.push(ms); } });
    assert.deepEqual((await c.get<{ datos: string[] }>("/v1/estado")).cuerpo.datos, ["ok"]);
    assert.deepEqual(esperas, [7000, 7000]);
  } finally { await s.cerrar(); }
  const s2 = await servidor((_req, res) => json(res, 429, { error: { codigo: "ritmo_excedido", mensaje: "Límite" } }, { "retry-after": "3600" }));
  try {
    const esperas2: number[] = [];
    const c = new ClienteApi({ url: s2.url, clave: CLAVE, dormir: async (ms) => { esperas2.push(ms); }, reintentos429: 2 });
    await assert.rejects(c.get("/v1/estado"), (e: ErrorApi) => e.estado === 429 && e.codigo === "ritmo_excedido");
    assert.deepEqual(esperas2, [65_000, 65_000], "la espera se acota");
    assert.equal(s2.llamadas(), 3);
  } finally { await s2.cerrar(); }
});

test("los errores traen el código y el mensaje de la API y nunca la clave", async () => {
  const s = await servidor((_req, res) => json(res, 403, { error: { codigo: "sin_alcance", mensaje: "La clave no tiene el alcance «horas»." } }));
  try {
    await assert.rejects(new ClienteApi({ url: s.url, clave: CLAVE }).get("/v1/horas"), (e: ErrorApi) => {
      assert.equal(e.estado, 403); assert.equal(e.codigo, "sin_alcance"); assert.ok(!e.message.includes(CLAVE)); return true;
    });
  } finally { await s.cerrar(); }
  const s2 = await servidor((_req, res) => { res.writeHead(502); res.end("<html>Bad gateway</html>"); });
  try {
    await assert.rejects(new ClienteApi({ url: s2.url, clave: CLAVE }).get("/v1/horas"), (e: ErrorApi) => e.estado === 502 && e.codigo === "error_desconocido");
  } finally { await s2.cerrar(); }
});

test("de la API al CSV: las líneas de /v1/horas se exportan con un perfil y cuadran con lo que dio la API", () => {
  const periodo: PeriodoApi = { periodo_id: U(1), etiqueta: "Noviembre 2026", desde: "2026-11-01", hasta: "2026-11-30", version: 2, cierre_id: U(2), huella: "a".repeat(64), cerrado_en: "2026-12-01T09:00:00Z", lineas: 2 };
  const linea = (n: number, cod: string | null, min: number, extra: number, vac: number): LineaApiHoras => ({
    periodo_id: U(1), desde: "2026-11-01", hasta: "2026-11-30", version: 2, cierre_id: U(2), huella_cierre: "a".repeat(64), worker_ref: U(10 + n), codigo_empleado: cod, sede_id: null, unidades: "minutos",
    minutos: { trabajados: min, ordinarios: min - extra, extra, nocturnos: 0, festivos: 0, extra_pagar: extra, extra_recuperar: 0 }, dias_trabajados: 20, ausencias_dias: vac ? { vacaciones: vac } : {}, huella_linea: "b".repeat(64),
  });
  const datos = [linea(1, "E-001", 9605, 125, 2), linea(2, null, 7200, 0, 0)];
  const inf = informeDesdeApi(periodo, datos);
  assert.equal(inf.cierre!.hash, "a".repeat(64));
  assert.equal(inf.lineas[1]!.variables.ficha.codigo_empleado, null);
  const perfil: PerfilExport = { id: "x", ...destinoPorId("generico_empleado")!.perfil!, fila_totales: true };
  const t = construirTabla(perfil, inf);
  const csv = aCsv(t, perfil).split("\r\n");
  assert.equal(csv[0]!.split(";")[0], "\uFEFFCódigo empleado", "la primera celda lleva la marca UTF-8 de Excel");
  assert.equal(t.filas[0]![t.cabecera.indexOf("Horas trabajadas")], 160.08);
  assert.equal(t.filas[2]![t.cabecera.indexOf("Horas trabajadas")], Math.round(((9605 + 7200) / 60) * 100) / 100, "el total es la suma de los minutos que dio la API");
  assert.equal(t.filas[1]![0], null, "sin código de empleado sale vacío, no «null»");
  assert.ok(!aCsv(t, perfil).includes("null"));
});
