// Transporte por fetch hacia ledger.ingerir_evento, con un fetch falso (no hay servidor aquí).
import assert from "node:assert/strict";
import { test } from "node:test";
import { crearTransporteFetch, ErrorTransporte, interpretarRespuesta, transporteSinDestino, type EventoSaliente } from "./transporte.ts";

const ev = (n: number): EventoSaliente => ({ event_id: `0000000${n}-0000-7000-8000-000000000000`, contenido: `{"event_id":"${n}","x":"á"}` });

interface Llamada {
  url: string;
  init: RequestInit;
}

function fetchFalso(respuestas: (Response | Error)[]) {
  const llamadas: Llamada[] = [];
  const f = (async (url: string, init: RequestInit) => {
    llamadas.push({ url, init });
    const r = respuestas.shift();
    if (!r) throw new Error("no hay más respuestas preparadas");
    if (r instanceof Error) throw r;
    return r;
  }) as unknown as typeof fetch;
  return { f, llamadas };
}

const json = (status: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

test("interpretarRespuesta traduce el contrato de ledger.ingerir_evento", () => {
  const id = "e";
  assert.deepEqual(interpretarRespuesta(id, 200, { estado: "creado", seq: 7 }), { event_id: id, resultado: "creado", seq: 7 });
  assert.equal(interpretarRespuesta(id, 200, { estado: "duplicado", seq: 7 }).resultado, "duplicado");
  assert.deepEqual(interpretarRespuesta(id, 200, { estado: "rechazado", motivo: "evento_repetido_distinto" }), {
    event_id: id,
    resultado: "rechazado",
    motivo: "evento_repetido_distinto",
  });
  assert.equal(interpretarRespuesta(id, 200, { otra: 1 }).resultado, "reintentar", "una respuesta desconocida no se da por buena");
  const invalido = interpretarRespuesta(id, 400, { code: "22023", message: "event_type no es válido" });
  assert.deepEqual([invalido.resultado, invalido.motivo], ["rechazado", "contenido_invalido: event_type no es válido"]);
  assert.equal(interpretarRespuesta(id, 403, { code: "42501", message: "Sin permiso" }).resultado, "rechazado");
  for (const s of [401, 408, 409, 425, 429, 500, 502, 503, 504]) assert.equal(interpretarRespuesta(id, s, null).resultado, "reintentar", `HTTP ${s}`);
  assert.equal(interpretarRespuesta(id, 404, null).resultado, "rechazado");
});

test("fetch envía cada evento con el texto exacto, en orden, con las cabeceras de Supabase", async () => {
  const { f, llamadas } = fetchFalso([json(200, { estado: "creado", seq: 1 }), json(200, { estado: "duplicado", seq: 2 })]);
  const t = crearTransporteFetch({ url: "https://ejemplo.invalid/rest/v1/rpc/ingerir_evento", claveApi: "publica", token: () => "jwt", fetch: f });
  const r = await t.enviar([ev(1), ev(2)]);
  assert.deepEqual(r.map((x) => x.resultado), ["creado", "duplicado"]);
  assert.equal(llamadas.length, 2);
  const h = llamadas[0]!.init.headers as Record<string, string>;
  assert.equal(h.apikey, "publica");
  assert.equal(h.authorization, "Bearer jwt");
  assert.equal(h["content-profile"], "ledger");
  assert.equal(llamadas[0]!.init.method, "POST");
  assert.deepEqual(JSON.parse(String(llamadas[1]!.init.body)), { p_contenido: ev(2).contenido }, "el contenido viaja como texto, sin reserializar");
});

test("fetch se detiene en el primer fallo pasajero y no adelanta los siguientes", async () => {
  const { f, llamadas } = fetchFalso([json(200, { estado: "creado" }), json(503, { message: "caído" }), json(200, { estado: "creado" })]);
  const r = await crearTransporteFetch({ url: "u", fetch: f }).enviar([ev(1), ev(2), ev(3)]);
  assert.equal(llamadas.length, 2);
  assert.deepEqual(r.map((x) => x.resultado), ["creado", "reintentar"]);
});

test("fetch: un rechazo definitivo no detiene el lote", async () => {
  const { f, llamadas } = fetchFalso([json(400, { code: "22023", message: "malo" }), json(200, { estado: "creado" })]);
  const r = await crearTransporteFetch({ url: "u", fetch: f, perfil: null }).enviar([ev(1), ev(2)]);
  assert.equal(llamadas.length, 2);
  assert.deepEqual(r.map((x) => x.resultado), ["rechazado", "creado"]);
  assert.equal((llamadas[0]!.init.headers as Record<string, string>)["content-profile"], undefined);
});

test("fetch sin red: lanza si no salió ninguno y devuelve lo conseguido si cae a mitad", async () => {
  const sinRed = fetchFalso([new TypeError("Failed to fetch")]);
  await assert.rejects(crearTransporteFetch({ url: "u", fetch: sinRed.f }).enviar([ev(1)]), ErrorTransporte);
  const aMitad = fetchFalso([json(200, { estado: "creado" }), new TypeError("Failed to fetch")]);
  const r = await crearTransporteFetch({ url: "u", fetch: aMitad.f }).enviar([ev(1), ev(2), ev(3)]);
  assert.deepEqual(r.map((x) => x.event_id), [ev(1).event_id], "los que no tienen resultado se reintentarán");
});

test("fetch: una respuesta que no es JSON se reintenta", async () => {
  const { f } = fetchFalso([new Response("<html>pasarela</html>", { status: 200 })]);
  const [r] = await crearTransporteFetch({ url: "u", fetch: f }).enviar([ev(1)]);
  assert.equal(r?.resultado, "reintentar");
});

test("fetch admite el cuerpo de la función de borde y su motivo de rechazo", async () => {
  const { f, llamadas } = fetchFalso([json(403, { estado: "rechazado", motivo: "dispositivo_no_registrado" })]);
  const t = crearTransporteFetch({ url: "u", fetch: f, perfil: null, componerCuerpo: (e) => ({ dispositivo_id: "d", contenido: e.contenido, firma: "AAAA" }) });
  const [r] = await t.enviar([ev(1)]);
  assert.deepEqual([r?.resultado, r?.motivo], ["rechazado", "sin_permiso: dispositivo_no_registrado"]);
  assert.deepEqual(JSON.parse(String(llamadas[0]!.init.body)), { dispositivo_id: "d", contenido: ev(1).contenido, firma: "AAAA" });
});

test("sin destino configurado, el transporte falla y todo queda pendiente", async () => {
  await assert.rejects(transporteSinDestino.enviar([ev(1)]), ErrorTransporte);
});

// Correcciones de la revisión de seguridad de la 1.3 (D-071), contra las respuestas de
// dispositivos.borde_ingerir y de la función de borde (supabase/functions/_shared/firma.ts).
test("A1: «retenido» de borde_ingerir es un estado propio con motivo, no una respuesta desconocida", () => {
  const r = interpretarRespuesta("e", 200, { estado: "retenido", motivo: "contador_menor", id: "0f0e0d0c-0b0a-4908-8706-050403020100" });
  assert.deepEqual([r.resultado, r.motivo], ["retenido", "contador_menor"]);
});

test("A2: el exceso de ritmo es pasajero y trae la espera, en el cuerpo o en Retry-After", () => {
  const cuerpo = interpretarRespuesta("e", 200, { estado: "reintentar", motivo: "ritmo_excedido", espera_s: 12 });
  assert.deepEqual([cuerpo.resultado, cuerpo.motivo, cuerpo.esperaMs], ["reintentar", "ritmo_excedido", 12_000]);
  const cabecera = interpretarRespuesta("e", 429, { estado: "reintentar", motivo: "ritmo_excedido" }, "30");
  assert.deepEqual([cabecera.resultado, cabecera.esperaMs], ["reintentar", 30_000]);
  assert.equal(interpretarRespuesta("e", 429, null, "mañana").esperaMs, undefined, "una cabecera ilegible no inventa una espera");
});

test("A3: los 4xx definitivos de la función de borde se marcan rechazados con su motivo", () => {
  const r = interpretarRespuesta("e", 422, { estado: "rechazado", motivo: "contenido_no_valido" });
  assert.deepEqual([r.resultado, r.motivo], ["rechazado", "contenido_no_valido"]);
  assert.equal(interpretarRespuesta("e", 403, { estado: "rechazado", motivo: "sin_permiso" }).resultado, "rechazado");
  assert.equal(interpretarRespuesta("e", 500, { estado: "error" }).resultado, "reintentar", "un 500 sin código sigue siendo pasajero");
});

test("fetch: un retenido no detiene el lote y un 429 sí, con la espera de Retry-After", async () => {
  const conRetry = new Response(JSON.stringify({ estado: "reintentar", motivo: "ritmo_excedido", espera_s: 7 }), {
    status: 429,
    headers: { "content-type": "application/json", "retry-after": "7" },
  });
  const { f, llamadas } = fetchFalso([json(200, { estado: "retenido", motivo: "contador_menor" }), json(200, { estado: "creado" }), conRetry, json(200, { estado: "creado" })]);
  const r = await crearTransporteFetch({ url: "u", fetch: f, perfil: null }).enviar([ev(1), ev(2), ev(3), ev(4)]);
  assert.equal(llamadas.length, 3);
  assert.deepEqual(r.map((x) => x.resultado), ["retenido", "creado", "reintentar"]);
  assert.equal(r[2]?.esperaMs, 7_000);
});
