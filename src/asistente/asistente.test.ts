import assert from "node:assert/strict";
import { test } from "node:test";
import { CONFIG_VACIA, EnvioSoloCola, validarAviso, validarConfigCorreo, type AvisoCorreo } from "../avisos/envio-correo.ts";
import { dividirConCitas, preguntar, urlFuncionAsistente } from "./cliente-asistente.ts";

const OK = { ok: true, conversacion_id: "c", registro_id: "r", respuesta: "Hola [P:x]", fuentes: [], propuestas: [], modelo: "claude-sonnet-5-5", aviso: "a" };
const resp = (estado: number, cuerpo: unknown) => async () => new Response(typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo), { status: estado });

test("la pregunta va por POST con el JWT y la URL de la función", async () => {
  let visto: { url: string; init: RequestInit } | null = null;
  const f: typeof fetch = async (url, init) => { visto = { url: String(url), init: init ?? {} }; return new Response(JSON.stringify(OK)); };
  const r = await preguntar({ url: "https://p.supabase.co/", token: async () => "JWT", anon: "ANON", fetch: f }, { pregunta: "Hola" });
  assert.equal(r.ok, true);
  assert.equal(visto!.url, "https://p.supabase.co/functions/v1/asistente");
  assert.equal(visto!.init.method, "POST");
  const h = visto!.init.headers as Record<string, string>;
  assert.equal(h.Authorization, "Bearer JWT");
  assert.equal(h.apikey, "ANON");
  assert.equal(urlFuncionAsistente("https://x.co///"), "https://x.co/functions/v1/asistente");
});

test("sin sesión no se llama; sin red, el error lo explica; sin clave del modelo, también", async () => {
  let llamadas = 0;
  const contar: typeof fetch = async () => { llamadas++; return new Response("{}"); };
  const a = await preguntar({ url: "https://p", token: async () => null, fetch: contar }, { pregunta: "x" });
  assert.deepEqual([a.ok, !a.ok && a.error, llamadas], [false, "no_autenticado", 0]);
  const b = await preguntar({ url: "https://p", token: async () => "J", fetch: async () => { throw new TypeError("Failed to fetch"); } }, { pregunta: "x" });
  assert.equal(!b.ok && b.error, "sin_red");
  assert.match(!b.ok ? b.mensaje : "", /base de conocimiento sigue disponible/);
  const c = await preguntar({ url: "https://p", token: async () => "J", fetch: resp(503, { ok: false, error: "asistente_sin_configurar", mensaje: "El asistente no está configurado." }) }, { pregunta: "x" });
  assert.equal(!c.ok && c.error, "asistente_sin_configurar");
  const d = await preguntar({ url: "https://p", token: async () => "J", fetch: resp(502, "<html>") }, { pregunta: "x" });
  assert.equal(!d.ok && d.error, "respuesta_ilegible");
  const e = await preguntar({ url: "https://p", token: async () => "J", fetch: resp(401, { ok: false, error: "no_autenticado", mensaje: "Inicia sesión" }) }, { pregunta: "x" });
  assert.equal(!e.ok && e.error, "no_autenticado");
});

test("las citas del texto se separan para poder enlazarlas", () => {
  const s = dividirConCitas("Acerca la carga [P:limpieza-levantar] y baja. Tienes turno [T:2026-12-18T08:00:00Z].");
  assert.deepEqual(s.map((x) => x.tipo), ["texto", "cita", "texto", "cita", "texto"]);
  const c = s[1];
  assert.equal(c?.tipo === "cita" && c.marca, "P");
  assert.equal(c?.tipo === "cita" && c.ref, "limpieza-levantar");
  assert.deepEqual(dividirConCitas("sin citas"), [{ tipo: "texto", texto: "sin citas" }]);
  assert.deepEqual(dividirConCitas("[X:no]"), [{ tipo: "texto", texto: "[X:no]" }]);
});

test("el envío de hoy solo encola y nunca devuelve «enviado»", async () => {
  const cola: AvisoCorreo[] = [];
  const envio = new EnvioSoloCola(async (a) => { cola.push(a); return "id-1"; });
  const r = await envio.enviar({ destinatario: "a@b.com", asunto: "Hola", cuerpo: "Cuerpo" });
  assert.deepEqual(r, { estado: "en_cola", id: "id-1" });
  assert.equal(cola.length, 1);
  await assert.rejects(envio.enviar({ destinatario: "mal", asunto: "x", cuerpo: "y" }), /destinatario/);
  assert.equal(cola.length, 1, "un aviso inválido no llega a la cola");
  assert.deepEqual(validarAviso({ destinatario: "a@b.com", asunto: "", cuerpo: "" }).length, 2);
});

test("la configuración de correo no admite una contraseña en la referencia al secreto", () => {
  const buena = { ...CONFIG_VACIA, host: "smtp.miempresa.com", puerto: 587, usuario: "avisos", remitente_email: "avisos@miempresa.com", secreto_ref: "correo_smtp_miempresa" };
  assert.deepEqual(validarConfigCorreo(buena), []);
  assert.equal(validarConfigCorreo({ ...buena, secreto_ref: "mi clave 1234" }).length, 1);
  assert.equal(validarConfigCorreo({ ...buena, secreto_ref: "clave@dominio.com" }).length, 1);
  assert.equal(validarConfigCorreo({ ...buena, secreto_ref: "ab" }).length, 1);
  assert.equal(validarConfigCorreo({ ...buena, puerto: 0 }).length, 1);
  assert.equal(validarConfigCorreo({ ...buena, host: "con espacios" }).length, 1);
  assert.equal(validarConfigCorreo({ ...buena, remitente_email: "no" }).length, 1);
  assert.equal(validarConfigCorreo({ ...buena, usuario: "avisos", secreto_ref: "avisos" }).length, 1);
  assert.equal(validarConfigCorreo(CONFIG_VACIA).length >= 4, true);
});
