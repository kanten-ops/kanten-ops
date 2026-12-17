import assert from "node:assert/strict";
import { test } from "node:test";
import { mensajeVinculo as deFuncion } from "../../supabase/functions/_shared/acceso.ts";
import { mensajeVinculo, plataformaCorta, sessionIdDeToken } from "./mensaje.ts";

test("el mensaje que firma el móvil es byte a byte el que verifica la función de borde", () => {
  const spki = new Uint8Array(91).map((_, i) => i);
  assert.deepEqual(mensajeVinculo("sid", "2026-12-17T10:00:00Z", "n".repeat(20), spki), deFuncion("sid", "2026-12-17T10:00:00Z", "n".repeat(20), spki));
});

test("la plataforma guarda solo familias de sistema y navegador", () => {
  assert.equal(plataformaCorta("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36"), "Android · Chrome");
  assert.equal(plataformaCorta("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1"), "iPhone · Safari");
  assert.equal(plataformaCorta("Mozilla/5.0 (Windows NT 10.0) Gecko/20100101 Firefox/127.0"), "Windows · Firefox");
  assert.ok(plataformaCorta("x".repeat(500)).length <= 30);
});

test("el identificador de sesión sale de la carga del token y un token roto no lo da", () => {
  const carga = Buffer.from(JSON.stringify({ session_id: "abc" })).toString("base64url");
  assert.equal(sessionIdDeToken(`a.${carga}.c`), "abc");
  assert.equal(sessionIdDeToken("roto"), null);
});
