import assert from "node:assert/strict";
import { test } from "node:test";
import { diasParaCaducar, detalleEmpresa, empresaEnFoco, esUuid, horasTexto, importe, mensajeGrupo, ordenarPertenencias, periodoPorDefecto, puedeActuarComoEmpresa, puedeCrearGrupo, sumaPorTipo, totalesDeFilas, totalesGrupo, unirPorTipo, validarPeriodo } from "./logica.ts";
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

test("el periodo se rechaza si está vacío, al revés o pasa de 62 días", () => {
  assert.match(validarPeriodo("", "2026-12-01")!, /dos fechas/);
  assert.match(validarPeriodo("2026-12-10", "2026-12-01")!, /anterior/);
  assert.equal(validarPeriodo("2026-10-01", "2026-12-02"), null); // 62 días exactos
  assert.match(validarPeriodo("2026-10-01", "2026-12-03")!, /62 días/);
  assert.equal(validarPeriodo("2026-12-01", "2026-12-01"), null);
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
