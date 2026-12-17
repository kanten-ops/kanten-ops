import assert from "node:assert/strict";
import { test } from "node:test";
import { comprobarAcceso } from "./flujo.ts";
import type { ClienteKanten } from "../lib/supabase.ts";

// Cliente falso: solo responde a rpc("mi_acceso").
function cliente(acceso: unknown): ClienteKanten {
  return {
    rpc: async (nombre: string) => (nombre === "mi_acceso" ? { data: acceso, error: null } : { data: null, error: { message: "no existe", code: "PGRST202" } }),
    auth: { getSession: async () => ({ data: { session: { access_token: "t" } } }) },
  } as unknown as ClienteKanten;
}

test("un usuario de plataforma sin empresa (mi_acceso devuelve solo sin_rol) sigue sin acceso que gestionar", async () => {
  const r = await comprobarAcceso(cliente({ estado: "sin_rol" }), "u1");
  assert.deepEqual(r, { tipo: "seguir", acceso: null });
});

test("una respuesta sin factores nunca llega a la sesión como acceso", async () => {
  const r = await comprobarAcceso(cliente({ estado: "listo", modo: "exigir" }), "u1");
  assert.equal(r.tipo, "seguir");
  assert.equal(r.acceso, null);
});

test("con la vinculación apagada se devuelve el acceso tal cual", async () => {
  const a = { estado: "listo", modo: "apagada", factores: { dispositivo: false, llave: false, totp: true } };
  const r = await comprobarAcceso(cliente(a), "u1");
  assert.equal(r.tipo, "seguir");
  assert.deepEqual(r.acceso, a);
});
