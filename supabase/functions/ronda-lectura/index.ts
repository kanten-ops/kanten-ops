// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «ronda-lectura» (Supabase Edge Functions, Deno).
//
// ESTADO: escrita y revisada, NO EJECUTADA bajo Deno (en el entorno de construcción no hay Deno ni proyecto de Supabase). La lógica
// está en ../_shared/ronda_lectura.ts, probada con node --test, y en ron.borde_leer_punto, probada con pgTAP; el recorrido de
// navegador usa el mismo código detrás de un servidor local. Este archivo solo conecta: verificar el token con Supabase Auth, abrir
// una transacción con el rol ops_borde, fijar en ella la clave de envoltura de las placas y llamar a la base.
//
// Secretos (fuera del repositorio): OPS_BORDE_DB_URL, OPS_KEK_SDM, SUPABASE_URL, SUPABASE_ANON_KEY (los mismos que la
// función «dispositivos»).
// Ruta: POST /ronda-lectura con {id, ronda, punto?, sdm, declarada?, lat?, lon?, precision?, nota?, respuestas?, foto?, firma?, dispositivo?}

import { entorno } from '../_shared/entorno.ts';
import postgres from 'npm:postgres@3.4.5';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { leerPunto, respuestaDeError, type Dependencias, type Usuario } from '../_shared/ronda_lectura.ts';
import { base64aBytes } from '../_shared/firma.ts';

const sql = postgres(entorno('OPS_BORDE_DB_URL') ?? '', { prepare: false, max: 5 });
const KEK = entorno('OPS_KEK_SDM') ?? '';
const auth = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '');

async function usuarioDelToken(token: string | null): Promise<Usuario | null> {
  if (!token) return null;
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return null;
  const carga = JSON.parse(new TextDecoder().decode(base64aBytes(token.split('.')[1] ?? '')));
  return { id: data.user.id, mfa: carga.aal === 'aal2' };
}

const dep: Dependencias = {
  usuario: usuarioDelToken,
  leer: async (u, l) => {
    const r = await sql.begin(async (t) => {
      if (/^[0-9a-f]{64}$/.test(KEK)) await t`select set_config('ops.kek_sdm', ${KEK}, true)`;
      return t`select ron.borde_leer_punto(${u.id}::uuid, ${u.mfa}, ${l.id}::uuid, ${l.ronda}::uuid, ${l.punto}::uuid, ${l.sdm}, ${l.declarada}::timestamptz,
        ${l.lat}::float8, ${l.lon}::float8, ${l.precision}::int, ${l.nota}, ${sql.json(l.respuestas as never)}, ${l.foto ? sql.json(l.foto as never) : null}::jsonb,
        ${l.firma ? sql.json(l.firma as never) : null}::jsonb, ${l.dispositivo}::uuid) r`;
    });
    return r[0]?.r;
  },
};

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? null;
  let cuerpo: Record<string, unknown>;
  try {
    cuerpo = await req.json();
  } catch {
    return Response.json({ estado: 'rechazada', motivo: 'peticion_mal_formada' }, { status: 400 });
  }
  try {
    const r = await leerPunto(dep, token, cuerpo);
    return Response.json(r.cuerpo, { status: r.status });
  } catch (e) {
    const r = respuestaDeError(e);
    return Response.json(r.cuerpo, { status: r.status });
  }
});
