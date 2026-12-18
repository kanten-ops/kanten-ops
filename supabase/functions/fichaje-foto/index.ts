// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «fichaje-foto» (Supabase Edge Functions, Deno).
//
// POST ?ruta=<cliente>/<sede>/<evento>.jpg|.firma.png con los bytes en el cuerpo y el token del usuario:
//   calcula el SHA-256, lo registra en la base y guarda el objeto en el cubo fichaje-fotos.
// POST ?accion=purgar con la cabecera x-purga-secreto (la llama la tarea programada de Supabase Cron):
//   borra de Storage las fotos vencidas que fich.purgar_fotos_vencidas puso en cola.
// Secretos: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, OPS_PURGA_SECRETO.

import { entorno } from '../_shared/entorno.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { purgar, subirEvidencia, type DepsFoto } from '../_shared/foto.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const auth = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '');
const servicio = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { db: { schema: 'api' } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-purga-secreto', 'access-control-allow-methods': 'POST, OPTIONS' };
const deps: DepsFoto = {
  rpc: async (n, a) => { const { data, error } = await servicio.rpc(n, a); if (error) throw new Error(error.message); return data; },
  subir: async (ruta, bytes, tipo) => {
    const { error } = await servicio.storage.from('fichaje-fotos').upload(ruta, bytes, { contentType: tipo, upsert: false });
    if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(error.message);
  },
  borrar: async (ruta) => { const { error } = await servicio.storage.from('fichaje-fotos').remove([ruta]); if (error) throw new Error(error.message); },
};
const responder = (r: { estado: number; cuerpo: unknown }) => new Response(JSON.stringify(r.cuerpo), { status: r.estado, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return responder({ estado: 405, cuerpo: { error: 'Método no admitido' } });
  const u = new URL(req.url);
  if (u.searchParams.get('accion') === 'purgar') {
    const secreto = entorno('OPS_PURGA_SECRETO') ?? '';
    if (!secreto || req.headers.get('x-purga-secreto') !== secreto) return responder({ estado: 401, cuerpo: { error: 'No autorizado' } });
    return responder(await purgar(deps));
  }
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return responder({ estado: 401, cuerpo: { error: 'Sesión no válida' } });
  const bytes = new Uint8Array(await req.arrayBuffer());
  return responder(await subirEvidencia(deps, data.user.id, u.searchParams.get('ruta') ?? '', bytes, u.searchParams.get('sha256') ?? undefined));
});
