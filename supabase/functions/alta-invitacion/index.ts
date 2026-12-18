// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «alta-invitacion» (Supabase Edge Functions, Deno). Punto de entrada PÚBLICO del
// alta por código de invitación y de la recuperación de acceso por código.
//
// ESTADO: escrita y revisada, NO EJECUTADA en Deno (no hay Deno en el entorno de construcción). La
// lógica está en ../_shared/alta.ts, probada con node --test, y la base con pgTAP. El recorrido de
// navegador la imita con scripts/e2e/altas/servidor-altas.mjs, que usa la misma lógica.
//
// Sin JWT de usuario: la autenticación es el código (supabase/config.toml: verify_jwt = false).
// Secretos del entorno de la función (los pone Supabase; nunca en el repositorio ni en el cliente):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// No envía correo: la cuenta se crea con el correo ya confirmado, porque quien la crea tiene el código
// que solo le dio su empresa. Cuando se conecte un servidor de correo, se puede exigir confirmación.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { CABECERAS_CORS, manejar, type DependenciasAlta } from '../_shared/alta.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const clave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const admin = url && clave ? createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false }, db: { schema: 'api' } }) : null;

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CABECERAS_CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECERAS_CORS });
  if (req.method !== 'POST') return json(405, { ok: false, motivo: 'metodo_no_permitido' });
  if (!admin) return json(503, { ok: false, motivo: 'sin_servicio' });
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return json(400, { ok: false, motivo: 'cuerpo_no_valido' });
  }
  const origen = (req.headers.get('x-forwarded-for') ?? req.headers.get('cf-connecting-ip') ?? 'desconocido').split(',')[0]!.trim();
  const dep: DependenciasAlta = {
    origen,
    rpc: async (nombre, args) => {
      const r = await admin.rpc(nombre, args);
      return { data: r.data, error: r.error ? { message: r.error.message } : null };
    },
    crearUsuario: async (correo, pass) => {
      const r = await admin.auth.admin.createUser({ email: correo, password: pass, email_confirm: true });
      if (r.error || !r.data.user) {
        return { error: /already|registered|exists/i.test(r.error?.message ?? '') ? 'correo_en_uso' : 'otro', mensaje: r.error?.message };
      }
      return { id: r.data.user.id };
    },
    borrarUsuario: async (id) => { await admin.auth.admin.deleteUser(id); },
    cambiarClave: async (id, pass) => {
      const r = await admin.auth.admin.updateUserById(id, { password: pass });
      return r.error ? { error: r.error.message } : {};
    },
  };
  const r = await manejar(cuerpo, dep);
  return json(r.status, r.cuerpo);
});
