import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { EXCEPCIONES, hallazgos } from './comprobar-sin-where.mjs';

test('detecta UPDATE y DELETE sin WHERE y acepta los que lo llevan', () => {
  assert.equal(hallazgos('update a.b set x = 1;').length, 1);
  assert.equal(hallazgos('delete from a.b;').length, 1);
  assert.equal(hallazgos('update a.b set x = 1 where id;').length, 0);
  assert.equal(hallazgos('delete from a.b where true;').length, 0);
  assert.equal(hallazgos("update a.b set x = (select y from c where c.i = 1);").length, 1, 'el WHERE de una subconsulta no cuenta');
  assert.equal(hallazgos('-- update a.b set x = 1;\n/* delete from a.b; */ select 1;').length, 0, 'los comentarios no cuentan');
  assert.equal(hallazgos("select 'update a set b = 1';").length, 0, 'ni los textos');
  assert.equal(hallazgos('alter table a add foreign key (x) references b on update cascade on delete restrict;').length, 0);
});

test('ninguna migración tiene UPDATE o DELETE sin WHERE (salvo excepciones justificadas)', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const malos = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql'))) {
    for (const h of hallazgos(readFileSync(new URL(f, dir), 'utf8'))) {
      if (!Object.keys(EXCEPCIONES).some((k) => `${f}:${h.slice(0, 60)}`.startsWith(k))) malos.push(`${f}: ${h}`);
    }
  }
  assert.deepEqual(malos, []);
});
