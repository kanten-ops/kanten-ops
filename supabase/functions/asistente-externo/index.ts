// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «asistente-externo» (Supabase Edge Functions, Deno): búsqueda fuera de la base de conocimiento
// con aviso, límites y sin datos personales. Toda la lógica de decisión está en ../_shared/ia_externa_nucleo.ts
// (probada con node --test); los adaptadores de proveedor, en ../_shared/ia_externa_proveedores.ts (Vercel AI SDK,
// probados bajo Deno contra un proveedor simulado). Este archivo solo conecta piezas: verifica el JWT, lee la base
// de conocimiento con el JWT de la persona (manda la RLS) y llama a las funciones de servicio de la base.
//
// Secretos y variables (fuera del repositorio):
//   IA_EXTERNA_KEK             clave de envoltura de 32 bytes (64 hex o base64) con la que se cifran las claves de las empresas.
//                              Sin ella no se pueden guardar claves de empresa (503 kek_sin_configurar).
//   IA_EXTERNA_KEK_VERSION     versión de esa clave (por defecto 1) y IA_EXTERNA_KEK_ANTERIORES="1:hex,2:hex" para rotar.
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY   los inyecta Supabase.
//   Solo en pruebas: IA_EXTERNA_PERMITIR_LOCAL=1, IA_URL_GEMINI, IA_URL_ANTHROPIC.
//
// Ruta: POST /asistente-externo con JSON { accion: 'consultar'|'valorar'|'sugerir'|'guardar_clave'|'borrar_clave'|'probar', ... }
// y Authorization: Bearer <JWT>. Los esquemas internos no se exponen: todo pasa por el esquema api.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { consultar, prepararSugerencia, type ConfigIA, type Puertos, type ResultadoReserva, type ResumenBase, type RespuestaExterna } from '../_shared/ia_externa_nucleo.ts';
import { crearProveedor, probarConexion } from '../_shared/ia_externa_proveedores.ts';
import { cifrarClave, crearLlavero, descifrarClave, limpiarSecretos } from '../_shared/ia_externa_cifrado.ts';
import { MODELOS_PROPUESTOS, type TipoProveedor } from '../_shared/ia_externa_texto.ts';

const URL_API = Deno.env.get('SUPABASE_URL') ?? '';
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const PERMITIR_LOCAL = Deno.env.get('IA_EXTERNA_PERMITIR_LOCAL') === '1';
const LLAVERO = crearLlavero({ kek: Deno.env.get('IA_EXTERNA_KEK'), version: Deno.env.get('IA_EXTERNA_KEK_VERSION'), anteriores: Deno.env.get('IA_EXTERNA_KEK_ANTERIORES') });
const URLS_BASE = { gemini: Deno.env.get('IA_URL_GEMINI') || undefined, anthropic: Deno.env.get('IA_URL_ANTHROPIC') || undefined };

const CABECERAS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (estado: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: estado, headers: CABECERAS });
const ROLES = ['operario', 'supervisor', 'dispatcher', 'admin_tenant'];

interface Usuario { id: string; tenant_id: string; rol: string }

function cargaDelToken(token: string): Record<string, unknown> {
  const parte = token.split('.')[1] ?? '';
  const b64 = parte.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(parte.length / 4) * 4, '=');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
}

async function usuarioDelToken(token: string | null): Promise<Usuario | null> {
  if (!token) return null;
  const auth = createClient(URL_API, ANON, { auth: { persistSession: false } });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return null;
  const c = cargaDelToken(token);
  if (typeof c.ops_tenant_id !== 'string' || typeof c.ops_rol !== 'string' || !ROLES.includes(c.ops_rol)) return null;
  return { id: data.user.id, tenant_id: c.ops_tenant_id, rol: c.ops_rol };
}

const clienteServicio = () => createClient(URL_API, SERVICIO, { auth: { persistSession: false } });
const clienteUsuario = (token: string) => createClient(URL_API, ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });

class ErrorDeBase extends Error {
  constructor(mensaje: string, public codigo: string | undefined) { super(mensaje); }
}
async function rpc<T>(nombre: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await clienteServicio().schema('api').rpc(nombre, args);
  if (error) throw new ErrorDeBase(error.message, error.code);
  return data as T;
}

