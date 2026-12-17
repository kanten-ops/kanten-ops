// Guarda contra un defecto hallado en vivo: la función de borde habla con la base con postgres.js, que codifica
// dos veces el JSON si se pasa como texto a un parámetro «$n::jsonb» (queda un jsonb de tipo texto y la función
// de la base falla con «cannot extract elements from a scalar»). Los parámetros JSON deben pasar por ::text.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { crearDbCobro } from './db.ts';

test('los parámetros JSON llegan como texto y se convierten dentro de la consulta (sin «$n::jsonb» directo)', async () => {
  const llamadas: { texto: string; p: unknown[] }[] = [];
  const db = crearDbCobro(async (texto, p) => {
    llamadas.push({ texto, p });
    return [{ r: {} }];
  });
  await db.aplicarEvento({ id: 'evt_1', tipo: 'x', creado: 1, livemode: false, customer: null });
  await db.registrarSesion({
    tenant: '00000000-0000-0000-0000-000000000001', usuario: '00000000-0000-0000-0000-000000000002', sesion: 'cs_test_1',
    plan: 'profesional', modalidad: 'mensual', trabajadores: 5, complementos: ['api_webhooks'], modo: 'subscription',
    totalRecurrente: 1600, totalUnico: 0, mercado: 'es_europa',
  } as never);
  for (const l of llamadas) assert.doesNotMatch(l.texto, /\$\d+::jsonb/, `la consulta pasa el JSON sin ::text: ${l.texto.slice(0, 80)}`);
  assert.match(llamadas[0]!.texto, /\(\$1::text\)::jsonb/);
  assert.equal(typeof llamadas[0]!.p[0], 'string');
});

test('ningún archivo de las funciones de borde pasa un parámetro «$n::jsonb» directo', () => {
  const fuente = readFileSync(new URL('./db.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(fuente, /\$\d+::jsonb/);
});
