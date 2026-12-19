import assert from "node:assert/strict";
import { test } from "node:test";
import { anadirRecordada, claveSesiones, estadoRecordada, leerRecordadas, marcarCerrada, mensajeSoporte, minutosQueQuedan, validarApertura, type DatosApertura, type SesionRecordada } from "./logica.ts";
import { soporteApi } from "./api.ts";

const OK: DatosApertura = { agente: "3f2a9c1e-5b7d-4e86-9a10-2c4d6e8f0a12", ticket: "SOP-101", motivo: "Revisar una importación que falló", horas: 2 };
const ID = "a1b2c3d4-0000-4000-8000-000000000001";
const S = (o: Partial<SesionRecordada> = {}): SesionRecordada => ({ id: ID, ticket: "SOP-1", motivo: "Revisar algo", inicio: "2026-12-19T09:00:00Z", fin: "2026-12-19T11:00:00Z", cerradaEn: null, ...o });
const AHORA = Date.parse("2026-12-19T10:00:00Z");

test("la apertura correcta no tiene problemas y cada campo malo se señala por separado", () => {
  assert.deepEqual(validarApertura(OK), {});
  assert.deepEqual(Object.keys(validarApertura({ agente: "no", ticket: "ab", motivo: "corto", horas: 9 })).sort(), ["agente", "horas", "motivo", "ticket"]);
});

test("el motivo es de 10 a 500 caracteres y de una sola línea", () => {
  assert.deepEqual(validarApertura({ ...OK, motivo: "x".repeat(9) }).motivo !== undefined, true);
  assert.deepEqual(validarApertura({ ...OK, motivo: "x".repeat(10) }), {});
  assert.deepEqual(validarApertura({ ...OK, motivo: "x".repeat(500) }), {});
  assert.notEqual(validarApertura({ ...OK, motivo: "x".repeat(501) }).motivo, undefined);
  assert.notEqual(validarApertura({ ...OK, motivo: "Primera línea\nsegunda línea" }).motivo, undefined, "el servidor rechaza los saltos de línea");
  assert.deepEqual(validarApertura({ ...OK, motivo: "  " + "x".repeat(10) + "  " }), {}, "los espacios de los bordes no cuentan");
  assert.notEqual(validarApertura({ ...OK, motivo: "   corto   " }).motivo, undefined);
});

test("la duración es de 1 a 8 horas enteras y el ticket de 3 a 60 caracteres", () => {
  for (const h of [1, 2, 8]) assert.deepEqual(validarApertura({ ...OK, horas: h }), {});
  for (const h of [0, 9, 1.5, Number.NaN]) assert.notEqual(validarApertura({ ...OK, horas: h }).horas, undefined, String(h));
  assert.deepEqual(validarApertura({ ...OK, ticket: "abc" }), {});
  assert.notEqual(validarApertura({ ...OK, ticket: "x".repeat(61) }).ticket, undefined);
});

test("los errores del servidor se explican en castellano", () => {
  assert.match(mensajeSoporte("42501", "consentimiento_del_cliente", "x"), /administrador de la empresa/);
  assert.match(mensajeSoporte("22023", "duracion_no_valida", "x"), /1 a 8 horas/);
  assert.match(mensajeSoporte("22023", "agente_no_valido", "x"), /agente de soporte/);
  assert.match(mensajeSoporte("P0001", "limite_sesiones", "x"), /20 sesiones/);
  assert.equal(mensajeSoporte(null, null, "Otro"), "Otro");
});

test("la lista recordada resiste un texto roto, ausente o con filas inválidas", () => {
  assert.deepEqual(leerRecordadas(null), []);
  assert.deepEqual(leerRecordadas("no es json"), []);
  assert.deepEqual(leerRecordadas('{"a":1}'), []);
  assert.deepEqual(leerRecordadas(JSON.stringify([S(), { id: "x" }, null, { ...S(), id: "mal" }, { ...S({ id: "a1b2c3d4-0000-4000-8000-000000000002" }), fin: "no es fecha" }])), [S()]);
  assert.equal(claveSesiones("t-1"), "ops.soporte.sesiones.t-1");
});

test("una sesión nueva va la primera, no se repite y se olvidan las de hace más de dos días", () => {
  const vieja = S({ id: "a1b2c3d4-0000-4000-8000-000000000009", inicio: "2026-12-10T09:00:00Z", fin: "2026-12-10T10:00:00Z" });
  const ayer = S({ id: "a1b2c3d4-0000-4000-8000-000000000003", inicio: "2026-12-18T09:00:00Z", fin: "2026-12-18T10:00:00Z" });
  const l = anadirRecordada([ayer, vieja], S(), AHORA);
  assert.deepEqual(l.map((x) => x.id), [ID, ayer.id]);
  assert.deepEqual(anadirRecordada(l, S(), AHORA).map((x) => x.id), [ID, ayer.id]);
});

test("el estado de una sesión recordada: abierta, caducada o cerrada, y los minutos que quedan", () => {
  assert.equal(estadoRecordada(S(), AHORA), "abierta");
  assert.equal(estadoRecordada(S({ fin: "2026-12-19T10:00:00Z" }), AHORA), "caducada");
  assert.equal(estadoRecordada(S({ cerradaEn: "2026-12-19T09:30:00Z" }), AHORA), "cerrada");
  assert.equal(minutosQueQuedan(S(), AHORA), 60);
  assert.equal(minutosQueQuedan(S({ cerradaEn: "2026-12-19T09:30:00Z" }), AHORA), 0);
  const cerrada = marcarCerrada([S()], ID, "2026-12-19T10:00:00Z");
  assert.equal(cerrada[0]!.cerradaEn, "2026-12-19T10:00:00Z");
  assert.equal(marcarCerrada(cerrada, ID, "2026-12-20T00:00:00Z")[0]!.cerradaEn, "2026-12-19T10:00:00Z", "no se reescribe un cierre");
});

test("abrir y cerrar llaman a api.soporte_abrir y api.soporte_cerrar con la empresa de la sesión y sin espacios sobrantes", async () => {
  const llamadas: { fn: string; args: Record<string, unknown> }[] = [];
  const c = { rpc: async (fn: string, args: Record<string, unknown>) => { llamadas.push({ fn, args }); return { data: {}, error: null }; } } as never;
  await soporteApi.abrir(c, "t-1", { ...OK, motivo: "  Revisar una importación que falló ", ticket: " SOP-101 ", agente: ` ${OK.agente} ` });
  await soporteApi.cerrar(c, ID);
  assert.deepEqual(llamadas, [
    { fn: "soporte_abrir", args: { p_tenant: "t-1", p_motivo: "Revisar una importación que falló", p_ticket: "SOP-101", p_agente: OK.agente, p_horas: 2 } },
    { fn: "soporte_cerrar", args: { p_sesion: ID } },
  ]);
});
