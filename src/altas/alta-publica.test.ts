import { test } from "node:test";
import assert from "node:assert/strict";
import {
  consultaIntencion, correoValido, guardarIntencion, leerIntencion, leerIntencionGuardada, llamarAltaPublica, marcarPrimerDia, problemaDeEmpresa,
  progreso, siguientePaso, tomarPrimerDia, textoErrorAlta, type DatosEmpresa, type PrimerDia,
} from "./alta-publica.ts";

const buenos: DatosEmpresa = { nombre: "Limpiezas Prueba", tipo_cuenta: "empresa", identificador_fiscal: "B-12.345.674", pais: "ES", acepta_tos: true, acepta_encargo: true };

function almacenFalso() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}

test("correo y datos de la empresa", () => {
  assert.equal(correoValido("Ana@Empresa.ES"), true);
  assert.equal(correoValido("sin-arroba"), false);
  assert.equal(correoValido("a@b"), false);
  assert.equal(problemaDeEmpresa(buenos), null);
  assert.equal(problemaDeEmpresa({ ...buenos, nombre: " " }), "nombre");
  assert.equal(problemaDeEmpresa({ ...buenos, nombre: "Con\u202Einversión" }), "nombre");
  assert.equal(problemaDeEmpresa({ ...buenos, identificador_fiscal: "1234" }), "identificador");
  assert.equal(problemaDeEmpresa({ ...buenos, acepta_tos: false }), "tos");
  assert.equal(problemaDeEmpresa({ ...buenos, acepta_encargo: false }), "encargo", "el contrato de encargo se acepta aparte de las condiciones");
});

test("la intención de compra solo acepta identificadores y se recorta", () => {
  assert.deepEqual(leerIntencion("?plan=profesional&modalidad=anual&c=firma_avanzada,api_webhooks"), { plan: "profesional", modalidad: "anual", complementos: ["firma_avanzada", "api_webhooks"] });
  assert.deepEqual(leerIntencion("plan=esencial"), { plan: "esencial", modalidad: "", complementos: [] });
  assert.equal(leerIntencion("?plan=%3Cscript%3E"), null);
  assert.equal(leerIntencion("?plan=../../etc"), null);
  assert.equal(leerIntencion(""), null);
  assert.deepEqual(leerIntencion("?plan=completo&modalidad=%3Cx%3E&c=a%20b,ok_1,<x>"), { plan: "completo", modalidad: "", complementos: ["ok_1"] });
  assert.equal(consultaIntencion({ plan: "profesional", modalidad: "anual", complementos: ["api_webhooks"] }), "plan=profesional&modalidad=anual&c=api_webhooks");
  assert.equal(consultaIntencion({ plan: "esencial", modalidad: "", complementos: [] }), "plan=esencial");
});

test("la intención se guarda y se lee, y sin almacenamiento no rompe nada", () => {
  const a = almacenFalso();
  guardarIntencion({ plan: "profesional", modalidad: "mensual", complementos: [] }, a);
  assert.deepEqual(leerIntencionGuardada(a), { plan: "profesional", modalidad: "mensual", complementos: [] });
  guardarIntencion(null, a);
  assert.equal(leerIntencionGuardada(a), null);
  assert.equal(leerIntencionGuardada(null), null);
  guardarIntencion({ plan: "esencial", modalidad: "", complementos: [] }, null);
  const roto = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => { throw new Error("bloqueado"); }, removeItem: () => { throw new Error("bloqueado"); } };
  assert.doesNotThrow(() => guardarIntencion({ plan: "esencial", modalidad: "", complementos: [] }, roto));
  assert.equal(leerIntencionGuardada(roto), null);
});

test("la marca del primer día se consume una vez", () => {
  const a = almacenFalso();
  assert.equal(tomarPrimerDia(a), false);
  marcarPrimerDia(a);
  assert.equal(tomarPrimerDia(a), true);
  assert.equal(tomarPrimerDia(a), false);
});

test("el alta envía el token, no fija ningún identificador de empresa y traduce los fallos de red y de servidor", async () => {
  let visto: { url: string; init: RequestInit } | null = null;
  const ok = (async (url: string, init: RequestInit) => { visto = { url, init }; return new Response(JSON.stringify({ ok: true, empresa: "X", plan: "gratis" }), { status: 200 }); }) as unknown as typeof fetch;
  const r = await llamarAltaPublica("TOKEN", buenos, { url: "https://p.supabase.co/", claveAnonima: "anon" }, ok);
  assert.equal(r.ok, true);
  assert.equal(visto!.url, "https://p.supabase.co/functions/v1/alta-publica");
  const h = visto!.init.headers as Record<string, string>;
  assert.equal(h.authorization, "Bearer TOKEN");
  const cuerpo = JSON.parse(String(visto!.init.body));
  assert.deepEqual(Object.keys(cuerpo).sort(), ["acepta_encargo", "acepta_tos", "identificador_fiscal", "nombre", "pais", "tipo_cuenta"]);
  const sinRed = (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch;
  assert.deepEqual(await llamarAltaPublica("T", buenos, { url: "https://p", claveAnonima: "a" }, sinRed), { ok: false, motivo: "sin_red" });
  const caido = (async () => new Response("<html>502</html>", { status: 502 })) as unknown as typeof fetch;
  assert.deepEqual(await llamarAltaPublica("T", buenos, { url: "https://p", claveAnonima: "a" }, caido), { ok: false, motivo: "sin_servicio" });
  const rechazo = (async () => new Response(JSON.stringify({ ok: false, motivo: "identificador_repetido" }), { status: 409 })) as unknown as typeof fetch;
  assert.deepEqual(await llamarAltaPublica("T", buenos, { url: "https://p", claveAnonima: "a" }, rechazo), { ok: false, motivo: "identificador_repetido" });
});

test("cada motivo que devuelve el servidor tiene su texto y uno desconocido no se enseña crudo", () => {
  for (const m of ["correo_sin_verificar", "identificador_repetido", "demasiados_intentos", "demasiadas_altas", "servicio_saturado", "alta_cerrada", "cuenta_con_rol", "tos_sin_aceptar"]) {
    assert.notEqual(textoErrorAlta(m), textoErrorAlta("inventado"), m);
  }
  assert.ok(!textoErrorAlta("select * from").includes("select"));
});

test("progreso y siguiente paso del primer día", () => {
  const p: PrimerDia = { empresa: "X", plan: "gratis", cerrado: false, pasos: [
    { id: "segundo_factor", hecho: true }, { id: "sede", hecho: true, cantidad: 1 }, { id: "personas", hecho: false }, { id: "invitar", hecho: false }, { id: "fichar", hecho: false },
  ] };
  assert.deepEqual(progreso(p), { hechos: 2, total: 5 });
  assert.equal(siguientePaso(p)?.id, "personas");
  assert.equal(siguientePaso({ ...p, pasos: p.pasos.map((x) => ({ ...x, hecho: true })) }), null);
});
