import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTE_MINIMO, BASE, calcularPedido, ErrorPedido, MINIMO_MES_CENTIMOS, MODULOS, modulosDelCatalogo, moduloDeLookupKey, todasLasLineas } from './catalogo.ts';

test('los precios con fuente del sitio coinciden con sitio/src/datos/precios.json', async () => {
  const { default: sitio } = await import('../../../../sitio/src/datos/precios.json', { with: { type: 'json' } });
  assert.equal(BASE.centimos, sitio.base.precioCentroMes * 100);
  assert.equal(MODULOS.cuadrantes!.centimos, sitio.modulos.find((m) => m.id === 'l4')!.precioCentroMes * 100);
  assert.equal(MODULOS.dispositivo_registrado_obligatorio!.centimos, sitio.modulos.find((m) => m.id === 'reforzado')!.precioCentroMes * 100);
  assert.equal(MINIMO_MES_CENTIMOS, sitio.minimoMes * 100);
});

test('hay un módulo de cobro por cada módulo del catálogo de la base de datos', async () => {
  const { readFileSync } = await import('node:fs');
  // Los módulos entran al catálogo en 20261216000100 y en 20261220000100: se leen los dos bloques de inserción.
  const enBase: string[] = [];
  for (const f of ['20261216000100_modulos_y_alta_cliente.sql', '20261220000100_modulos_conocimiento_asistente_y_fijar_modulo.sql']) {
    const sql = readFileSync(new URL(`../../../migrations/${f}`, import.meta.url), 'utf8');
    const ini = sql.indexOf('insert into core.modulo_catalogo');
    const fin = sql.indexOf(';\n', ini);
    enBase.push(...[...sql.slice(ini, fin).matchAll(/^\s*\('([a-z_]+)',/gm)].map((m) => m[1]!));
  }
  enBase.sort();
  assert.deepEqual(modulosDelCatalogo().sort(), enBase);
});

test('claves de búsqueda y productos son únicos y estables', () => {
  const l = todasLasLineas();
  assert.equal(new Set(l.map((x) => x.lookup_key)).size, l.length);
  assert.equal(new Set(l.map((x) => x.producto)).size, l.length);
  for (const x of l) assert.match(x.lookup_key, /^kanten_[a-z_]+$/);
  assert.equal(moduloDeLookupKey(MODULOS.ausencias!.lookup_key), 'ausencias');
  assert.equal(moduloDeLookupKey(BASE.lookup_key), null);
  assert.equal(moduloDeLookupKey(undefined), null);
});

test('pedido grande: base más módulos por centro, sin ajuste', () => {
  const p = calcularPedido({ plan: 'base', centros: 12, modulos: ['cuadrantes'] });
  assert.equal(p.subtotal_centimos, 12 * (900 + 500));
  assert.equal(p.ajuste_minimo_centimos, 0);
  assert.equal(p.total_centimos, 16800);
  assert.equal(p.lineas.length, 2);
});

test('pedido pequeño: se completa hasta la facturación mínima con la línea de ajuste', () => {
  const p = calcularPedido({ plan: 'base', centros: 1, modulos: [] });
  assert.equal(p.subtotal_centimos, 900);
  assert.equal(p.ajuste_minimo_centimos, MINIMO_MES_CENTIMOS - 900);
  assert.equal(p.total_centimos, MINIMO_MES_CENTIMOS);
  const aj = p.lineas.at(-1)!;
  assert.equal(aj.lookup_key, AJUSTE_MINIMO.lookup_key);
  assert.equal(aj.cantidad, 4000);
});

test('los módulos se ordenan y se quitan duplicados', () => {
  const p = calcularPedido({ plan: 'base', centros: 5, modulos: ['ausencias', 'cuadrantes', 'ausencias'] });
  assert.deepEqual(p.modulos, ['ausencias', 'cuadrantes']);
});

test('rechaza lo que no es válido', () => {
  for (const [peticion, texto] of [
    [{ plan: 'oro', centros: 1, modulos: [] }, /Plan/],
    [{ plan: 'base', centros: 0, modulos: [] }, /centros/],
    [{ plan: 'base', centros: 1.5, modulos: [] }, /centros/],
    [{ plan: 'base', centros: 501, modulos: [] }, /centros/],
    [{ plan: 'base', centros: 1, modulos: ['inventado'] }, /fuera del catálogo/],
    [{ plan: 'base', centros: 1, modulos: [3 as unknown as string] }, /mal formada/],
  ] as const) {
    assert.throws(() => calcularPedido(peticion as never), (e) => e instanceof ErrorPedido && texto.test(e.message));
  }
});
