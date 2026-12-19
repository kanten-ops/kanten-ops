import assert from "node:assert/strict";
import { test } from "node:test";
import { detalleAuditoria, esCancelable, puedeVerInvitacionesAdministrador, diasParaCaducar, detalleEmpresa, empresaEnFoco, esUuid, horasTexto, importe, frasePorConsulta, mensajeGrupo, ordenarPertenencias, paginasDe, periodoPorDefecto, puedeActuarComoEmpresa, puedeCrearGrupo, rangoDePagina, rotuloAccionGrupo, sumaPorTipo, textoVerificacion, totalesDeFilas, totalesGrupo, unirPorTipo, validarPeriodo } from "./logica.ts";
import type { FilaEmpresa, FilaFacturacion, ResumenEmpresa } from "./tipos.ts";

const R = (o: Partial<ResumenEmpresa> & { tenant_id: string }): ResumenEmpresa => ({
  empresa: `Empresa ${o.tenant_id}`, activa_desde: "2026-12-01T00:00:00Z", trabajadores_activos: 10, datos_suprimidos: false, horas_fichadas: 100,
  incidencias_abiertas: {}, alertas_abiertas: {}, modulos_activos: [], ...o,
});
const F = (o: Partial<FilaFacturacion> & { tenant_id: string }): FilaFacturacion => ({
  empresa: "X", plan: "completo", modalidad: "mensual", estado_suscripcion: "active", trabajadores_contratados: 10, total_periodo_centimos: 10000, moneda: "eur", periodo_fin: null, cancelar_al_final: false, ...o,
});

test("el periodo por defecto son los últimos 30 días y el servidor lo acepta", () => {
  const p = periodoPorDefecto("2026-12-19");
  assert.deepEqual(p, { desde: "2026-11-20", hasta: "2026-12-19" });
  assert.equal(validarPeriodo(p.desde, p.hasta), null);
});

test("el periodo se rechaza si está vacío, al revés, de menos de 7 días o de más de 63", () => {
  assert.match(validarPeriodo("", "2026-12-01")!, /dos fechas/);
  assert.match(validarPeriodo("2026-12-10", "2026-12-01")!, /anterior/);
  assert.match(validarPeriodo("2026-12-01", "2026-12-01")!, /al menos 7 días/, "el servidor exige de 7 a 63 días");
  assert.match(validarPeriodo("2026-12-01", "2026-12-06")!, /al menos 7 días/);
  assert.equal(validarPeriodo("2026-12-01", "2026-12-07"), null, "siete días justos");
  assert.equal(validarPeriodo("2026-10-01", "2026-12-02"), null, "63 días justos");
  assert.match(validarPeriodo("2026-10-01", "2026-12-03")!, /63 días/);
});

test("con la fecha de hoy el periodo no empieza antes de 62 días atrás ni acaba después de mañana", () => {
  assert.equal(validarPeriodo("2026-10-18", "2026-12-19", "2026-12-19"), null, "empieza 62 días atrás");
  assert.match(validarPeriodo("2026-10-17", "2026-12-17", "2026-12-19")!, /62 días atrás/);
  assert.equal(validarPeriodo("2026-12-13", "2026-12-20", "2026-12-19"), null, "acaba mañana");
  assert.match(validarPeriodo("2026-12-14", "2026-12-21", "2026-12-19")!, /después de mañana/);
});

test("la auditoría del grupo dice si la cadena es coherente y dónde se rompe", () => {
  assert.match(textoVerificacion({ ok: true, filas_verificadas: 12, primera_rota: null }), /verificada: 12 filas coherentes/);
  assert.match(textoVerificacion({ ok: true, filas_verificadas: 1, primera_rota: null }), /1 fila coherente/);
  assert.match(textoVerificacion({ ok: true, filas_verificadas: 0, primera_rota: null }), /todavía no hay filas/);
  const rota = textoVerificacion({ ok: false, filas_verificadas: 4, primera_rota: 5 });
  assert.match(rota, /no es coherente a partir de la fila 5/);
  assert.match(rota, /4 filas/);
});

