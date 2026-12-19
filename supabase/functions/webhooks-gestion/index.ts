// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «webhooks-gestion» (Supabase Edge Functions, Deno): alta de un webhook y rotación de su secreto desde la consola.
//
// ESTADO: escrita y probada con dobles (../_shared/webhooks_gestion.test.ts) y contra PostgreSQL con scripts/e2e-integraciones/recorrido.mjs. Su
// ejecución bajo Deno y en el servicio alojado no se ha comprobado (pendiente interno).
//
// Por qué existe: el secreto de firma de cada webhook se guarda cifrado en la base con una clave de envoltura que la base no tiene. La consola no puede
// ponerla (no debe conocerla), de modo que el alta y la rotación pasan por aquí: la función reenvía la petición a api.integ_webhook_guardar o
// api.integ_webhook_rotar_secreto con el JWT de la persona (la base sigue comprobando rol, segundo factor y módulo) y añade la clave de OPS_WEBHOOK_KEK.
// Sin la variable, o si no son 64 cifras hexadecimales, la función falla cerrada (503) y no llama a nada.
// Secretos (fuera del repositorio): OPS_WEBHOOK_KEK. Opcional: OPS_CORS_ORIGENES. Los de siempre: SUPABASE_URL y SUPABASE_ANON_KEY.
// Rutas (POST): /webhook/guardar y /webhook/rotar. Verificación de JWT activada: solo una sesión de la aplicación llega aquí.

import { entorno } from '../_shared/entorno.ts';
import { cabecerasCors, origenesPermitidos } from '../_shared/cors.ts';
import { atenderGestion, MAX_BYTES_GESTION, type DependenciasGestion } from '../_shared/webhooks_gestion.ts';

const KEK = entorno('OPS_WEBHOOK_KEK');
const URL_BASE = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '');
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const ORIGENES = origenesPermitidos(entorno('OPS_CORS_ORIGENES'));

const dep: DependenciasGestion = {
  rpc: async (nombre, token, args) => {
    const r = await fetch(`${URL_BASE}/rest/v1/rpc/${nombre}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, apikey: ANON, 'content-type': 'application/json', 'content-profile': 'api', accept: 'application/json' },
      body: JSON.stringify(args),
    });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  },
};

Deno.serve(async (req: Request) => {
  const cors = cabecerasCors(req.headers.get('origin'), ORIGENES);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: cors });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > MAX_BYTES_GESTION) return new Response(JSON.stringify({ estado: 'rechazado', motivo: 'peticion_demasiado_grande' }), { status: 413, headers: { ...cors, 'content-type': 'application/json' } });
  let cuerpo: Record<string, unknown>;
  try {
    cuerpo = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) throw new Error('no es un objeto');
  } catch {
    return new Response(JSON.stringify({ estado: 'rechazado', motivo: 'peticion_mal_formada' }), { status: 400, headers: { ...cors, 'content-type': 'application/json' } });
  }
  const ruta = new URL(req.url).pathname.replace(/^\/webhooks-gestion/, '');
  const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? null;
  const r = await atenderGestion(dep, KEK, ruta, token, cuerpo, req.headers.get('x-forwarded-proto'));
  return new Response(JSON.stringify(r.cuerpo), { status: r.status, headers: { ...cors, ...r.cabeceras, 'content-type': 'application/json' } });
});
