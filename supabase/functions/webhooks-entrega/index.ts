// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «webhooks-entrega» (Supabase Edge Functions, Deno): envía los webhooks salientes firmados de la bandeja integ.entrega.
//
// ESTADO: escrita y probada con dobles de red y de base de datos (../_shared/webhooks_salida.test.ts) y contra PostgreSQL con
// scripts/e2e-integraciones/recorrido.mjs. Su ejecución bajo Deno, la resolución de nombres con Deno.resolveDns y la programación cada minuto
// no se han comprobado en el servicio alojado (pendiente interno).
//
// La programa un planificador (pg_cron con pg_net, o el programador de Supabase) cada minuto con una petición POST y
//   Authorization: Bearer <OPS_ENTREGA_SECRETO>.
// Secretos (fuera del repositorio): OPS_INTEGRACION_DB_URL (rol ops_integracion) y OPS_ENTREGA_SECRETO.
// Limitación conocida: la comprobación de que el nombre del destino no resuelva a una IP privada y la petición posterior son dos pasos separados,
// de modo que un DNS malicioso podría cambiar de respuesta entre ambos (rebinding). Se mitiga porque esta función no tiene acceso a ninguna
// red privada del cliente; queda como pendiente anotado.

import { entorno } from '../_shared/entorno.ts';
import postgres from 'npm:postgres@3.4.5';
import { procesarTanda, type DependenciasEnvio, type EntregaPendiente } from '../_shared/webhooks_salida.ts';

const sql = postgres(entorno('OPS_INTEGRACION_DB_URL') ?? '', { prepare: false, max: 3 });
const SECRETO = entorno('OPS_ENTREGA_SECRETO') ?? '';

type ConDns = { Deno: { resolveDns(h: string, t: 'A' | 'AAAA'): Promise<string[]> } };

const dep: DependenciasEnvio = {
  tomar: async (max) => {
    const r = await sql`select * from integ.tomar_entregas(${max}::int)`;
    return r.map((x) => ({ id: x.id, url: x.url, evento: x.evento, payload: x.payload, creada_en: new Date(x.creada_en).toISOString(), intentos: x.intentos, secretos: x.secretos })) as EntregaPendiente[];
  },
  registrar: async (id, status, error) => {
    const r = await sql`select integ.registrar_entrega(${id}::uuid, ${status}::int, ${error}::text) r`;
    return r[0]?.r as string;
  },
  resolver: async (host) => {
    const d = (globalThis as unknown as ConDns).Deno;
    const [a, b] = await Promise.allSettled([d.resolveDns(host, 'A'), d.resolveDns(host, 'AAAA')]);
    return [...(a.status === 'fulfilled' ? a.value : []), ...(b.status === 'fulfilled' ? b.value : [])];
  },
  post: async (url, cabeceras, cuerpo, esperaMs) => {
    const r = await fetch(url, { method: 'POST', headers: cabeceras, body: cuerpo, redirect: 'manual', signal: AbortSignal.timeout(esperaMs) });
    await r.body?.cancel();
    return r.status;
  },
  ahoraS: () => Math.floor(Date.now() / 1000),
};

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const t = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
  if (!SECRETO || t.length !== SECRETO.length || ![...t].every((c, i) => c === SECRETO[i])) return new Response(null, { status: 401 });
  const r = await procesarTanda(dep, 25);
  return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
});
