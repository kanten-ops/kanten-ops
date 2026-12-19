// El documento OpenAPI de la API de lectura es coherente con la implementación: mismas rutas y parámetros, mismas respuestas de error, mismos
// eventos de webhook que la base, todos los $ref resuelven y los esquemas validan ejemplos buenos y rechazan malos.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LLAMADAS } from "../../supabase/functions/_shared/api_publica.ts";
import { leerOpenApi, parametrosDe, validadorDe } from "./openapi.ts";

const doc = leerOpenApi();
const U = "6776b177-39a6-4b4f-bb17-315053ae0f3e";
const H = "a".repeat(64);

test("versión, idioma y seguridad", () => {
  assert.equal(doc.openapi, "3.1.0");
  assert.match(doc.info.title, /API de lectura y webhooks de OpskrOn/);
  assert.deepEqual(doc.security, [{ claveApi: [] }]);
  const c = doc.components.securitySchemes.claveApi as { type: string; scheme: string };
  assert.deepEqual([c.type, c.scheme], ["http", "bearer"]);
  for (const [ruta, p] of Object.entries(doc.paths)) {
    assert.ok(p.get.summary.length > 5, `${ruta} tiene resumen`);
    assert.match(p.get.operationId, /^[a-z][A-Za-z]+$/);
  }
});

test("las rutas del documento son exactamente las que implementa la función de borde", () => {
  assert.deepEqual(Object.keys(doc.paths).sort(), Object.keys(LLAMADAS).sort());
});

test("los parámetros de cada ruta son los que valida la implementación, y desde y hasta son obligatorios donde la base los exige", () => {
  for (const [ruta, llamada] of Object.entries(LLAMADAS)) {
    const nombres = parametrosDe(doc, ruta).map((p) => p.name).sort();
    assert.deepEqual(nombres, [...llamada.params].sort(), ruta);
    assert.ok(parametrosDe(doc, ruta).every((p) => p.in === "query"));
  }
  for (const ruta of ["/v1/fichajes", "/v1/ausencias"]) {
    const req = parametrosDe(doc, ruta).filter((p) => p.required).map((p) => p.name).sort();
    assert.deepEqual(req, ["desde", "hasta"], ruta);
  }
});

test("cada ruta documenta éxito, 401 y 429, y 400 si admite parámetros", () => {
  for (const [ruta, p] of Object.entries(doc.paths)) {
    const c = Object.keys(p.get.responses);
    for (const esperado of ["200", "401", "403", "429"]) assert.ok(c.includes(esperado), `${ruta} documenta ${esperado}`);
    if (LLAMADAS[ruta]!.params.length > 0) assert.ok(c.includes("400"), `${ruta} documenta 400`);
  }
});

test("los eventos de webhook del documento son los que la base admite", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20270135000200_integraciones_api_y_webhooks.sql", import.meta.url), "utf8");
  const lista = /eventos <@ array\[([^\]]+)\]/.exec(sql)![1]!.split(",").map((s) => s.trim().replace(/'/g, "")).sort();
  assert.deepEqual(Object.keys(doc.webhooks).sort(), lista);
});

test("todos los $ref resuelven dentro del documento", () => {
  const refs = [...JSON.stringify(doc).matchAll(/"\$ref":"#\/([^"]+)"/g)].map((m) => m[1]!);
  assert.ok(refs.length > 30);
  for (const r of refs) {
    let n: unknown = doc;
    for (const k of r.split("/")) n = (n as Record<string, unknown>)?.[k];
    assert.ok(n !== undefined, `#/${r} existe`);
  }
});

