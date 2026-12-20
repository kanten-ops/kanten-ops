import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  calcularPedido, claveAjuste, claveAsiento, DATOS, ErrorPedido, interpretarClave, listaVigente, MERCADO_POR_DEFECTO, mercadoDePais,
  modulosDelCatalogo, modulosDelPlan, modulosEncendidos, planMinimoParaModulos, PLANES_DE_PAGO, todasLasLineas,
} from './catalogo.ts';
import { generarVerificacion, FIN, INICIO } from '../../../../scripts/cobro-verificacion.mjs';

const lista = listaVigente(MERCADO_POR_DEFECTO)!;
const base = (o: Partial<Parameters<typeof calcularPedido>[0]> = {}) => calcularPedido({ plan: 'profesional', modalidad: 'mensual', trabajadores: 10, ...o });

test('los precios y mínimos son los de la decisión del propietario (España y Europa, EUR, sin IVA)', () => {
  assert.deepEqual(lista.trabajador_mes, { esencial: 149, profesional: 320, completo: 520 });
  assert.deepEqual(lista.minimo_mes, { esencial: 1500, profesional: 2900, completo: 2900 });
  assert.equal(lista.complemento_mes.api_webhooks!.centimos, 1900);
  assert.equal(lista.complemento_mes.conector_gestoria!.centimos, 900);
  assert.equal(lista.complemento_mes.firma_avanzada!.centimos, 900);
  assert.deepEqual(lista.instalacion, { guiada: { base: 14900, trabajador_extra: 200 }, completa: { base: 39900, trabajador_extra: null } });
  const m = DATOS.mercados.find((x) => x.id === 'es_europa')!;
  assert.equal(m.moneda, 'eur');
  assert.equal(m.impuesto.tratamiento, 'excluido');
});

test('los precios con cifra del sitio coinciden con sitio/src/datos/precios.json', async () => {
  const { default: sitio } = await import('../../../../sitio/src/datos/precios.json', { with: { type: 'json' } });
  for (const p of sitio.planes) {
    const centimos = lista.trabajador_mes[p.id];
    if (p.id === 'gratis') { assert.equal(p.precioTrabajadorMes, 0); continue; }
    assert.equal(Math.round(p.precioTrabajadorMes * 100), centimos, `plan ${p.id}`);
    assert.equal(Math.round(sitio.minimoMes[p.id as 'esencial'] * 100), lista.minimo_mes[p.id]);
  }
  const gratis = DATOS.planes.find((p) => p.id === 'gratis')!;
  const sg = sitio.planes.find((p) => p.id === 'gratis')!;
  assert.equal(sg.trabajadoresMax, gratis.max_trabajadores);
  assert.equal(sg.centrosMax, gratis.max_centros);
  for (const c of sitio.complementos) assert.equal(Math.round(c.precioMes * 100), lista.complemento_mes[c.id]!.centimos, `complemento ${c.id}`);
  for (const i of sitio.instalacion) {
    const real = DATOS.instalacion.find((x) => x.id === i.id)!;
    assert.equal(Math.round((i.precio ?? 0) * 100), lista.instalacion[i.id]?.base ?? 0, `instalación ${i.id}`);
    assert.equal(i.trabajadoresIncluidos ?? null, real.trabajadores_incluidos);
    if (i.trabajadorExtra) assert.equal(Math.round(i.trabajadorExtra * 100), lista.instalacion[i.id]!.trabajador_extra);
  }
  for (const m of sitio.modalidades) {
    const real = DATOS.modalidades.find((x) => x.id === m.id)!;
    assert.equal(m.mesesPagados, real.meses_pagados);
    assert.equal(m.mesesCubiertos, real.meses_cubiertos);
    assert.deepEqual([...m.planes].sort(), [...real.planes].sort(), `planes de la modalidad ${m.id}`);
    assert.deepEqual([...m.instalacionIncluida].sort(), [...real.instalacion_incluida].sort(), `instalación incluida de la modalidad ${m.id}`);
    for (const p of real.planes) assert.equal((m.permanenciaMeses as Record<string, number>)[p], real.permanencia_por_plan[p] ?? 0, `permanencia ${m.id}/${p}`);
  }
  assert.match(sitio.iva, /sin IVA/i);
  assert.ok(!('centros' in sitio.ejemplo && 'base' in sitio), 'no quedan cifras por centro');
});

