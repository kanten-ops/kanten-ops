// Función de borde «cobro» (Supabase Edge Functions, Deno): contratación con Stripe.
//
// ESTADO: escrita y revisada, NO EJECUTADA en Deno (en el entorno de construcción no hay Deno ni
// proyecto de Supabase). Toda la lógica está en ../_shared/cobro/manejadores.ts, probada con
// node --test y con scripts/cobro-e2e.mjs (servidor local, base PostgreSQL real y la API de
// Stripe en modo de prueba). Este archivo solo conecta peticiones HTTP con esos manejadores.
// Las versiones de las dependencias son una propuesta [NV] que hay que fijar al desplegar.
//
// Rutas (todas con el token del usuario en Authorization: Bearer):
//   POST /checkout   {plan, centros, modulos[]}  ->  {url, session_id, pedido}
//   POST /portal                                 ->  {url}
//   GET  /estado                                 ->  estado de cobro de la empresa
//
// Secretos de la función (fuera del repositorio): KANTEN_COBRO_DB_URL (rol kanten_cobro),
// STRIPE_SECRET_KEY (clave de prueba), STRIPE_WEBHOOK_SECRET, KANTEN_APP_URL (origen público
// de la aplicación) y, si se quiere, STRIPE_PORTAL_CONFIG. SUPABASE_URL y SUPABASE_ANON_KEY
// los pone Supabase. Sin los de Stripe la función contesta 503 «Cobro sin configurar».

import postgres from 'npm:postgres@3.4.5';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { crearDbCobro } from '../_shared/cobro/db.ts';
import { abrirPortal, crearCheckout, estadoCobro, type Dependencias, type Usuario } from '../_shared/cobro/manejadores.ts';

const secretos = {
  STRIPE_SECRET_KEY: Deno.env.get('STRIPE_SECRET_KEY'),
  STRIPE_WEBHOOK_SECRET: Deno.env.get('STRIPE_WEBHOOK_SECRET'),
  KANTEN_APP_URL: Deno.env.get('KANTEN_APP_URL'),
  STRIPE_PORTAL_CONFIG: Deno.env.get('STRIPE_PORTAL_CONFIG'),
};
const sql = postgres(Deno.env.get('KANTEN_COBRO_DB_URL') ?? '', { prepare: false, max: 3 });
const auth = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '');

function base64aTexto(s: string): string {
  const n = s.replace(/-/g, '+').replace(/_/g, '/');
  return atob(n + '='.repeat((4 - (n.length % 4)) % 4));
}

async function usuarioDelToken(token: string | null): Promise<Usuario | null> {
  if (!token) return null;
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return null;
  // El token ya está verificado por Auth: su carga útil dice el nivel de autenticación (aal2 = MFA).
  const carga = JSON.parse(base64aTexto(token.split('.')[1] ?? ''));
  return { id: data.user.id, mfa: carga.aal === 'aal2' };
}

const dep: Dependencias = {
  usuario: usuarioDelToken,
  db: crearDbCobro(async (texto, parametros) => await sql.unsafe(texto, parametros as never[])),
  secretos,
};

const origen = (secretos.KANTEN_APP_URL ?? '').replace(/\/+$/, '');
const cors = {
  'Access-Control-Allow-Origin': origen || 'null',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Vary': 'Origin',
};
const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const ruta = new URL(req.url).pathname.replace(/\/+$/, '').split('/').pop();
  const m = (req.headers.get('Authorization') ?? '').match(/^Bearer\s+(\S+)$/i);
  const token = m ? m[1]! : null;
  try {
    if (ruta === 'checkout' && req.method === 'POST') {
      const cuerpo = await req.json().catch(() => null);
      const r = await crearCheckout(token, cuerpo, dep);
      return json(r.status, r.cuerpo);
    }
    if (ruta === 'portal' && req.method === 'POST') {
      const r = await abrirPortal(token, dep);
      return json(r.status, r.cuerpo);
    }
    if (ruta === 'estado' && req.method === 'GET') {
      const r = await estadoCobro(token, dep);
      return json(r.status, r.cuerpo);
    }
    return json(404, { error: 'ruta_desconocida' });
  } catch (e) {
    console.error('cobro: error no previsto', (e as Error).message);
    return json(500, { error: 'interno' });
  }
});
