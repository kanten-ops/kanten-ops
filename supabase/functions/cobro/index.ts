// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «cobro» (Supabase Edge Functions, Deno): contratación con Stripe.
//
// ESTADO: escrita y revisada, NO EJECUTADA en Deno (en el entorno de construcción no hay Deno ni
// proyecto de Supabase). Toda la lógica está en ../_shared/cobro/manejadores.ts, probada con
// node --test y con scripts/cobro-e2e.mjs (servidor local, base PostgreSQL real y la API de
// Stripe en modo de prueba). Este archivo solo conecta peticiones HTTP con esos manejadores.
// Las versiones de las dependencias son una propuesta [NV] que hay que fijar al desplegar.
//
// Rutas (todas con el token del usuario en Authorization: Bearer):
//   POST /checkout   {plan, modalidad, instalacion?, complementos[]}  ->  {url, session_id, pedido}
//                    (los trabajadores los cuenta la base de datos, no el navegador)
//   POST /cambiar    {plan, modalidad, complementos[]}  cambia una suscripción vigente (el plan lo aplica el webhook)
//   POST /cancelar   {reanudar?}  cancela al final del periodo, respetando la permanencia, o la reanuda
//   POST /sincronizar                            ->  deja los asientos de Stripe al día con los trabajadores activos
//                                                    (falla suavemente: 200 con sincronizado:false y su motivo)
//   POST /sincronizar-pendientes                 ->  para el planificador; cabecera x-ops-cron con OPS_COBRO_CRON_SECRET
//   POST /portal                                 ->  {url}
//   GET  /estado                                 ->  estado de cobro de la empresa
//
// Secretos de la función (fuera del repositorio): OPS_COBRO_DB_URL (rol ops_cobro),
// STRIPE_SECRET_KEY (clave de prueba), STRIPE_WEBHOOK_SECRET, OPS_APP_URL (origen público
// de la aplicación), OPS_COBRO_CRON_SECRET (planificador) y, si se quiere, STRIPE_PORTAL_CONFIG. Cada
// entidad vendedora adicional usa STRIPE_SECRET_KEY_<ALIAS> y STRIPE_WEBHOOK_SECRET_<ALIAS>. SUPABASE_URL y SUPABASE_ANON_KEY
// los pone Supabase. Sin los de Stripe la función contesta 503 «Cobro sin configurar».

import { entorno } from '../_shared/entorno.ts';
import postgres from 'npm:postgres@3.4.5';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { crearDbCobro } from '../_shared/cobro/db.ts';
import { DATOS } from '../_shared/cobro/catalogo.ts';
import {
  abrirPortal, cambiarSuscripcion, cancelarSuscripcion, crearCheckout, estadoCobro, sincronizarAsientos, sincronizarPendientes,
  type Dependencias, type Secretos, type Usuario,
} from '../_shared/cobro/manejadores.ts';

const secretos: Secretos = {
  STRIPE_SECRET_KEY: Deno.env.get('STRIPE_SECRET_KEY'),
  STRIPE_WEBHOOK_SECRET: Deno.env.get('STRIPE_WEBHOOK_SECRET'),
  OPS_APP_URL: entorno('OPS_APP_URL'),
  STRIPE_PORTAL_CONFIG: Deno.env.get('STRIPE_PORTAL_CONFIG'),
  STRIPE_API_VERSION: Deno.env.get('STRIPE_API_VERSION'), // opcional: fija la cabecera Stripe-Version (por defecto, la de la cuenta)
  OPS_COBRO_CRON_SECRET: entorno('OPS_COBRO_CRON_SECRET'),
};
// Una cuenta de cobro por entidad vendedora (alias de cobro.mercado.cuenta_cobro).
for (const m of DATOS.mercados) {
  if (m.cuenta_cobro === 'principal') continue;
  for (const base of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET']) {
    const nombre = `${base}_${m.cuenta_cobro.toUpperCase()}`;
    secretos[nombre] = Deno.env.get(nombre);
  }
}
const sql = postgres(entorno('OPS_COBRO_DB_URL') ?? '', { prepare: false, max: 3 });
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

const origen = (secretos.OPS_APP_URL ?? '').replace(/\/+$/, '');
const cors = {
  'Access-Control-Allow-Origin': origen || 'null',
  'Access-Control-Allow-Headers': 'authorization, content-type, x-ops-cron',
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
    if (ruta === 'cambiar' && req.method === 'POST') {
      const r = await cambiarSuscripcion(token, await req.json().catch(() => null), dep);
      return json(r.status, r.cuerpo);
    }
    if (ruta === 'cancelar' && req.method === 'POST') {
      const r = await cancelarSuscripcion(token, await req.json().catch(() => null), dep);
      return json(r.status, r.cuerpo);
    }
    if (ruta === 'sincronizar' && req.method === 'POST') {
      const r = await sincronizarAsientos(token, dep);
      return json(r.status, r.cuerpo);
    }
    if (ruta === 'sincronizar-pendientes' && req.method === 'POST') {
      const r = await sincronizarPendientes(req.headers.get('x-ops-cron'), dep);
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
