import assert from "node:assert/strict";
import { test } from "node:test";
import { guardarConexion, leerConexionGuardada } from "./conexion-local.ts";

const memoria = () => {
  const d = new Map<string, string>();
  return { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v), removeItem: (k: string) => void d.delete(k) };
};
const jwt = (rol: string) => `e30.${Buffer.from(JSON.stringify({ role: rol })).toString("base64url")}.firma`;

test("conexión guardada: rechaza claves secretas, de otro rol y direcciones mal formadas", () => {
  const m = memoria();
  assert.match(guardarConexion("https://x.supabase.co", jwt(`${"service"}_role`), m) ?? "", /secreta|rol/);
  assert.match(guardarConexion("https://x.supabase.co", "sb_secret_abc", m) ?? "", /secreta/);
  assert.match(guardarConexion("https://x.supabase.co", jwt("authenticated"), m) ?? "", /rol «authenticated»/);
  assert.match(guardarConexion("http://x.supabase.co", jwt("anon"), m) ?? "", /https/);
  assert.match(guardarConexion("https://x.supabase.co/rest/v1", jwt("anon"), m) ?? "", /https/);
  assert.match(guardarConexion("https://x.supabase.co", "", m) ?? "", /clave/);
  assert.equal(m.getItem("kanten:conexion"), null);
});

test("conexión guardada: acepta la clave anon y la publishable, y solo se lee dentro del contenedor", () => {
  const m = memoria();
  assert.equal(guardarConexion("https://x.supabase.co/", jwt("anon"), m), null);
  assert.equal(guardarConexion("https://x.supabase.co", "sb_publishable_abc", m), null);
  assert.deepEqual(leerConexionGuardada(m), {}, "fuera del contenedor se ignora");
  process.env.NEXT_PUBLIC_KANTEN_APP = "1";
  try {
    assert.deepEqual(leerConexionGuardada(m), { url: "https://x.supabase.co", claveAnonima: "sb_publishable_abc" });
  } finally {
    delete process.env.NEXT_PUBLIC_KANTEN_APP;
  }
});