test('hay un plan o complemento por cada módulo del catálogo de la base de datos (todas las migraciones)', () => {
  const dir = new URL('../../../migrations/', import.meta.url);
  const enBase = new Set<string>();
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    const sql = readFileSync(new URL(f, dir), 'utf8');
    for (const bloque of sql.matchAll(/insert into core\.modulo_catalogo[^;]*;/g)) {
      for (const m of bloque[0].matchAll(/^\s*\('([a-z_]+)',/gm)) enBase.add(m[1]!);
    }
  }
  assert.deepEqual(modulosDelCatalogo(), [...enBase].sort());
});

test('equivalencia plan a módulos: acumulativa y con Gratis igual a Esencial', () => {
  const ids = (p: string) => modulosDelPlan(p).map((m) => m.modulo);
  assert.deepEqual(ids('gratis'), ids('esencial'));
  for (const m of ids('esencial')) assert.ok(ids('profesional').includes(m));
  for (const m of ids('profesional')) assert.ok(ids('completo').includes(m));
  assert.ok(!ids('esencial').includes('ausencias'));
  assert.ok(ids('profesional').includes('cierre_nomina') && ids('profesional').includes('equipo'));
  assert.ok(ids('completo').includes('rondas') && ids('completo').includes('placas_nfc'));
  assert.ok(!modulosEncendidos('completo').includes('dispositivo_registrado_obligatorio'), 'el acceso reforzado es un derecho, no se enciende solo');
  assert.ok(modulosEncendidos('esencial', ['api_webhooks']).includes('api_webhooks'));
  assert.equal(planMinimoParaModulos(['ausencias']), 'profesional');
  assert.equal(planMinimoParaModulos([]), 'esencial');
  assert.equal(planMinimoParaModulos(['rondas']), 'completo');
});

test('la verificación pgTAP del estado final de la base de datos es la generada desde datos_cobro.json', () => {
  // La migración 20270105000100 ya está aplicada y no se edita: lo que se compara es el estado tras toda la cadena.
  const sql = readFileSync(new URL('../../../tests/database/19_cobro_datos.test.sql', import.meta.url), 'utf8');
  const dentro = sql.slice(sql.indexOf(INICIO), sql.indexOf(FIN) + FIN.length);
  assert.equal(dentro, generarVerificacion(DATOS));
});

test('claves de búsqueda y productos son únicos, estables e interpretables', () => {
  const l = todasLasLineas();
  assert.equal(new Set(l.map((x) => x.lookup_key)).size, l.length);
  for (const x of l) {
    assert.match(x.lookup_key, /^ops_[a-z_]+$/);
    assert.match(x.producto, /^ops_[a-z_]+$/);
    assert.ok(interpretarClave(x.lookup_key), x.lookup_key);
  }
  assert.deepEqual(interpretarClave(claveAsiento('profesional', 'anual')), { tipo: 'asiento', plan: 'profesional', modalidad: 'anual' });
  assert.deepEqual(interpretarClave(claveAjuste('trienal')), { tipo: 'ajuste', modalidad: 'trienal' });
  assert.equal(interpretarClave('ops_base_centro_mensual'), null);
  assert.equal(interpretarClave(undefined), null);
  // Completo también se ofrece en mensual (sin permanencia, D-119); trienal no es periódico.
  assert.ok(l.some((x) => x.lookup_key === 'ops_completo_trabajador_mensual'));
  assert.ok(l.some((x) => x.lookup_key === claveAsiento('completo', 'mensual')));
  assert.equal(l.find((x) => x.lookup_key === claveAsiento('esencial', 'trienal'))!.intervalo, null);
  assert.equal(l.find((x) => x.lookup_key === claveAsiento('esencial', 'anual'))!.intervalo, 'year');
  assert.deepEqual(todasLasLineas('colombia'), []);
});

test('mercados: el país decide el mercado y los que no tienen lista no se cobran', () => {
  assert.equal(mercadoDePais('es').id, 'es_europa');
  assert.equal(mercadoDePais('CO').id, 'colombia');
  assert.equal(mercadoDePais('MX').id, 'mexico');
  assert.equal(mercadoDePais('US').id, 'estados_unidos');
  assert.equal(mercadoDePais(null).id, 'es_europa');
  assert.throws(() => base({ mercado: 'colombia' }), (e) => e instanceof ErrorPedido && /todavía no tiene tarifas/.test(e.message));
  assert.throws(() => base({ mercado: 'inexistente' }), ErrorPedido);
});

