// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «asistente» (Supabase Edge Functions, Deno): asistente de IA dentro del producto.
//
// ESTADO: escrita y revisada, NO EJECUTADA ni desplegada. En el entorno de construcción no hay Deno,
// ni proyecto de Supabase, ni clave del modelo. Toda la lógica que decide está en
// ../_shared/asistente.ts, probada con node --test y un doble del modelo. Este archivo solo conecta
// piezas: verificar el JWT del usuario, abrir sus consultas con ese mismo JWT (la RLS manda), llamar
// al SDK oficial de Anthropic y escribir el registro de auditoría con la clave de servicio.
// Las versiones de las dependencias son una propuesta [NV]: fíjalas al desplegar.
//
// Secretos y variables de la función (fuera del repositorio):
//   ANTHROPIC_API_KEY          clave del modelo. NO existe todavía: sin ella la función responde 503
//                              con «asistente_sin_configurar» y no llama a nadie.
//   ASISTENTE_MODELO           opcional; por defecto claude-sonnet-5-5
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY   los inyecta Supabase
//
// Ruta: POST /asistente, JSON { pregunta, conversacion_id?, historial? } con Authorization: Bearer <JWT>.
// Los esquemas internos no se exponen (D-091): todas las consultas pasan por el esquema api.

import Anthropic from 'npm:@anthropic-ai/sdk@1.16.0';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import {
  MODELO_POR_DEFECTO, responder,
  type Bloque, type Dependencias, type EntradaPregunta, type Fichaje, type ModeloAsistente, type ProcedimientoDetalle,
  type ProcedimientoResumen, type PuertoDatos, type PuertoRegistro, type RespuestaModelo, type Rol, type Turno, type Usuario,
} from '../_shared/asistente.ts';

const URL_API = Deno.env.get('SUPABASE_URL') ?? '';
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const CLAVE_MODELO = Deno.env.get('ANTHROPIC_API_KEY') ?? '';
const NOMBRE_MODELO = (Deno.env.get('ASISTENTE_MODELO') ?? '').trim() || MODELO_POR_DEFECTO;

const CABECERAS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ROLES: Rol[] = ['operario', 'supervisor', 'dispatcher', 'admin_tenant'];

function json(estado: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: CABECERAS });
}

function cargaDelToken(token: string): Record<string, unknown> {
  const parte = token.split('.')[1] ?? '';
  const b64 = parte.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(parte.length / 4) * 4, '=');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
}

// El gateway ya exige un JWT válido; aquí se vuelve a verificar con Auth y se leen cliente y rol del
// claim firmado que emite el hook de la base. Sin cliente o con rol de plataforma no se atiende.
async function usuarioDelToken(token: string | null): Promise<Usuario | null> {
  if (!token) return null;
  const auth = createClient(URL_API, ANON, { auth: { persistSession: false } });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return null;
  const c = cargaDelToken(token);
  const tenant = c.ops_tenant_id;
  const rol = c.ops_rol;
  if (typeof tenant !== 'string' || typeof rol !== 'string' || !ROLES.includes(rol as Rol)) return null;
  return { id: data.user.id, tenant_id: tenant, rol: rol as Rol };
}

// Adaptador del SDK al puerto ModeloAsistente.
function modeloDelSdk(clave: string): ModeloAsistente {
  const cliente = new Anthropic({ apiKey: clave });
  return {
    async crear(p): Promise<RespuestaModelo> {
      const r = await cliente.messages.create({
        model: p.modelo,
        max_tokens: p.max_tokens,
        system: p.sistema,
        messages: p.mensajes as never,
        tools: p.herramientas as never,
      });
      const contenido: Bloque[] = [];
      for (const b of r.content) {
        if (b.type === 'text') contenido.push({ type: 'text', text: b.text });
        else if (b.type === 'tool_use') contenido.push({ type: 'tool_use', id: b.id, name: b.name, input: (b.input ?? {}) as Record<string, unknown> });
      }
      return { stop_reason: r.stop_reason, content: contenido, usage: { input_tokens: r.usage.input_tokens, output_tokens: r.usage.output_tokens } };
    },
  };
}