function configDe(c: Record<string, unknown> | null): ConfigIA | null {
  if (!c) return null;
  const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
  return {
    externa_activa: c.externa_activa === true, automatica: c.automatica === true,
    proveedor: (c.proveedor as TipoProveedor | null) ?? null, modelo_grande: (c.modelo_grande as string | null) ?? null,
    modelo_pequeno: (c.modelo_pequeno as string | null) ?? null, base_url: (c.base_url as string | null) ?? null,
    busqueda_url: (c.busqueda_url as string | null) ?? null, sector: (c.sector as string | null) ?? null,
    riesgo_desactivadas: arr(c.riesgo_desactivadas),
    riesgo_personalizadas: Array.isArray(c.riesgo_personalizadas) ? (c.riesgo_personalizadas as ConfigIA['riesgo_personalizadas']) : [],
    terminos_privados: arr(c.terminos_privados), advertencia: (c.advertencia as string | null) ?? null,
    limite_dia_usuario: Number(c.limite_dia_usuario ?? 10), limite_dia_empresa: Number(c.limite_dia_empresa ?? 100),
    tope_mes: Number(c.tope_mes ?? 1000), cache_dias: Number(c.cache_dias ?? 14),
  };
}

// Proveedor de la empresa con SU clave: se descifra aquí, se usa y no sale de esta función ni se registra.
async function proveedorDe(u: Usuario, cfg: ConfigIA) {
  if (!cfg.proveedor || !LLAVERO) return { prov: null, clave: null as string | null };
  const guardada = await rpc<{ cifrada: string; kek_version: number } | null>('ia_externa_clave_leer', { p_tenant: u.tenant_id });
  if (!guardada) return { prov: null, clave: null };
  const clave = await descifrarClave(LLAVERO, u.tenant_id, guardada.cifrada, guardada.kek_version);
  if (!clave) return { prov: null, clave: null };
  const defecto = MODELOS_PROPUESTOS[cfg.proveedor];
  const modeloGrande = cfg.modelo_grande || defecto.grande;
  const modeloPequeno = cfg.modelo_pequeno || defecto.pequeno || modeloGrande;
  if (!modeloGrande) return { prov: null, clave };
  if (cfg.proveedor === 'openai_compatible' && !cfg.base_url) return { prov: null, clave };
  return {
    clave,
    prov: crearProveedor({ tipo: cfg.proveedor, clave, modeloGrande, modeloPequeno, baseUrl: cfg.base_url, busquedaUrl: cfg.busqueda_url,
      urlsBase: URLS_BASE, permitirLocal: PERMITIR_LOCAL }),
  };
}

function puertos(u: Usuario, token: string): { p: Puertos; claves: () => (string | null)[] } {
  let claveUsada: string | null = null;
  const cliente = clienteUsuario(token);
  const p: Puertos = {
    config: async () => configDe(await rpc<Record<string, unknown> | null>('ia_externa_cfg_servicio', { p_tenant: u.tenant_id })),
    buscarBase: async (q) => {
      const { data, error } = await cliente.schema('api').rpc('kb_buscar', { p_q: q, p_sector: null, p_limite: 8 });
      if (error) throw new ErrorDeBase(error.message, error.code);
      return ((data ?? []) as { slug: string; titulo: string; resumen: string; rango: number }[]).map((r): ResumenBase => ({ slug: r.slug, titulo: r.titulo, resumen: r.resumen, rango: r.rango }));
    },
    cacheLeer: (clave) => rpc<RespuestaExterna | null>('ia_externa_cache_leer', { p_tenant: u.tenant_id, p_clave: clave }),
    cacheEscribir: async (clave, respuesta, dias) => {
      await rpc('ia_externa_cache_escribir', { p: { tenant_id: u.tenant_id, clave, respuesta, proveedor: respuesta.proveedor, modelo: respuesta.modelo, dias } });
    },
    proveedor: async (cfg) => { const r = await proveedorDe(u, cfg); claveUsada = r.clave; return r.prov; },
    reservar: async (r) => {
      const x = await rpc<{ ok: boolean; id?: string; motivo?: string; restantes_hoy: number }>('ia_externa_reservar',
        { p: { tenant_id: u.tenant_id, user_id: u.id, proveedor: r.proveedor, modelo: r.modelo, clave_cache: r.clave_cache } });
      return (x.ok ? { ok: true, id: x.id as string, restantes_hoy: x.restantes_hoy } : { ok: false, motivo: x.motivo === 'dia_empresa' || x.motivo === 'mes' ? x.motivo : 'dia_usuario', restantes_hoy: 0 }) as ResultadoReserva;
    },
    cerrar: async (id, c) => { await rpc('ia_externa_cerrar', { p: { tenant_id: u.tenant_id, id, estado: c.estado, categoria: c.categoria ?? null, tokens_entrada: c.tokens_entrada ?? null, tokens_salida: c.tokens_salida ?? null } }); },
    anotar: (a) => rpc<string | null>('ia_externa_anotar', { p: { tenant_id: u.tenant_id, user_id: u.id, accion: a.accion, categoria: a.categoria ?? null, clave_cache: a.clave_cache ?? null, proveedor: a.proveedor ?? null, modelo: a.modelo ?? null } }),
    restantesHoy: () => rpc<number>('ia_externa_restantes', { p_tenant: u.tenant_id, p_user: u.id }),
  };
  return { p, claves: () => [claveUsada] };
}