test('los tres planes: precio por trabajador y mes, sin ajuste cuando se supera el mínimo', () => {
  const e = base({ plan: 'esencial', trabajadores: 20 });
  assert.equal(e.total_recurrente_centimos, 20 * 149);
  assert.equal(e.ajuste_minimo_centimos, 0);
  const p = base({ plan: 'profesional', trabajadores: 20 });
  assert.equal(p.total_recurrente_centimos, 20 * 320);
  const c = base({ plan: 'completo', modalidad: 'anual', trabajadores: 20 });
  assert.equal(c.total_recurrente_centimos, 20 * 520 * 10);
  assert.equal(c.lineas.length, 1);
  assert.equal(c.lineas[0]!.cantidad, 20);
  assert.equal(c.lineas[0]!.lookup_key, claveAsiento('completo', 'anual'));
});

test('mínimos: 15 € en Esencial y 29 € en Profesional y Completo, con línea de ajuste de un céntimo', () => {
  const e = base({ plan: 'esencial', trabajadores: 3 });
  assert.equal(e.subtotal_centimos, 447);
  assert.equal(e.ajuste_minimo_centimos, 1500 - 447);
  assert.equal(e.total_recurrente_centimos, 1500);
  const aj = e.lineas.at(-1)!;
  assert.equal(aj.tipo, 'ajuste');
  assert.equal(aj.cantidad, 1053);
  assert.equal(aj.centimos_unidad, 1);
  const p = base({ plan: 'profesional', trabajadores: 1 });
  assert.equal(p.total_recurrente_centimos, 2900);
  const c = base({ plan: 'completo', modalidad: 'anual', trabajadores: 2 });
  assert.equal(c.subtotal_centimos, 2 * 5200);
  assert.equal(c.minimo_periodo_centimos, 29000);
  assert.equal(c.total_recurrente_centimos, 29000);
  // En el límite exacto no hay ajuste.
  assert.equal(base({ plan: 'esencial', trabajadores: 11 }).ajuste_minimo_centimos, 0); // 11 × 149 = 1639 céntimos, por encima de 1500
  assert.equal(base({ plan: 'esencial', trabajadores: 10 }).ajuste_minimo_centimos, 10); // 1490: faltan 10 céntimos
});

test('modalidad anual: se pagan 10 meses por 12 en una factura anual', () => {
  const a = base({ plan: 'profesional', modalidad: 'anual', trabajadores: 20 });
  assert.equal(a.meses_periodo, 12);
  assert.equal(a.lineas[0]!.centimos_unidad, 320 * 10);
  assert.equal(a.total_recurrente_centimos, 20 * 3200);
  assert.equal(a.equivalente_mensual_centimos, Math.round(20 * 3200 / 12));
  assert.equal(a.trabajadores_cubiertos, null);
  assert.equal(a.permanencia_meses, 0);
});

test('modalidad trienal: 25 % de descuento sobre 36 meses en un único pago, con trabajadores cubiertos', () => {
  const t = base({ plan: 'completo', modalidad: 'trienal', trabajadores: 10 });
  assert.equal(t.meses_periodo, 36);
  assert.equal(t.lineas[0]!.centimos_unidad, 520 * 27);
  assert.equal(t.total_recurrente_centimos, 10 * 520 * 27);
  assert.equal(t.total_recurrente_centimos, Math.round(10 * 520 * 36 * 0.75));
  assert.equal(t.trabajadores_cubiertos, 10);
  assert.equal(t.minimo_periodo_centimos, 2900 * 27);
});