test("la paginación de la auditoría cuenta páginas y filas", () => {
  assert.equal(paginasDe(0, 25), 1);
  assert.equal(paginasDe(25, 25), 1);
  assert.equal(paginasDe(26, 25), 2);
  assert.deepEqual(rangoDePagina(1, 25, 60), { desde: 1, hasta: 25 });
  assert.deepEqual(rangoDePagina(3, 25, 60), { desde: 51, hasta: 60 });
  assert.deepEqual(rangoDePagina(1, 25, 0), { desde: 0, hasta: 0 });
});

test("cada acción de la auditoría tiene rótulo y la desconocida se muestra tal cual", () => {
  assert.equal(rotuloAccionGrupo("aceptar_invitacion"), "Una empresa aceptó la invitación");
  assert.equal(rotuloAccionGrupo("accion_nueva"), "accion_nueva");
  assert.match(detalleAuditoria("consulta_agregada", { funcion: "resumen_empresas", desde: "2026-12-01", hasta: "2026-12-07" }), /el resumen por empresa del 1 dic 2026 al 7 dic 2026/);
  assert.equal(detalleAuditoria("crear_organizacion", { nombre: "Grupo Demo" }), "Grupo Demo");
  assert.equal(detalleAuditoria("aceptar_invitacion", { consentimiento: "grupo-v1" }), "Consentimiento grupo-v1");
  assert.equal(detalleAuditoria("salir_del_grupo", { pertenencia: "x" }), "", "no se vuelca el detalle en bruto");
  assert.equal(detalleAuditoria("consulta_agregada", null), "");
});

test("lo que el grupo consultó sobre la empresa se lee como una frase, con o sin periodo", () => {
  assert.equal(frasePorConsulta({ organizacion: "Grupo Demo", funcion: "facturacion_consolidada", desde: null, hasta: null }), "Grupo Demo consultó la facturación de cada empresa.");
  assert.match(frasePorConsulta({ organizacion: "Grupo Demo", funcion: "resumen_empresas", desde: "2026-11-20", hasta: "2026-12-19" }), /^Grupo Demo consultó el resumen por empresa del 20 nov 2026 al 19 dic 2026\.$/);
  assert.match(frasePorConsulta({ organizacion: "G", funcion: "funcion_nueva", desde: null, hasta: null }), /funcion_nueva/);
  assert.match(frasePorConsulta({ organizacion: "G", funcion: null, desde: null, hasta: null }), /cifras agregadas/);
});

test("el servidor pide el texto de consentimiento y la pantalla lo explica", () => {
  assert.match(mensajeGrupo("22023", "consentimiento_requerido", "x"), /texto de consentimiento/);
  assert.match(mensajeGrupo("P0001", "limite_consultas", "x"), /demasiadas consultas/);
});

test("un dato reservado nunca se suma ni se pinta como cero", () => {
  const filas = [
    R({ tenant_id: "a", trabajadores_activos: 12, horas_fichadas: 480.5, incidencias_abiertas: { sin_salida: 2, duplicado: 1 }, alertas_abiertas: { ronda_omitida: 1 }, modulos_activos: ["rondas", "pausas"] }),
    R({ tenant_id: "b", trabajadores_activos: 2, datos_suprimidos: true, horas_fichadas: null, incidencias_abiertas: null, alertas_abiertas: null, modulos_activos: ["rondas"] }),
    R({ tenant_id: "c", trabajadores_activos: 5, horas_fichadas: 100, incidencias_abiertas: { sin_salida: 3 }, alertas_abiertas: { ronda_omitida: 2, punto_no_leido: 4 }, modulos_activos: ["pausas"] }),
  ];
  const t = totalesGrupo(filas);
  assert.equal(t.empresas, 3);
  assert.equal(t.trabajadores, 19, "los trabajadores sí se cuentan en la empresa reservada");
  assert.equal(t.horas, 580.5);
  assert.equal(t.incidencias, 6);
  assert.equal(t.alertas, 7);
  assert.equal(t.suprimidas, 1);
  assert.deepEqual(t.incidenciasPorTipo, [{ tipo: "sin_salida", n: 5 }, { tipo: "duplicado", n: 1 }]);
  assert.deepEqual(t.alertasPorTipo, [{ tipo: "ronda_omitida", n: 3 }, { tipo: "punto_no_leido", n: 4 }].sort((x, y) => y.n - x.n));
  assert.deepEqual(t.modulos, [{ modulo: "pausas", empresas: 2 }, { modulo: "rondas", empresas: 2 }]);
  assert.equal(horasTexto(null), "Reservado");
  assert.notEqual(horasTexto(null), horasTexto(0));
  assert.equal(sumaPorTipo(null), 0);
});

