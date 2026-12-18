// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «publico-visita-archivo» (Supabase Edge Functions, Deno). Sin sesión: se abre con el enlace del
// informe (?t=<token>&a=<archivo>) o del portal (?p=<token>&a=<logotipo>).
//
// ESTADO: escrita y probada con la lógica compartida (../_shared/archivo_publico.ts, node --test) y con el recorrido
// de navegador (scripts/e2e-activos). NO se ha desplegado ni ejecutado en Deno: el entorno de construcción no tiene
// Deno ni proyecto de Supabase. Se despliega con verify_jwt desactivado porque es pública por diseño; el control
// es el enlace de 144 bits, la limitación de frecuencia de la base y la huella.
//
// Secretos de la función (fuera del repositorio): SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (la clave de servicio
// consulta pub_visitas.archivo_info y descarga del cubo act-archivos; no sale de aquí).

import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { CORS as cors, ipDe, preflight, servirArchivo } from '../_shared/archivo_publico.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const claveServicio = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const servicio = createClient(url, claveServicio, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') { const p = preflight(); return new Response(null, { status: p.estado, headers: p.cabeceras }); }
  if (req.method !== 'GET') return new Response('{"error":"Método no admitido"}', { status: 405, headers: cors });
  const ip = ipDe(req.headers);
  const r = await servirArchivo({
    rpc: async (nombre, args, direccion) => {
      // Las dos funciones que dan la ruta interna del cubo solo las ejecuta la clave de servicio; la dirección del visitante va en la cabecera para que la base la limite.
      const c = createClient(url, claveServicio, { db: { schema: 'pub_visitas' }, auth: { persistSession: false }, global: { headers: direccion ? { 'cf-connecting-ip': direccion } : {} } });
      const { data, error } = await c.rpc(nombre, args);
      return { datos: data, error: error ? { code: error.code, message: error.message } : null };
    },
    descargar: async (ruta) => {
      const { data, error } = await servicio.storage.from('act-archivos').download(ruta);
      return error || !data ? null : new Uint8Array(await data.arrayBuffer());
    },
  }, new URL(req.url).searchParams, ip);
  return new Response(r.cuerpo, { status: r.estado, headers: { ...cors, ...r.cabeceras } });
});