test('modalidad mensual: sin permanencia en ningún plan (D-119), sin instalación', () => {
  assert.equal(base({ plan: 'esencial' }).permanencia_meses, 0);
  assert.equal(base().permanencia_meses, 0);
  const c = base({ plan: 'completo', trabajadores: 10 });
  assert.equal(c.permanencia_meses, 0);
  assert.equal(c.total_recurrente_centimos, 10 * 520);
  // 3 trabajadores a 5,20 € no llegan al mínimo de 29 €: el ajuste lo completa también en Completo mensual.
  const pocos = base({ plan: 'completo', trabajadores: 3 });
  assert.equal(pocos.total_recurrente_centimos, 2900);
  assert.ok(pocos.lineas.some((x) => x.lookup_key === claveAjuste('mensual')));
  assert.equal(base({ plan: 'completo', modalidad: 'anual' }).permanencia_meses, 0);
  assert.equal(base({ plan: 'completo', modalidad: 'trienal' }).permanencia_meses, 0);
  assert.throws(() => base({ plan: 'gratis' }), ErrorPedido);
  assert.throws(() => base({ instalacion: 'guiada' }), (e) => e instanceof ErrorPedido && /no incluye instalación/.test(e.message));
  assert.doesNotThrow(() => base({ instalacion: 'autoservicio' }));
});

test('instalación: la guiada y la completa se cobran con precio de lista donde no están bonificadas; autoservicio gratis, presencial a presupuesto', () => {
  const auto = base({ modalidad: 'anual', instalacion: 'autoservicio' });
  assert.equal(auto.total_unico_centimos, 0);
  assert.equal(auto.instalacion, null);
  assert.equal(auto.instalacion_incluida, null);
  // La completa no está bonificada con el pago anual: 399 € hasta 50 trabajadores.
  const c50a = base({ plan: 'completo', modalidad: 'anual', trabajadores: 50, instalacion: 'completa' });
  assert.equal(c50a.total_unico_centimos, 39900);
  assert.equal(c50a.instalacion_incluida, null);
  assert.equal(c50a.total_primera_factura_centimos, c50a.total_recurrente_centimos + 39900);
  assert.throws(() => base({ modalidad: 'anual', trabajadores: 51, instalacion: 'completa' }), (e) => e instanceof ErrorPedido && /hasta 50 trabajadores/.test(e.message));
  assert.throws(() => base({ modalidad: 'anual', instalacion: 'presencial' }), (e) => e instanceof ErrorPedido && /presupuesta aparte/.test(e.message));
  assert.throws(() => base({ modalidad: 'anual', instalacion: 'inventada' }), ErrorPedido);
  assert.throws(() => base({ instalacion: 'guiada' }), (e) => e instanceof ErrorPedido && /no incluye instalación/.test(e.message), 'en mensual no hay instalación de pago');
});

test('instalación incluida con el pago anual (guiada) y trienal (guiada y completa): sin cobro único ni línea en Stripe, con su valor a la vista', () => {
  const g20 = base({ modalidad: 'anual', trabajadores: 20, instalacion: 'guiada' });
  assert.equal(g20.total_unico_centimos, 0);
  assert.equal(g20.instalacion, 'guiada');
  assert.deepEqual(g20.instalacion_incluida, { paquete: 'guiada', etiqueta: 'incluida con el pago anual', valor_centimos: 14900 });
  assert.equal(g20.lineas.filter((l) => l.tipo === 'instalacion').length, 0);
  assert.equal(g20.total_primera_factura_centimos, g20.total_recurrente_centimos);
  // Los trabajadores adicionales (2 € cada uno) también quedan bonificados; el valor los suma.
  const g35 = base({ modalidad: 'anual', trabajadores: 35, instalacion: 'guiada' });
  assert.equal(g35.total_unico_centimos, 0);
  assert.equal(g35.instalacion_incluida!.valor_centimos, 14900 + 15 * 200);
  assert.equal(g35.lineas.filter((l) => !l.recurrente).length, 0);
  const c50 = base({ plan: 'completo', modalidad: 'trienal', trabajadores: 50, instalacion: 'completa' });
  assert.equal(c50.total_unico_centimos, 0);
  assert.equal(c50.instalacion_incluida!.etiqueta, 'incluida con el pago trienal');
  assert.equal(c50.instalacion_incluida!.valor_centimos, 39900);
  assert.equal(base({ modalidad: 'trienal', instalacion: 'guiada' }).instalacion_incluida!.etiqueta, 'incluida con el pago trienal');
  // Los límites del paquete siguen valiendo aunque se bonifique.
  assert.throws(() => base({ modalidad: 'trienal', trabajadores: 51, instalacion: 'completa' }), (e) => e instanceof ErrorPedido && /hasta 50 trabajadores/.test(e.message));
  // No entra en el mínimo ni en el recurrente.
  assert.equal(g20.total_recurrente_centimos, base({ modalidad: 'anual', trabajadores: 20 }).total_recurrente_centimos);
});

