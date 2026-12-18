// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «dispositivos» (Supabase Edge Functions, Deno).
//
// ESTADO: escrita y revisada, NO EJECUTADA. En el entorno de construcción no hay Deno ni proyecto
// de Supabase. Toda la lógica que decide está en ../_shared/firma.ts y ../_shared/provision.ts,
// probada con node --test, y en las funciones dispositivos.borde_* de la base, probadas con pgTAP y
// con scripts/db-test-dispositivos-e2e.sh. Este archivo solo conecta piezas: verificar el token con
// Supabase Auth, abrir una transacción con el rol ops_borde, fijar en ella la clave de envoltura
// y llamar a la función de la base que toca. Las versiones de las dependencias son una propuesta
// [NV] que hay que fijar al desplegar.
//
// Secretos (fuera del repositorio, en los secretos de la función):
//   OPS_BORDE_DB_URL  conexión directa a Postgres con el rol ops_borde (con LOGIN y
//                        contraseña dados en el entorno, nunca en una migración)
//   OPS_KEK_SDM       clave de envoltura de las maestras de placas, 64 hexadecimales
//   SUPABASE_URL, SUPABASE_ANON_KEY  para verificar el token del usuario
//
// Rutas (POST, JSON): /alta, /evento, /estado, /borrado, /provision/claves, /provision/confirmar

import { entorno } from '../_shared/entorno.ts';
import postgres from 'npm:postgres@3.4.5';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import {
  altaDispositivo, base64aBytes, consultarEstado, registrarEvento, respuestaDeErrorBase, type Dependencias, type Usuario,
} from '../_shared/firma.ts';
import { deHex } from '../_shared/sdm.ts';

const sql = postgres(entorno('OPS_BORDE_DB_URL') ?? '', { prepare: false, max: 5 });
const KEK = entorno('OPS_KEK_SDM') ?? '';
const auth = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '');

async function usuarioDelToken(token: string | null): Promise<Usuario | null> {
  if (!token) return null;
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return null;
  // El token ya está verificado por Auth: su carga útil dice el nivel de autenticación (aal2 = MFA).
  const carga = JSON.parse(new TextDecoder().decode(base64aBytes(token.split('.')[1] ?? '')));
  return { id: data.user.id, mfa: carga.aal === 'aal2' };
}

// Cada llamada a la base va en su transacción, con la clave de envoltura solo dentro de ella.
function tx<T>(f: (t: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return sql.begin(async (t) => {
    if (/^[0-9a-f]{64}$/.test(KEK)) await t`select set_config('ops.kek_sdm', ${KEK}, true)`;
    return f(t);
  }) as Promise<T>;
}

const dep: Dependencias = {
  usuario: usuarioDelToken,
  claveDe: async (id) => {
    const r = await tx((t) => t`select tenant_id, clave_publica, estado from dispositivos.borde_clave(${id}::uuid)`);
    const f = r[0];
    return f ? { tenant_id: f.tenant_id, clave_publica: new Uint8Array(f.clave_publica), estado: f.estado } : null;
  },
  canjearAlta: async (codigo, spki, usuario) =>
    (await tx((t) => t`select dispositivos.borde_canjear_alta(${codigo}, ${spki}, ${usuario}::uuid) r`))[0]?.r,
  ingerir: async (usuario, id, huella, contenido, firma) =>
    (await tx((t) => t`select dispositivos.borde_ingerir(${usuario}::uuid, ${id}::uuid, ${huella}, ${contenido}, ${firma}) r`))[0]?.r,
  estado: async (id, huella, nonce) => (await tx((t) => t`select dispositivos.borde_estado(${id}::uuid, ${huella}, ${nonce}) r`))[0]?.r,
  confirmarBorrado: async (id, huella, nonce) =>
    (await tx((t) => t`select dispositivos.borde_confirmar_borrado(${id}::uuid, ${huella}, ${nonce}) r`))[0]?.r,
  ahora: () => new Date(),
};

async function provision(token: string | null, ruta: string, cuerpo: Record<string, unknown>) {
  const u = await usuarioDelToken(token);
  if (!u) return { status: 401, cuerpo: { estado: 'rechazado', motivo: 'sin_sesion' } };
  if (ruta === '/provision/claves' && typeof cuerpo.uid === 'string' && /^[0-9a-f]{14}$/.test(cuerpo.uid)) {
    const r = await tx((t) => t`select dispositivos.borde_provision_claves(${u.id}::uuid, ${u.mfa}, ${deHex(cuerpo.uid as string)},
      ${(cuerpo.sede_id as string) ?? null}::uuid, ${(cuerpo.zona_id as string) ?? null}::uuid, ${(cuerpo.estado_final as string) ?? 'activa'}) r`);
    return { status: 200, cuerpo: r[0]?.r };
  }
  if (ruta === '/provision/confirmar' && typeof cuerpo.placa_id === 'string' && typeof cuerpo.sdm === 'string') {
    const r = await tx((t) => t`select dispositivos.borde_provision_confirmar(${u.id}::uuid, ${u.mfa}, ${cuerpo.placa_id as string}::uuid, ${cuerpo.sdm as string}) r`);
    return { status: 200, cuerpo: r[0]?.r };
  }
  return { status: 400, cuerpo: { estado: 'rechazado', motivo: 'peticion_mal_formada' } };
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const ruta = new URL(req.url).pathname.replace(/^\/dispositivos/, '');
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? null;
  let cuerpo: Record<string, unknown>;
  try {
    cuerpo = await req.json();
  } catch {
    return Response.json({ estado: 'rechazado', motivo: 'peticion_mal_formada' }, { status: 400 });
  }
  try {
    const r = ruta === '/alta' ? await altaDispositivo(dep, token, cuerpo)
      : ruta === '/evento' ? await registrarEvento(dep, token, cuerpo)
      : ruta === '/estado' ? await consultarEstado(dep, cuerpo)
      : ruta === '/borrado' ? await consultarEstado(dep, cuerpo, true)
      : ruta.startsWith('/provision/') ? await provision(token, ruta, cuerpo)
      : { status: 404, cuerpo: { estado: 'rechazado', motivo: 'ruta_desconocida' } };
    return Response.json(r.cuerpo, { status: r.status, headers: r.cabeceras });
  } catch (e) {
    // Sin detalle hacia fuera: los errores de la base pueden llevar datos internos. 22023 y 42501
    // son definitivos y salen como 4xx para que el teléfono no los reintente sin fin (D-071, A3).
    const r = respuestaDeErrorBase(e);
    return Response.json(r.cuerpo, { status: r.status });
  }
});
