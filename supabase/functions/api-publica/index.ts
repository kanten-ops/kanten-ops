// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «api-publica» (Supabase Edge Functions, Deno): API de lectura de OpskrOn para suites de RR. HH., ERP y gestorías.
//
// ESTADO: escrita y probada con un doble de la base de datos (../_shared/api_publica.test.ts) y contra PostgreSQL con
// scripts/e2e-integraciones/recorrido.mjs (que usa la misma lógica compartida). Su ejecución bajo Deno y contra el servicio alojado no se ha
// comprobado (pendiente interno).
//
// La clave de API viaja en «Authorization: Bearer opk_…». Esta función no sabe a qué empresa pertenece: se la pasa a integ.api_* con el rol ops_integracion,
// y la base resuelve la empresa a partir de la huella de la clave. Secreto (fuera del repositorio): OPS_INTEGRACION_DB_URL.
// Rutas (GET): /v1/estado, /v1/periodos, /v1/horas, /v1/fichajes, /v1/ausencias. Documentación: docs/integraciones/openapi.yaml.

import { entorno } from '../_shared/entorno.ts';
import postgres from 'npm:postgres@3.4.5';
import { LLAMADAS, manejar, type DependenciasApi, type RespuestaDb } from '../_shared/api_publica.ts';

const sql = postgres(entorno('OPS_INTEGRACION_DB_URL') ?? '', { prepare: false, max: 5 });

const dep: DependenciasApi = {
  llamar: async (funcion, args) => {
    const l = Object.values(LLAMADAS).find((x) => x.funcion === funcion);
    if (!l) throw new Error('función desconocida');
    const marcas = l.tipos.map((t, i) => `$${i + 1}::${t}`).join(', ');
    const r = await sql.unsafe(`select integ.${l.funcion}(${marcas}) r`, args as never[]);
    return r[0]?.r as RespuestaDb;
  },
};

Deno.serve(async (req: Request) => {
  const u = new URL(req.url);
  const ruta = u.pathname.replace(/^\/api-publica/, '');
  const r = await manejar(dep, { metodo: req.method, ruta, consulta: u.searchParams, autorizacion: req.headers.get('authorization') });
  return new Response(JSON.stringify(r.cuerpo), { status: r.status, headers: r.cabeceras });
});
