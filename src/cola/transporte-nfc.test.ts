import { test } from "node:test";
import assert from "node:assert/strict";
import { enrutarPorEtiqueta, llevaMensajeDeEtiqueta } from "./transporte-nfc.ts";
import { crearTransporteFetch, ErrorTransporte, type EventoSaliente, type ResultadoEvento, type TransporteEventos } from "./transporte.ts";

const SDM = `${"ab".repeat(16)}:${"cd".repeat(8)}`;
const conEtiqueta = (id: string): EventoSaliente => ({ event_id: id, contenido: JSON.stringify({ event_id: id, declared_metodo: "nfc_sdm", sdm: SDM }) });
const sinEtiqueta = (id: string): EventoSaliente => ({ event_id: id, contenido: JSON.stringify({ event_id: id, declared_metodo: "sesion_app" }) });

function destino(nombre: string, registro: string[], resultado: (ev: EventoSaliente) => ResultadoEvento["resultado"] = () => "creado"): TransporteEventos {
  return { async enviar(lote) { return lote.map((ev) => { registro.push(`${nombre}:${ev.event_id}`); return { event_id: ev.event_id, resultado: resultado(ev) }; }); } };
}

test("solo el contenido con la clave sdm se considera fichaje con etiqueta", () => {
  assert.equal(llevaMensajeDeEtiqueta(conEtiqueta("a").contenido), true);
  assert.equal(llevaMensajeDeEtiqueta(sinEtiqueta("a").contenido), false);
  assert.equal(llevaMensajeDeEtiqueta("no es json"), false);
  assert.equal(llevaMensajeDeEtiqueta("[]"), false);
  assert.equal(llevaMensajeDeEtiqueta('"sdm"'), false);
});

test("cada evento va a su destino, en el orden de la cola", async () => {
  const reg: string[] = [];
  const t = enrutarPorEtiqueta(destino("rpc", reg), destino("nfc", reg));
  const r = await t.enviar([sinEtiqueta("1"), conEtiqueta("2"), conEtiqueta("3"), sinEtiqueta("4")]);
  assert.deepEqual(reg, ["rpc:1", "nfc:2", "nfc:3", "rpc:4"]);
  assert.deepEqual(r.map((x) => x.event_id), ["1", "2", "3", "4"]);
});

test("un resultado pasajero detiene el lote: los siguientes no se adelantan", async () => {
  const reg: string[] = [];
  const t = enrutarPorEtiqueta(destino("rpc", reg), destino("nfc", reg, (ev) => (ev.event_id === "2" ? "reintentar" : "creado")));
  const r = await t.enviar([sinEtiqueta("1"), conEtiqueta("2"), sinEtiqueta("3")]);
  assert.deepEqual(reg, ["rpc:1", "nfc:2"]);
  assert.deepEqual(r.map((x) => x.resultado), ["creado", "reintentar"]);
});

test("rechazado y retenido no detienen el lote", async () => {
  const reg: string[] = [];
  const t = enrutarPorEtiqueta(destino("rpc", reg), destino("nfc", reg, (ev) => (ev.event_id === "1" ? "retenido" : ev.event_id === "2" ? "rechazado" : "creado")));
  const r = await t.enviar([conEtiqueta("1"), conEtiqueta("2"), sinEtiqueta("3")]);
  assert.deepEqual(r.map((x) => x.resultado), ["retenido", "rechazado", "creado"]);
});

test("sin red en el primer evento sube el error; con eventos ya contestados se devuelven los que hay", async () => {
  const cae: TransporteEventos = { async enviar() { throw new ErrorTransporte("Sin conexión"); } };
  const reg: string[] = [];
  await assert.rejects(() => enrutarPorEtiqueta(destino("rpc", reg), cae).enviar([conEtiqueta("1")]), /Sin conexión/);
  const r = await enrutarPorEtiqueta(destino("rpc", reg), cae).enviar([sinEtiqueta("1"), conEtiqueta("2"), sinEtiqueta("3")]);
  assert.deepEqual(r.map((x) => x.event_id), ["1"]);
});

test("con el transporte real: el fichaje con etiqueta va a la función de borde con el mismo cuerpo, y el resto a la RPC", async () => {
  const llamadas: { url: string; cuerpo: Record<string, unknown>; auth: string | null }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    llamadas.push({ url, cuerpo: JSON.parse(init.body as string), auth: (init.headers as Record<string, string>).authorization ?? null });
    return new Response(JSON.stringify({ estado: "creado", seq: llamadas.length }), { status: 200 });
  }) as unknown as typeof fetch;
  const cuerpo = async (ev: EventoSaliente) => ({ p_contenido: ev.contenido, p_turno_ref: null, p_evidencia: {} });
  const t = enrutarPorEtiqueta(
    crearTransporteFetch({ url: "https://x/rest/v1/rpc/fichar", token: () => "tk", perfil: "api", fetch: f, componerCuerpo: cuerpo }),
    crearTransporteFetch({ url: "https://x/functions/v1/fichaje-nfc/fichar", token: () => "tk", perfil: null, fetch: f, componerCuerpo: cuerpo }),
  );
  const r = await t.enviar([sinEtiqueta("1"), conEtiqueta("2")]);
  assert.deepEqual(r.map((x) => x.resultado), ["creado", "creado"]);
  assert.deepEqual(llamadas.map((l) => l.url), ["https://x/rest/v1/rpc/fichar", "https://x/functions/v1/fichaje-nfc/fichar"]);
  assert.equal(JSON.parse(llamadas[1]!.cuerpo.p_contenido as string).sdm, SDM, "el mensaje de la etiqueta viaja dentro del evento, sin tocarlo");
  assert.equal(llamadas[1]!.auth, "Bearer tk");
});

test("las respuestas del borde se entienden: retenido y rechazado definitivos, 401 pasajero", async () => {
  const respuestas = [
    new Response(JSON.stringify({ estado: "retenido", motivo: "contador_repetido", id: "x" }), { status: 200 }),
    new Response(JSON.stringify({ estado: "rechazado", motivo: "placa_revocada" }), { status: 200 }),
    new Response(JSON.stringify({ estado: "reintentar", motivo: "sin_sesion" }), { status: 401 }),
  ];
  const f = (async () => respuestas.shift()) as unknown as typeof fetch;
  const t = crearTransporteFetch({ url: "https://x/f", token: () => "tk", perfil: null, fetch: f, componerCuerpo: async (ev) => ({ p_contenido: ev.contenido }) });
  const r = await t.enviar([conEtiqueta("1"), conEtiqueta("2"), conEtiqueta("3"), conEtiqueta("4")]);
  assert.deepEqual(r.map((x) => `${x.resultado}:${x.motivo ?? ""}`), ["retenido:contador_repetido", "rechazado:placa_revocada", "reintentar:sin_sesion"]);
});
