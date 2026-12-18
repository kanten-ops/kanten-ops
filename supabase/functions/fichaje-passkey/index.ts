// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «fichaje-passkey» (Supabase Edge Functions, Deno).
//
// ESTADO: escrita y probada solo con la lógica compartida (../_shared/passkey.ts, node --test) y con
// el recorrido de navegador y el autenticador virtual de Chromium (scripts/e2e-fichaje). NO se ha
// desplegado ni ejecutado en Deno: el entorno de construcción no tiene Deno ni proyecto de Supabase.
//
// Secretos de la función (fuera del repositorio): SUPABASE_URL, SUPABASE_ANON_KEY,
// SUPABASE_SERVICE_ROLE_KEY (la clave de servicio no sale de aquí), OPS_RP_ID (dominio de la app,
// p. ej. app.ops.example) y OPS_ORIGINS (orígenes permitidos, separados por comas).
//
// POST JSON con el token del usuario: {accion: registro_opciones | registro_verificar |
// autenticacion_opciones | autenticacion_verificar, ...}

import { entorno } from '../_shared/entorno.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from 'npm:@simplewebauthn/server@14.2.1';
import { manejar } from '../_shared/passkey.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const auth = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '');
const servicio = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { db: { schema: 'api' } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response('{"error":"Método no admitido"}', { status: 405, headers: cors });
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return new Response('{"error":"Sesión no válida"}', { status: 401, headers: cors });
  const cuerpo = await req.json().catch(() => ({}));
  const r = await manejar({
    rpc: async (nombre, args) => {
      const { data: d, error: e } = await servicio.rpc(nombre, args);
      if (e) throw new Error(e.message);
      return d;
    },
    generarRegistro: generateRegistrationOptions as never,
    verificarRegistro: verifyRegistrationResponse as never,
    generarAutenticacion: generateAuthenticationOptions as never,
    verificarAutenticacion: verifyAuthenticationResponse as never,
    rpID: entorno('OPS_RP_ID') ?? 'localhost',
    rpName: 'OpskrOn',
    origenes: (entorno('OPS_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  }, data.user.id, cuerpo);
  return new Response(JSON.stringify(r.cuerpo), { status: r.estado, headers: { ...cors, 'content-type': 'application/json' } });
});