test("un grupo vacío da totales en cero sin fallar", () => {
  const t = totalesGrupo([]);
  assert.deepEqual([t.empresas, t.trabajadores, t.horas, t.incidencias, t.alertas, t.suprimidas], [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(unirPorTipo([null, null]), []);
});

test("los importes salen en euros con coma y una moneda desconocida no rompe", () => {
  assert.match(importe(123456, "eur"), /^1\.?234,56\s€$/);
  assert.equal(importe(null, "eur"), "—");
  assert.equal(importe(1000, null), "—");
  assert.match(importe(1000, "zz1"), /10,00 ZZ1/);
});

test("los totales por moneda y modalidad no mezclan ni cuentan lo cancelado", () => {
  const t = totalesDeFilas([
    F({ tenant_id: "a", total_periodo_centimos: 10000 }),
    F({ tenant_id: "b", total_periodo_centimos: 5000, estado_suscripcion: "trialing" }),
    F({ tenant_id: "c", total_periodo_centimos: 99900, modalidad: "anual" }),
    F({ tenant_id: "d", total_periodo_centimos: 7000, moneda: "usd" }),
    F({ tenant_id: "e", total_periodo_centimos: 8000, estado_suscripcion: "canceled" }),
    F({ tenant_id: "f", total_periodo_centimos: null, estado_suscripcion: null }),
  ]);
  assert.deepEqual(t, [
    { moneda: "eur", modalidad: "anual", empresas: 1, total_centimos: 99900 },
    { moneda: "eur", modalidad: "mensual", empresas: 2, total_centimos: 15000 },
    { moneda: "usd", modalidad: "mensual", empresas: 1, total_centimos: 7000 },
  ]);
});

test("las pertenencias van activas, pendientes y bajas recientes", () => {
  const f = (id: string, estado: FilaEmpresa["estado"], baja: string | null = null): FilaEmpresa => ({ pertenencia_id: id, tenant_id: id, estado, empresa: null, invitada_en: "2026-12-01T00:00:00Z", caduca_en: "2026-12-15T00:00:00Z", activa_desde: null, baja_en: baja, baja_motivo: baja ? "rechazada" : null });
  const o = ordenarPertenencias([f("b1", "baja", "2026-12-05T00:00:00Z"), f("p", "pendiente"), f("a", "activa"), f("b2", "baja", "2026-12-09T00:00:00Z")]);
  assert.deepEqual(o.map((x) => x.pertenencia_id), ["a", "p", "b2", "b1"]);
});

test("los días para caducar no bajan de cero y se redondean hacia arriba", () => {
  const ahora = Date.parse("2026-12-19T12:00:00Z");
  assert.equal(diasParaCaducar("2026-12-20T00:00:00Z", ahora), 1);
  assert.equal(diasParaCaducar("2026-12-22T12:00:00Z", ahora), 3);
  assert.equal(diasParaCaducar("2026-12-01T00:00:00Z", ahora), 0);
});

test("los errores del grupo se explican y los desconocidos conservan el mensaje del servidor", () => {
  assert.match(mensajeGrupo("23505", "empresa_en_grupo", "x"), /ya pertenece a un grupo/);
  assert.match(mensajeGrupo("P0001", "invitacion_rechazada_reciente", "x"), /30 días/);
  assert.match(mensajeGrupo("42501", "modulo_no_contratado", "x"), /no está contratado/);
  assert.match(mensajeGrupo("42501", null, "x"), /segundo factor/);
  assert.equal(mensajeGrupo(null, null, "Algo raro"), "Algo raro");
});

test("solo el administrador con segundo factor actúa y crear el grupo pide el módulo", () => {
  assert.equal(puedeActuarComoEmpresa({ rol: "admin_tenant", mfa: true }), true);
  assert.equal(puedeActuarComoEmpresa({ rol: "admin_tenant", mfa: false }), false);
  for (const rol of ["operario", "supervisor", "dispatcher"]) assert.equal(puedeActuarComoEmpresa({ rol, mfa: true }), false, rol);
  assert.equal(puedeCrearGrupo({ rol: "admin_tenant", mfa: true, modulos: ["grupo"] }), true);
  assert.equal(puedeCrearGrupo({ rol: "admin_tenant", mfa: true, modulos: ["rondas"] }), false);
  assert.equal(puedeCrearGrupo({ rol: "supervisor", mfa: true, modulos: ["grupo"] }), false);
});

test("los identificadores se validan como UUID y la empresa en foco se recupera", () => {
  assert.equal(esUuid("3f2a9c1e-5b7d-4e86-9a10-2c4d6e8f0a12"), true);
  assert.equal(esUuid(" 3F2A9C1E-5B7D-4E86-9A10-2C4D6E8F0A12 "), true);
  assert.equal(esUuid("hola"), false);
  assert.equal(esUuid(""), false);
  const filas = [{ tenant_id: "a" }, { tenant_id: "b" }];
  assert.equal(empresaEnFoco("b", filas), "b");
  assert.equal(empresaEnFoco("zzz", filas), "a", "una empresa que ya no está en el grupo no se queda en foco");
  assert.equal(empresaEnFoco(null, []), null);
  const d = detalleEmpresa("b", [R({ tenant_id: "a" }), R({ tenant_id: "b" })], [F({ tenant_id: "b" })]);
  assert.equal(d.resumen?.tenant_id, "b");
  assert.equal(d.factura?.tenant_id, "b");
  assert.deepEqual(detalleEmpresa(null, [], []), { resumen: null, factura: null });
});

test("solo se cancela una invitación de administrador pendiente que trae su identificador", () => {
  assert.equal(esCancelable({ estado: "invitado", invitacion_id: "i-1" }), true);
  assert.equal(esCancelable({ estado: "invitado", invitacion_id: null }), false);
  assert.equal(esCancelable({ estado: "activo", invitacion_id: null }), false, "un administrador activo se retira, no se cancela");
  assert.equal(esCancelable({ estado: "activo", invitacion_id: "i-1" }), false);
});

test("las invitaciones de administrador se piden con segundo factor y no las pide el superadministrador", () => {
  assert.equal(puedeVerInvitacionesAdministrador({ rol: "admin_grupo", mfa: true }), true, "la cuenta sin empresa con solo una invitación");
  assert.equal(puedeVerInvitacionesAdministrador({ rol: "admin_tenant", mfa: true }), true);
  assert.equal(puedeVerInvitacionesAdministrador({ rol: "admin_grupo", mfa: false }), false, "sin segundo factor la base contesta 42501: ni se intenta");
  assert.equal(puedeVerInvitacionesAdministrador({ rol: "superadmin", mfa: true }), false);
});

test("la cancelación de una invitación de administrador y el consentimiento del administrador se rotulan en la auditoría", () => {
  assert.equal(rotuloAccionGrupo("cancelar_invitacion_administrador"), "Se canceló la invitación a un administrador");
  assert.equal(detalleAuditoria("anadir_administrador", { consentimiento: "grupo-v1", cuenta: "x" }), "Consentimiento grupo-v1");
  assert.equal(detalleAuditoria("anadir_administrador", { cuenta: "x" }), "");
  assert.match(mensajeGrupo("22023", "consentimiento_requerido", "x"), /texto de consentimiento/);
});
