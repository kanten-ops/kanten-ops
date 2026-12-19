// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «alta-publica» (Supabase Edge Functions, Deno): alta autoservicio de una empresa nueva (D-093).
//
// ESTADO: escrita y revisada, NO EJECUTADA en Deno (en el entorno de construcción no hay Deno). La lógica está en
// ../_shared/alta_publica.ts, probada con node --test, y la base con pgTAP (24_alta_publica_y_compra).
//
// Recorrido: la persona crea su acceso con supabase.auth.signUp (Auth le envía el correo de confirmación), lo confirma con el
// enlace o el código de seis cifras, y con su sesión llama aquí (POST, Authorization: Bearer <token>) para crear su empresa.
// Cuerpo: {nombre, tipo_cuenta: autonomo|equipo|empresa, identificador_fiscal, pais, acepta_tos: true, acepta_encargo: true}.
//
// Con JWT de usuario (supabase/config.toml: verify_jwt = true) y además se verifica el token con Auth para leer
// email_confirmed_at. Secretos del entorno de la función (los pone Supabase; nunca en el repositorio ni en el cliente):
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY. Opcionales: OPS_TOS_VERSION y OPS_ENCARGO_VERSION (versiones de las condiciones y del contrato de encargo que se registran al aceptarlos).

import { createClient } from 'npm:@supabase/supabase-js@2';
import { CABECERAS_CORS, manejarAltaPublica, type DependenciasAltaPublica } from '../_shared/alta_publica.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const clave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const admin = url && clave ? createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false }, db: { schema: 'api' } }) : null;
const versionTos = Deno.env.get('OPS_TOS_VERSION') || 'borrador-1';
const versionEncargo = Deno.env.get('OPS_ENCARGO_VERSION') || 'borrador-1';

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
  const m = (req.headers.get('Authorization') ?? '').match(/^Bearer\s+(\S+)$/i);
  const origen = (req.headers.get('x-forwarded-for') ?? req.headers.get('cf-connecting-ip') ?? 'desconocido').split(',')[0]!.trim();
  const dep: DependenciasAltaPublica = {
    origen,
    versionTos,
    versionEncargo,
    rpc: async (nombre, args) => {
      const r = await admin.rpc(nombre, args);
      return { data: r.data, error: r.error ? { message: r.error.message } : null };
    },
    usuario: async (token) => {
      const r = await admin.auth.getUser(token);
      if (r.error || !r.data.user) return null;
      return { id: r.data.user.id, correo_verificado: Boolean(r.data.user.email_confirmed_at) };
    },
  };
  const r = await manejarAltaPublica(m ? m[1]! : null, cuerpo, dep);
  return json(r.status, r.cuerpo);
});