test('la bonificación es un dato: sin ella en el JSON, se cobra a precio de lista', () => {
  const m = DATOS.modalidades.find((x) => x.id === 'anual')!;
  const antes = m.instalacion_incluida;
  try {
    m.instalacion_incluida = [];
    const p = base({ modalidad: 'anual', trabajadores: 20, instalacion: 'guiada' });
    assert.equal(p.total_unico_centimos, 14900);
    assert.equal(p.instalacion_incluida, null);
  } finally {
    m.instalacion_incluida = antes;
  }
});

test('complementos: por empresa, con la modalidad aplicada, y cuentan para el mínimo', () => {
  const c = base({ plan: 'esencial', trabajadores: 5, complementos: ['api_webhooks', 'firma_avanzada', 'api_webhooks'] });
  assert.deepEqual(c.complementos, ['api_webhooks', 'firma_avanzada']);
  assert.equal(c.lineas.filter((l) => l.tipo === 'complemento').length, 2);
  assert.equal(c.subtotal_centimos, 5 * 149 + 1900 + 900);
  assert.equal(c.ajuste_minimo_centimos, 0);
  const a = base({ plan: 'profesional', modalidad: 'anual', trabajadores: 10, complementos: ['conector_gestoria'] });
  assert.equal(a.lineas[1]!.centimos_total, 900 * 10);
  assert.equal(a.lineas[1]!.cantidad, 1);
  assert.throws(() => base({ complementos: ['inventado'] }), (e) => e instanceof ErrorPedido && /fuera del catálogo/.test(e.message));
  assert.throws(() => base({ complementos: [3 as unknown as string] }), (e) => e instanceof ErrorPedido && /mal formada/.test(e.message));
});

test('rechaza lo que no es válido', () => {
  for (const [peticion, texto] of [
    [{ plan: 'oro', modalidad: 'mensual', trabajadores: 1 }, /Plan no válido/],
    [{ plan: 'gratis', modalidad: 'mensual', trabajadores: 1 }, /Gratis no se contrata/],
    [{ plan: 'esencial', modalidad: 'semanal', trabajadores: 1 }, /Modalidad/],
    [{ plan: 'esencial', modalidad: 'mensual', trabajadores: 0 }, /trabajadores/],
    [{ plan: 'esencial', modalidad: 'mensual', trabajadores: 1.5 }, /trabajadores/],
    [{ plan: 'esencial', modalidad: 'mensual', trabajadores: 10001 }, /trabajadores/],
  ] as const) {
    assert.throws(() => calcularPedido(peticion as never), (e) => e instanceof ErrorPedido && texto.test(e.message));
  }
  assert.deepEqual(PLANES_DE_PAGO, ['esencial', 'profesional', 'completo']);
});

// D-119 (propietario, 20-12-2026): no hay permanencias en ningún contrato, acuerdo ni cláusula de la suscripción. La permanencia vive como
// configuración declarativa (permanencia_por_plan) y está a 0. El mecanismo que la aplica sigue en el código como capacidad apagada, pero
// reactivarla es una decisión del propietario que exige cambiar esta prueba a propósito, junto con los textos públicos y la base de datos.
test('ninguna modalidad de la suscripción tiene permanencia mayor que cero (D-119)', () => {
  for (const m of DATOS.modalidades) {
    for (const p of m.planes) assert.equal(m.permanencia_por_plan[p] ?? 0, 0, `permanencia de ${m.id}/${p}`);
    assert.doesNotMatch(m.descripcion, /contrato m[ií]nimo|m[ií]nimo de \d+ meses|permanencia de \d+/i, `descripción de ${m.id}`);
  }
  for (const mod of ['mensual', 'anual', 'trienal'] as const) {
    for (const plan of ['esencial', 'profesional', 'completo'] as const) {
      if (!DATOS.modalidades.find((x) => x.id === mod)!.planes.includes(plan)) continue;
      assert.equal(base({ plan, modalidad: mod }).permanencia_meses, 0, `pedido ${plan}/${mod}`);
    }
  }
});
