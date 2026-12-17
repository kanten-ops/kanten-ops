#!/usr/bin/env node
// Prueba estática: ningún UPDATE ni DELETE sin WHERE en las migraciones (dentro de funciones, disparadores o sueltos). El servicio
// alojado de Supabase usa pg-safeupdate y los rechaza con «UPDATE requires a WHERE clause» (21000); el Postgres local no. Las
// excepciones se listan abajo con su razón. Uso: node scripts/comprobar-sin-where.mjs   (sale con 1 si hay hallazgos)
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// Excepciones justificadas: «archivo:fragmento inicial de la sentencia normalizada» -> razón.
export const EXCEPCIONES = {
  '20261227000100_planificacion_ampliada.sql:delete from pg_temp.prev_uso': 'horario.prevision se redefine con WHERE en 20270107000100 (esta migración ya está aplicada y no se edita)',
  '20270106000100_gratis_protecciones_y_permanencia.sql:update cobro.politica_gratis set': 'api.plataforma_gratis_politica_guardar se redefine con WHERE en 20270107000100',
};

/** Quita comentarios (-- y /* *​/) y literales entre comillas simples para no confundir palabras. Conserva $$ para ver los cuerpos. */
export function limpiar(sql) {
  let s = sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');
  s = s.replace(/'(?:[^']|'')*'/g, "''");
  return s;
}

export function hallazgos(sql) {
  const s = limpiar(sql);
  const out = [];
  // Una sentencia DML empieza tras ; $$ $f$ begin then else loop o salto de bloque; se extiende hasta el siguiente ;
  const re = /(?:^|[;\s(])((?:update\s+(?:only\s+)?[\w."]+(?:\s+(?:as\s+)?\w+)?\s+set\b|delete\s+from\s+(?:only\s+)?[\w."]+)[^;]*)(;|$)/gi;
  let m;
  while ((m = re.exec(s))) {
    const st = m[1].replace(/\s+/g, ' ').trim();
    if (/^create\s|^alter\s/i.test(st)) continue;
    // «on update set ...», «for update» o «on delete cascade» no son DML: la expresión exige update <tabla> set o delete from.
    // El WHERE debe estar al nivel de la sentencia: el de una subconsulta entre paréntesis no cuenta.
    let plano = st;
    for (let i = 0; i < 20 && /\([^()]*\)/.test(plano); i++) plano = plano.replace(/\([^()]*\)/g, ' ');
    if (!/\bwhere\b/i.test(plano)) out.push(st.slice(0, 160));
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  let n = 0;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    for (const h of hallazgos(readFileSync(join(fileURLToPath(dir), f), 'utf8'))) {
      const clave = `${f}:${h.slice(0, 60)}`;
      if (Object.keys(EXCEPCIONES).some((k) => clave.startsWith(k))) continue;
      console.log(`${f}: ${h}`);
      n++;
    }
  }
  console.log(n ? `${n} sentencias UPDATE/DELETE sin WHERE.` : 'Ningún UPDATE ni DELETE sin WHERE en las migraciones.');
  process.exit(n ? 1 : 0);
}
