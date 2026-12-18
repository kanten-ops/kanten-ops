// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «acceso» (Supabase Edge Functions, Deno).
//
// ESTADO: escrita y probada solo con la lógica compartida (../_shared/acceso.ts, node --test) y con el
// recorrido de navegador (scripts/e2e-acceso, que ejecuta esa misma lógica en Node). NO se ha desplegado ni
// ejecutado en Deno: el entorno de construcción no tiene Deno ni proyecto de Supabase.
//
// Secretos de la función (fuera del repositorio): SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
// (la clave de servicio no sale de aquí), OPS_RP_ID (dominio de la app) y OPS_ORIGINS (orígenes permitidos,
// separados por comas).
//
// Rutas (POST, JSON, con el token del usuario): /vincular, /canjear, /llave/registro_opciones,
// /llave/registro_verificar, /llave/autenticacion_opciones, /llave/autenticacion_verificar

import { entorno } from '../_shared/entorno.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from 'npm:@simplewebauthn/server@14.2.1';
import { manejar } from '../_shared/acceso.ts';
import { base64aBytes } from '../_shared/firma.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const auth = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '');
const servicio = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { db: { schema: 'api' } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response('{"error":"Método no admitido"}', { status: 405, headers: cors });
  const ruta = new URL(req.url).pathname.replace(/^\/(functions\/v1\/)?acceso/, '') || '/';
  const cuerpo = await req.json().catch(() => ({}));
  const r = await manejar({
    usuario: async (token) => {
      if (!token) return null;
      const { data, error } = await auth.auth.getUser(token);
      if (error || !data.user) return null;
      // El token ya está verificado por Auth: su carga dice la sesión a la que pertenece.
      const carga = JSON.parse(new TextDecoder().decode(base64aBytes(token.split('.')[1] ?? '')));
      return { id: data.user.id, sessionId: typeof carga.session_id === 'string' ? carga.session_id : null, aal2: carga.aal === 'aal2' };
    },
    rpc: async (nombre, args) => {
      const { data, error } = await servicio.rpc(nombre, args);
      if (error) throw Object.assign(new Error(error.message), { code: error.code });
      return data;
    },
    generarRegistro: generateRegistrationOptions as never,
    verificarRegistro: verifyRegistrationResponse as never,
    generarAutenticacion: generateAuthenticationOptions as never,
    verificarAutenticacion: verifyAuthenticationResponse as never,
    ahora: () => new Date(),
    rpID: entorno('OPS_RP_ID') ?? 'localhost',
    rpName: 'OpskrOn',
    origenes: (entorno('OPS_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  }, (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '') || null, ruta, cuerpo);
  return new Response(JSON.stringify(r.cuerpo), { status: r.estado, headers: { ...cors, 'content-type': 'application/json' } });
});
