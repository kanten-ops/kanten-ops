// La interfaz del grupo llama a las funciones del servidor con los nombres y los parámetros de las migraciones 20270116000100, 20270117000100 y 20270118000100.
// Se prueba con un cliente falso que anota la llamada: si una función cambia de nombre o de parámetro, esta prueba lo dice.
import assert from "node:assert/strict";
import { test } from "node:test";
import { grupoApi, sondearOrganizacion } from "./api.ts";

type Llamada = { fn: string; args: Record<string, unknown> };
function cliente(respuesta: (fn: string) => { data?: unknown; error?: { message: string; code?: string; details?: string } }) {
  const llamadas: Llamada[] = [];
  return {
    llamadas,
    c: { rpc: async (fn: string, args: Record<string, unknown> = {}) => { llamadas.push({ fn, args }); const r = respuesta(fn); return { data: r.data ?? null, error: r.error ?? null }; } } as never,
  };
}

test("la pertenencia y las consultas sobre la empresa salen de api.grupo_mi_estado y api.grupo_consultas_sobre_mi_empresa", async () => {
  const { c, llamadas } = cliente(() => ({ data: [] }));
  await grupoApi.miEstado(c);
  await grupoApi.consultasSobreMiEmpresa(c, 20, 40);
  assert.deepEqual(llamadas, [
    { fn: "grupo_mi_estado", args: {} },
    { fn: "grupo_consultas_sobre_mi_empresa", args: { p_limite: 20, p_desplazamiento: 40 } },
  ]);
});

test("la zona de grupo lee organización, administradores y auditoría paginada", async () => {
  const { c, llamadas } = cliente(() => ({ data: {} }));
  await grupoApi.organizacion(c);
  await grupoApi.administradores(c);
  await grupoApi.auditoria(c, { limite: 25, desplazamiento: 50 });
  await grupoApi.auditoria(c, { desde: "2026-12-01T00:00:00Z", hasta: "2026-12-08T00:00:00Z", limite: 25, desplazamiento: 0 });
  assert.deepEqual(llamadas.map((l) => l.fn), ["grupo_mi_organizacion", "grupo_administradores", "grupo_auditoria", "grupo_auditoria"]);
  assert.deepEqual(llamadas[2]!.args, { p_desde: null, p_hasta: null, p_limite: 25, p_desplazamiento: 50 });
  assert.deepEqual(llamadas[3]!.args, { p_desde: "2026-12-01T00:00:00Z", p_hasta: "2026-12-08T00:00:00Z", p_limite: 25, p_desplazamiento: 0 });
});

test("aceptar una invitación envía la versión del consentimiento, y los administradores se invitan y aceptan por su invitación", async () => {
  const { c, llamadas } = cliente(() => ({ data: {} }));
  await grupoApi.aceptar(c, "pert-1", "grupo-v1");
  await grupoApi.invitarAdministrador(c, "cuenta-1");
  await grupoApi.aceptarAdministrador(c, "inv-1", "grupo-v1");
  await grupoApi.rechazarAdministrador(c, "inv-2");
  await grupoApi.retirarAdministrador(c, "cuenta-2");
  await grupoApi.cancelarInvitacionAdministrador(c, "inv-3");
  assert.deepEqual(llamadas, [
    { fn: "grupo_aceptar_invitacion", args: { p_pertenencia: "pert-1", p_consentimiento: "grupo-v1" } },
    { fn: "grupo_anadir_administrador", args: { p_user: "cuenta-1" } },
    { fn: "grupo_aceptar_administrador", args: { p_invitacion: "inv-1", p_consentimiento: "grupo-v1" } },
    { fn: "grupo_rechazar_administrador", args: { p_invitacion: "inv-2" } },
    { fn: "grupo_retirar_administrador", args: { p_user: "cuenta-2" } },
    { fn: "grupo_cancelar_invitacion_administrador", args: { p_invitacion: "inv-3" } },
  ]);
});

test("sondearOrganizacion: administrador de grupo sí, 42501 no, y cualquier otro error se propaga", async () => {
  const org = { id: "o", nombre: "Grupo", empresas_activas: 1 };
  const si = await sondearOrganizacion(cliente(() => ({ data: org })).c);
  assert.equal(si.es, true);
  assert.deepEqual(si.organizacion, org);
  const no = await sondearOrganizacion(cliente(() => ({ error: { message: "Solo un administrador de grupo con segundo factor", code: "42501" } })).c);
  assert.deepEqual(no, { es: false, organizacion: null });
  await assert.rejects(() => sondearOrganizacion(cliente(() => ({ error: { message: "boom", code: "XX000" } })).c), /boom/);
});

test("un servidor sin la función de estado ya no se disimula: el error llega a la pantalla", async () => {
  await assert.rejects(() => grupoApi.miEstado(cliente(() => ({ error: { message: "no existe", code: "PGRST202" } })).c), /no existe/);
});

test("las invitaciones de administrador se piden sin ningún parámetro: la cuenta sale del token", async () => {
  const { c, llamadas } = cliente(() => ({ data: [] }));
  await grupoApi.invitacionesAdministrador(c);
  assert.deepEqual(llamadas, [{ fn: "grupo_invitaciones_administrador", args: {} }]);
});