const esModuloOff = (e: unknown) => e instanceof ErrorDeBase && e.codigo === '42501';

async function accionConsultar(u: Usuario, token: string, e: Record<string, unknown>): Promise<Response> {
  const modo = e.modo === 'buscar_fuera' || e.modo === 'auto' ? e.modo : 'consultar';
  const { p, claves } = puertos(u, token);
  try {
    const s = await consultar(p, { pregunta: typeof e.pregunta === 'string' ? e.pregunta : '', modo });
    switch (s.estado) {
      case 'sin_configurar': return json(503, { ok: false, error: 'sin_configurar', mensaje: s.mensaje });
      case 'limite': return json(429, { ok: false, error: 'limite_alcanzado', motivo: s.motivo, mensaje: s.mensaje, restantes_hoy: s.restantes_hoy });
      case 'externa_desactivada': return json(403, { ok: false, error: 'externa_desactivada', mensaje: s.mensaje });
      case 'consulta_invalida': return json(400, { ok: false, error: 'consulta_invalida', mensaje: s.mensaje });
      case 'error': return json(502, { ok: false, error: 'error_del_proveedor', mensaje: s.mensaje });
      default: return json(200, { ok: true, ...s });
    }
  } catch (err) {
    console.error('asistente-externo consultar:', limpiarSecretos(err instanceof Error ? err.message : 'error', claves()));
    if (esModuloOff(err)) return json(403, { ok: false, error: 'modulo_no_contratado', mensaje: 'El asistente de IA no está contratado en tu empresa.' });
    return json(500, { ok: false, error: 'error_interno', mensaje: 'No se ha podido atender la consulta. Inténtalo de nuevo.' });
  }
}

async function accionAdmin(u: Usuario, token: string, e: Record<string, unknown>): Promise<Response> {
  const exigir = await clienteUsuario(token).schema('api').rpc('ia_externa_exigir_admin');
  if (exigir.error) return json(403, { ok: false, error: 'solo_administrador', mensaje: 'Solo el administrador con segundo factor puede cambiar la clave.' });
  if (!LLAVERO) return json(503, { ok: false, error: 'kek_sin_configurar', mensaje: 'Falta la clave de cifrado de la plataforma (IA_EXTERNA_KEK): avisa al administrador de la plataforma.' });
  try {
    if (e.accion === 'guardar_clave') {
      const clave = typeof e.clave === 'string' ? e.clave.trim() : '';
      if (clave.length < 8 || clave.length > 400 || /[\s\u0000-\u001f]/.test(clave)) {
        return json(400, { ok: false, error: 'clave_invalida', mensaje: 'La clave no parece válida: sin espacios y entre 8 y 400 caracteres.' });
      }
      const c = await cifrarClave(LLAVERO, u.tenant_id, clave);
      await rpc('ia_externa_clave_guardar', { p: { tenant_id: u.tenant_id, user_id: u.id, cifrada: c.cifrada, kek_version: c.kek_version } });
      return json(200, { ok: true });
    }
    if (e.accion === 'borrar_clave') {
      await rpc('ia_externa_clave_borrar', { p_tenant: u.tenant_id });
      return json(200, { ok: true });
    }
    // probar: una llamada barata con la clave ya guardada
    const cfg = configDe(await rpc<Record<string, unknown> | null>('ia_externa_cfg_servicio', { p_tenant: u.tenant_id }));
    if (!cfg || !cfg.proveedor) return json(200, { ok: false, mensaje: 'Elige un proveedor y guarda la configuración antes de probar.' });
    const { prov, clave } = await proveedorDe(u, cfg);
    if (!prov) return json(200, { ok: false, mensaje: 'Falta la clave, el modelo o la dirección del servicio.' });
    const r = await probarConexion(prov);
    return json(200, { ok: r.ok, mensaje: limpiarSecretos(r.mensaje, [clave]) });
  } catch (err) {
    console.error('asistente-externo admin:', limpiarSecretos(err instanceof Error ? err.message : 'error'));
    return json(500, { ok: false, error: 'error_interno', mensaje: 'No se ha podido completar la operación.' });
  }
}

