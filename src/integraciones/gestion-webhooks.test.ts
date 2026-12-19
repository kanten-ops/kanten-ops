// La consola pide el alta de un webhook y la rotación del secreto a la función de borde «webhooks-gestion», no a la base directamente (D-113).
import assert from "node:assert/strict";
import { test } from "node:test";
import { ErrorApi } from "../lib/api.ts";
import type { ClienteOps } from "../lib/supabase.ts";
import { integraciones, llamarGestionWebhooks } from "./api-integraciones.ts";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proyecto.supabase.example/";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "clave-anonima-de-prueba";

const cliente = (sesion: boolean) => ({ auth: { getSession: async () => ({ data: { session: sesion ? { access_token: "tok-de-sesion" } : null } }) } }) as unknown as ClienteOps;
const resp = (status: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

test("el alta va a la función de borde con la sesión de la persona, nunca a rest/v1/rpc", async () => {
  const vistas: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => (vistas.push({ url, init }), resp(200, { id: "i1", secreto: "whsec_" + "a".repeat(64) }))) as unknown as typeof fetch;
  const r = await llamarGestionWebhooks<{ secreto: string }>(cliente(true), "/webhook/guardar", { nombre: "x", url: "https://h.test/x", eventos: ["periodo.cerrado"] }, f);
  assert.match(r.secreto, /^whsec_/);
  assert.equal(vistas[0]!.url, "https://proyecto.supabase.example/functions/v1/webhooks-gestion/webhook/guardar");
  const cab = vistas[0]!.init.headers as Record<string, string>;
  assert.equal(cab.authorization, "Bearer tok-de-sesion");
  assert.equal(cab.apikey, "clave-anonima-de-prueba");
  assert.ok(!JSON.stringify(vistas).includes("p_kek"), "la consola no manda ninguna clave de envoltura");
});

test("errores: sin sesión, sin red, sin servicio y rechazo de la base con su mensaje", async () => {
  const f = (r: Response) => (async () => r) as unknown as typeof fetch;
  await assert.rejects(llamarGestionWebhooks(cliente(false), "/webhook/rotar", { id: "x" }, f(resp(200, {}))), (e: unknown) => e instanceof ErrorApi && /sesión ha caducado/.test(e.message));
  await assert.rejects(llamarGestionWebhooks(cliente(true), "/webhook/rotar", { id: "x" }, (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch),
    (e: unknown) => e instanceof ErrorApi && e.sinRed);
  await assert.rejects(llamarGestionWebhooks(cliente(true), "/webhook/rotar", { id: "x" }, f(resp(503, { motivo: "servicio_sin_clave_de_envoltura" }))),
    (e: unknown) => e instanceof ErrorApi && /no está disponible/.test(e.message));
  await assert.rejects(llamarGestionWebhooks(cliente(true), "/webhook/guardar", {}, f(resp(400, { estado: "rechazado", motivo: "tope_de_webhooks", codigo: "22023", mensaje: "Una empresa tiene como mucho 10 webhooks" }))),
    (e: unknown) => e instanceof ErrorApi && /como mucho 10 webhooks/.test(e.message));
});

test("guardarWebhook y rotarSecreto usan la función de borde", async () => {
  const urls: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string) => (urls.push(url), resp(200, { id: "i", secreto: "whsec_" + "b".repeat(64), aviso: "ok" }))) as unknown as typeof fetch;
  try {
    await integraciones.guardarWebhook(cliente(true), { nombre: "x", url: "https://h.test/x", eventos: ["periodo.cerrado"], activo: true });
    await integraciones.rotarSecreto(cliente(true), "11111111-1111-4111-8111-111111111111", 24);
  } finally {
    globalThis.fetch = original;
  }
  assert.deepEqual(urls.map((u) => u.replace(/^.*webhooks-gestion/, "")), ["/webhook/guardar", "/webhook/rotar"]);
});
