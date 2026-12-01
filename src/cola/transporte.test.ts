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
