import assert from "node:assert/strict";
import { test } from "node:test";
import { SESIONES_POR_PAGINA, TOLERANCIA_RELOJ_MS, agenteOfrecido, estadoSesion, mensajeSoporte, minutosQueQuedan, paginasDeSesiones, quienCerro, validarApertura, type AgenteSoporte, type DatosApertura, type SesionEmpresa } from "./logica.ts";
import { soporteApi } from "./api.ts";
import * as logica from "./logica.ts";

const OK: DatosApertura = { agente: "3f2a9c1e-5b7d-4e86-9a10-2c4d6e8f0a12", ticket: "SOP-101", motivo: "Revisar una importación que falló", horas: 2 };
const ID = "a1b2c3d4-0000-4000-8000-000000000001";
const S = (o: Partial<SesionEmpresa> = {}): SesionEmpresa => ({
  id: ID, agente_id: OK.agente, agente_nombre: "Marta Soporte", ticket: "SOP-1", motivo: "Revisar algo", inicio: "2026-12-19T09:00:00Z", fin: "2026-12-19T11:00:00Z",
  estado: "abierta", cerrada_en: null, cerrada_por: null, abierta_por_mi: true, ...o,
});
const AHORA = Date.parse("2026-12-19T10:00:00Z");
const AGENTES: AgenteSoporte[] = [{ id: OK.agente, nombre_visible: "Marta Soporte" }, { id: "0f2a9c1e-5b7d-4e86-9a10-2c4d6e8f0a99", nombre_visible: "Luis Soporte" }];

test("la apertura correcta no tiene problemas y cada campo malo se señala por separado", () => {
  assert.deepEqual(validarApertura(OK), {});
  assert.deepEqual(Object.keys(validarApertura({ agente: "no", ticket: "ab", motivo: "corto", horas: 9 })).sort(), ["agente", "horas", "motivo", "ticket"]);
  assert.match(validarApertura({ ...OK, agente: "" }).agente ?? "", /Elige el agente/, "sin elegir agente se pide que se elija, no que se escriba un identificador");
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

test("solo se abre la sesión con un agente que ofrece el servidor; con la lista vacía no se ofrece ninguno", () => {
  assert.equal(agenteOfrecido(AGENTES, OK.agente), true);
  assert.equal(agenteOfrecido(AGENTES, "ffffffff-5b7d-4e86-9a10-2c4d6e8f0a12"), false, "un identificador que no está en la lista no vale");
  assert.equal(agenteOfrecido([], OK.agente), false);
});

test("los errores del servidor se explican en castellano", () => {
  assert.match(mensajeSoporte("42501", "consentimiento_del_cliente", "x"), /administrador de la empresa/);
  assert.match(mensajeSoporte("22023", "duracion_no_valida", "x"), /1 a 8 horas/);
  assert.match(mensajeSoporte("22023", "agente_no_valido", "x"), /agente de soporte/);
  assert.match(mensajeSoporte("P0001", "limite_sesiones", "x"), /20 sesiones/);
  assert.equal(mensajeSoporte(null, null, "Otro"), "Otro");
});

test("la pantalla ya no recuerda sesiones en el navegador: no queda ninguna función de almacenamiento local", () => {
  for (const nombre of ["leerRecordadas", "anadirRecordada", "claveSesiones", "marcarCerrada", "estadoRecordada"]) assert.equal(nombre in logica, false, nombre);
});

test("el estado de una sesión con el reloj de la pantalla: abierta, caducada, cerrada o futura, y los minutos que quedan", () => {
  assert.equal(estadoSesion(S(), AHORA), "abierta");
  assert.equal(estadoSesion(S({ fin: "2026-12-19T10:00:00Z" }), AHORA), "caducada");
  assert.equal(estadoSesion(S({ cerrada_en: "2026-12-19T09:30:00Z", cerrada_por: "empresa" }), AHORA), "cerrada");
  assert.equal(estadoSesion(S({ inicio: "2026-12-19T11:00:00Z", fin: "2026-12-19T12:00:00Z" }), AHORA), "futura");
  assert.equal(estadoSesion(S({ inicio: new Date(AHORA + TOLERANCIA_RELOJ_MS - 1).toISOString() }), AHORA), "abierta", "el reloj de la pantalla va por detrás: una sesión recién abierta no es futura");
  assert.equal(minutosQueQuedan(S(), AHORA), 60);
  assert.equal(minutosQueQuedan(S({ cerrada_en: "2026-12-19T09:30:00Z" }), AHORA), 0);
  assert.equal(minutosQueQuedan(S({ fin: "2026-12-19T09:59:00Z" }), AHORA), 0, "una sesión que caducó mientras la pantalla seguía abierta ya no tiene minutos");
});

test("quién cerró la sesión y cuántas páginas hay", () => {
  assert.equal(quienCerro(S()), "");
  assert.equal(quienCerro(S({ cerrada_en: "2026-12-19T09:30:00Z", cerrada_por: "empresa" })), "cerrada por la empresa");
  assert.equal(quienCerro(S({ cerrada_en: "2026-12-19T09:30:00Z", cerrada_por: "agente" })), "cerrada por el agente");
  assert.equal(paginasDeSesiones(0), 1);
  assert.equal(paginasDeSesiones(SESIONES_POR_PAGINA), 1);
  assert.equal(paginasDeSesiones(SESIONES_POR_PAGINA + 1), 2);
  assert.equal(paginasDeSesiones(45, 20), 3);
});

test("abrir, cerrar, listar sesiones y listar agentes llaman a las funciones del servidor sin espacios sobrantes y sin enviar la empresa en la lista", async () => {
  const llamadas: { fn: string; args: Record<string, unknown> }[] = [];
  const c = { rpc: async (fn: string, args: Record<string, unknown>) => { llamadas.push({ fn, args }); return { data: {}, error: null }; } } as never;
  await soporteApi.abrir(c, "t-1", { ...OK, motivo: "  Revisar una importación que falló ", ticket: " SOP-101 ", agente: ` ${OK.agente} ` });
  await soporteApi.cerrar(c, ID);
  await soporteApi.agentes(c);
  await soporteApi.sesiones(c, { limite: 10, desplazamiento: 20 });
  await soporteApi.sesiones(c, { desde: "2026-11-01T00:00:00Z", hasta: "2026-12-01T00:00:00Z", limite: 5, desplazamiento: 0, soloAbiertas: true });
  assert.deepEqual(llamadas, [
    { fn: "soporte_abrir", args: { p_tenant: "t-1", p_motivo: "Revisar una importación que falló", p_ticket: "SOP-101", p_agente: OK.agente, p_horas: 2 } },
    { fn: "soporte_cerrar", args: { p_sesion: ID } },
    { fn: "soporte_agentes", args: {} },
    { fn: "soporte_sesiones_empresa", args: { p_desde: null, p_hasta: null, p_limite: 10, p_desplazamiento: 20, p_solo_abiertas: false } },
    { fn: "soporte_sesiones_empresa", args: { p_desde: "2026-11-01T00:00:00Z", p_hasta: "2026-12-01T00:00:00Z", p_limite: 5, p_desplazamiento: 0, p_solo_abiertas: true } },
  ]);
});