async function accionSugerir(u: Usuario, e: Record<string, unknown>): Promise<Response> {
  try {
    const cfg = configDe(await rpc<Record<string, unknown> | null>('ia_externa_cfg_servicio', { p_tenant: u.tenant_id }));
    const t = prepararSugerencia(typeof e.pregunta === 'string' ? e.pregunta : '', cfg);
    if (!t.ok) return json(400, { ok: false, error: 'consulta_invalida', mensaje: t.mensaje });
    const r = await rpc<{ ok: boolean; motivo?: string }>('ia_externa_sugerir', { p: { tenant_id: u.tenant_id, user_id: u.id, tema: t.tema } });
    if (!r.ok) return json(429, { ok: false, error: 'limite_sugerencias', mensaje: 'Hoy ya has avisado cinco veces. Mañana podrás avisar de más temas.' });
    return json(200, { ok: true });
  } catch (err) {
    if (esModuloOff(err)) return json(403, { ok: false, error: 'modulo_no_contratado', mensaje: 'El asistente de IA no está contratado en tu empresa.' });
    console.error('asistente-externo sugerir:', limpiarSecretos(err instanceof Error ? err.message : 'error'));
    return json(500, { ok: false, error: 'error_interno', mensaje: 'No se ha podido enviar el aviso.' });
  }
}

async function accionValorar(u: Usuario, e: Record<string, unknown>): Promise<Response> {
  if (typeof e.uso_id !== 'string' || typeof e.util !== 'boolean') return json(400, { ok: false, error: 'valoracion_invalida', mensaje: 'Valoración no válida.' });
  try {
    const ok = await rpc<boolean>('ia_externa_valorar', { p: { tenant_id: u.tenant_id, user_id: u.id, uso_id: e.uso_id, util: e.util } });
    return json(200, { ok });
  } catch (err) {
    console.error('asistente-externo valorar:', limpiarSecretos(err instanceof Error ? err.message : 'error'));
    return json(500, { ok: false, error: 'error_interno', mensaje: 'No se ha podido guardar tu valoración.' });
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECERAS });
  if (req.method !== 'POST') return json(405, { ok: false, error: 'metodo_no_permitido', mensaje: 'Usa POST.' });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '') || null;
  const usuario = await usuarioDelToken(token).catch(() => null);
  if (!usuario || !token) return json(401, { ok: false, error: 'no_autenticado', mensaje: 'Inicia sesión para usar el asistente.' });
  let e: Record<string, unknown>;
  try { e = (await req.json()) as Record<string, unknown>; } catch { return json(400, { ok: false, error: 'peticion_invalida', mensaje: 'La petición no es un JSON válido.' }); }
  switch (e.accion) {
    case 'consultar': return accionConsultar(usuario, token, e);
    case 'valorar': return accionValorar(usuario, e);
    case 'sugerir': return accionSugerir(usuario, e);
    case 'guardar_clave': case 'borrar_clave': case 'probar': return accionAdmin(usuario, token, e);
    default: return json(400, { ok: false, error: 'accion_desconocida', mensaje: 'Acción no reconocida.' });
  }
});