// Lectura con el JWT del usuario: ninguna consulta usa la clave de servicio.
function datosDelUsuario(token: string): PuertoDatos {
  const cliente = createClient(URL_API, ANON, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const api = () => cliente.schema('api');
  const dia = (iso: string) => `${iso}T00:00:00Z`;
  let workerRef: Promise<string | null> | null = null;
  const miWorkerRef = () => (workerRef ??= (async () => {
    const { data, error } = await api().rpc('mi_perfil');
    if (error) throw new Error(error.message);
    const t = (data as { trabajadores?: { worker_ref?: string }[] } | null)?.trabajadores?.[0];
    return t?.worker_ref ?? null;
  })());
  const turnosCrudos = async (desde: string, hasta: string) => {
    const { data, error } = await api().rpc('mis_turnos', { p_desde: dia(desde), p_hasta: dia(hasta) });
    if (error) throw new Error(error.message);
    return (data ?? []) as { turno_ref: string; inicio: string; fin: string; entrada: string | null; salida: string | null; cruce: string }[];
  };
  return {
    async buscarProcedimientos(consulta, sector): Promise<ProcedimientoResumen[]> {
      const { data, error } = await api().rpc('kb_buscar', { p_q: consulta, p_sector: sector ?? null, p_limite: 8 });
      if (error) throw new Error(error.message);
      return (data ?? []) as ProcedimientoResumen[];
    },
    async leerProcedimiento(slug): Promise<ProcedimientoDetalle | null> {
      const { data, error } = await api().from('kb_procedimientos')
        .select('slug,titulo,resumen,sectores,origen,organismo,pasos,avisos,materiales,fuente_url,licencia,version')
        .eq('slug', slug).order('tenant_id', { ascending: true, nullsFirst: false }).limit(1);
      if (error) throw new Error(error.message);
      return ((data ?? [])[0] as ProcedimientoDetalle | undefined) ?? null;
    },
    async misTurnos(desde, hasta): Promise<Turno[]> {
      return (await turnosCrudos(desde, hasta)).map((t) => ({ turno_ref: t.turno_ref, inicio: t.inicio, fin: t.fin }));
    },
    async misFichajes(desde, hasta): Promise<Fichaje[]> {
      return (await turnosCrudos(desde, hasta)).map((t) => ({ inicio_turno: t.inicio, entrada: t.entrada, salida: t.salida, cruce: t.cruce }));
    },
    async miSaldo(categoria): Promise<number | null> {
      const wr = await miWorkerRef();
      if (!wr) return null;
      const { data, error } = await api().rpc('saldo_ausencia', { p_worker_ref: wr, p_categoria: categoria });
      if (error) return null;
      return typeof data === 'number' ? data : Number(data);
    },
  };
}

// El perfil que contesta la base trae los módulos del cliente del claim (api.mi_perfil).
async function moduloContratado(token: string): Promise<boolean> {
  const cliente = createClient(URL_API, ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data, error } = await cliente.schema('api').rpc('mi_perfil');
  if (error) throw new Error(error.message);
  return ((data as { modulos?: string[] } | null)?.modulos ?? []).includes('asistente_ia');
}

// Cupo mensual de preguntas del plan Gratis: lo calcula la base de datos (política editable por la plataforma).
async function cupoDelPlan(tenant: string): Promise<{ ok: boolean; mensaje?: string | null }> {
  const servicio = createClient(URL_API, SERVICIO, { auth: { persistSession: false } });
  const { data, error } = await servicio.schema('api').rpc('asistente_cupo', { p_tenant: tenant });
  if (error) throw new Error(`cupo: ${error.message}`);
  const r = data as { ok?: boolean; mensaje?: string | null } | null;
  return { ok: r?.ok !== false, mensaje: r?.mensaje ?? null };
}

// Escritura de auditoría y propuestas con la clave de servicio, solo a través de funciones de api
// que el usuario no puede ejecutar. Cliente y usuario salen del JWT verificado, no de la petición.
function registroDeServicio(): PuertoRegistro {
  const servicio = createClient(URL_API, SERVICIO, { auth: { persistSession: false } });
  return {
    async registrar(r) {
      const { data, error } = await servicio.schema('api').rpc('asistente_registrar', { p: r });
      if (error) throw new Error(`registro: ${error.message}`);
      return data as string;
    },
    async proponer(p) {
      const { data, error } = await servicio.schema('api').rpc('asistente_proponer', { p });
      if (error) throw new Error(`propuesta: ${error.message}`);
      return data as string;
    },
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECERAS });
  if (req.method !== 'POST') return json(405, { ok: false, error: 'metodo_no_permitido', mensaje: 'Usa POST.' });

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '') || null;
  const usuario = await usuarioDelToken(token).catch(() => null);
  if (!usuario || !token) return json(401, { ok: false, error: 'no_autenticado', mensaje: 'Inicia sesión para usar el asistente.' });

  let entrada: EntradaPregunta;
  try {
    entrada = (await req.json()) as EntradaPregunta;
  } catch {
    return json(400, { ok: false, error: 'pregunta_invalida', mensaje: 'La petición no es un JSON válido.' });
  }

  const dep: Dependencias = {
    modelo: CLAVE_MODELO ? modeloDelSdk(CLAVE_MODELO) : null,
    nombreModelo: NOMBRE_MODELO,
    datos: datosDelUsuario(token),
    registro: registroDeServicio(),
    moduloActivo: () => moduloContratado(token),
    cupo: () => cupoDelPlan(usuario.tenant_id),
  };
  const salida = await responder(dep, usuario, entrada);
  return json(salida.estado, salida.cuerpo);
});