test("los códigos de error del esquema son los que devuelve la base y la capa HTTP", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20270135000200_integraciones_api_y_webhooks.sql", import.meta.url), "utf8");
  const http = readFileSync(new URL("../../supabase/functions/_shared/api_publica.ts", import.meta.url), "utf8");
  const usados = new Set([...sql.matchAll(/'codigo', '([a-z_]+)'/g), ...http.matchAll(/error\(\d{3}, "([a-z_]+)"/g)].map((m) => m[1]!));
  for (const m of sql.matchAll(/integ\.error\(\d{3}, '([a-z_]+)'/g)) usados.add(m[1]!);
  const doc_ = ((doc.components.schemas.Error as { properties: { error: { properties: { codigo: { enum: string[] } } } } }).properties.error.properties.codigo.enum);
  for (const c of usados) assert.ok(doc_.includes(c), `el código ${c} está documentado`);
  for (const c of doc_) assert.ok(usados.has(c), `el código ${c} documentado existe en la implementación`);
});

test("los esquemas validan ejemplos correctos y rechazan los incorrectos", () => {
  const ok = (n: string, v: unknown) => assert.equal(validadorDe(doc, n)(v), null, n);
  const mal = (n: string, v: unknown) => assert.notEqual(validadorDe(doc, n)(v), null, n);
  const periodo = { periodo_id: U, etiqueta: "Noviembre", desde: "2026-11-01", hasta: "2026-11-30", version: 1, cierre_id: U, cerrado_en: "2026-12-01T10:00:00Z", huella: H, lineas: 2 };
  ok("Periodo", periodo);
  mal("Periodo", { ...periodo, huella: "xyz" });
  mal("Periodo", { ...periodo, lineas: undefined });
  const linea = {
    periodo_id: U, desde: "2026-11-01", hasta: "2026-11-30", version: 1, cierre_id: U, huella_cierre: H, worker_ref: U, codigo_empleado: null, sede_id: null,
    unidades: "minutos", minutos: { trabajados: 1, ordinarios: 1, extra: 0, nocturnos: 0, festivos: 0, extra_pagar: 0, extra_recuperar: 0 }, huella_linea: H,
    ausencias_dias: { vacaciones: 2 }, pluses: { transporte: { cantidad: 45.5, unidad: "importe" } },
  };
  ok("LineaHoras", linea);
  mal("LineaHoras", { ...linea, unidades: "horas" });
  mal("LineaHoras", { ...linea, minutos: { trabajados: 1 } });
  const jornada = { worker_ref: U, codigo_empleado: "E-1", sede_id: U, entrada_event_id: U, salida_event_id: U, inicio: "2026-11-02T07:00:00Z", fin: "2026-11-02T15:00:00Z", duracion_s: 28800, estado: "valida", computa: true, marcas: [], zona_horaria: "Europe/Madrid" };
  ok("Jornada", jornada);
  mal("Jornada", { ...jornada, computa: "si" });
  const aus = { ausencia_id: U, worker_ref: U, codigo_empleado: null, sede_id: null, categoria: "vacaciones", tipo: null, clase: "solicitada", desde: "2026-11-23", hasta: "2026-11-24", dias: 2, estado: "aprobada", creada_en: "2026-11-01T10:00:00Z" };
  ok("Ausencia", aus);
  mal("Ausencia", { ...aus, categoria: "gripe" });
  ok("Clave", { nombre: "Suite", prefijo: "opk_ab12cd34", alcances: ["fichajes"], limite_por_minuto: 60, caduca_en: "2027-03-01T00:00:00Z" });
  mal("Clave", { nombre: "Suite", prefijo: "opk_ab12cd34", alcances: ["nominas"], limite_por_minuto: 60, caduca_en: "2027-03-01T00:00:00Z" });
  ok("Error", { error: { codigo: "ritmo_excedido", mensaje: "x" } });
  mal("Error", { error: { codigo: "otro", mensaje: "x" } });
  const base = { id: U, creado_en: "2026-12-19T10:00:00Z" };
  ok("EventoPeriodoCerrado", { ...base, evento: "periodo.cerrado", datos: { periodo_id: U, cierre_id: U, version: 1, etiqueta: "N", desde: "2026-11-01", hasta: "2026-11-30", lineas: 1, huella: H, forzado: false, cerrado_en: "2026-12-01T10:00:00Z" } });
  mal("EventoPeriodoCerrado", { ...base, evento: "periodo.reabierto", datos: {} });
  ok("EventoPeriodoReabierto", { ...base, evento: "periodo.reabierto", datos: { periodo_id: U, cierre_id: U, etiqueta: "N", desde: "2026-11-01", hasta: "2026-11-30", reabierto_en: "2026-12-02T10:00:00Z" } });
  ok("EventoAusencia", { ...base, evento: "ausencia.aprobada", datos: { ausencia_id: U, worker_ref: U, categoria: "vacaciones", desde: "2026-11-23", hasta: "2026-11-24", dias: 2, estado: "aprobada", en: "2026-11-02T10:00:00Z" } });
  ok("EventoCorreccion", { ...base, evento: "fichaje.corregido", datos: { correccion_id: U, worker_ref: U, tipo: "anadir_salida", motivo: "olvido", aprobada_en: "2026-11-02T10:00:00Z" } });
});
