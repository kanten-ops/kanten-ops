// ws fijada en 8.18.3: el registro de npm anuncia la 8.23.4 sin su archivo y el despliegue falla al resolverla.
import 'npm:ws@8.18.3';
// Función de borde «fichaje-nfc» (Supabase Edge Functions, Deno).
//
// ESTADO: escrita y revisada. La ejecución bajo Deno la prueba scripts/e2e-nfc (con Deno si está disponible; sin él, con la misma lógica
// compartida bajo Node). La lógica que decide está en ../_shared/fichaje_nfc.ts (probada con node --test) y en fich.borde_fichar_nfc y
// fich.borde_registrar_etiqueta (probadas con pgTAP en supabase/tests/database/27_fichaje_nfc.test.sql). Este archivo solo conecta: verificar
// el token con Supabase Auth, abrir una transacción con el rol ops_borde, fijar en ella la clave de envoltura de las claves maestras y llamar
// a la base. La clave de envoltura nunca sale de aquí ni se guarda en la base.
//
// Secretos (fuera del repositorio): OPS_BORDE_DB_URL, OPS_KEK_SDM, SUPABASE_URL, SUPABASE_ANON_KEY (los mismos que «dispositivos»).
// Rutas (POST, JSON):
//   /fichar     {p_contenido, p_turno_ref?, p_evidencia?}      fichaje con placa (nfc_sdm) o tarjeta (tarjeta_terminal)
//   /registrar  {uid, tipo, nombre?, sede_id?, zona_id?, worker_ref?, sustituye?}   alta o sustitución de una etiqueta (administrador con segundo factor)
//   /provision/solicitar, /provision/claves, /provision/verificar, /provision/cerrar, /provision/anular, /provision/comprobar
//               provisión remota de etiquetas (administrador o instalador habilitado, con segundo factor). La lógica está en
//               ../_shared/provision_remota.ts y en dispositivos.borde_provision_*; las claves solo salen en la respuesta de /provision/claves.
// Secreto opcional: OPS_NFC_URL_BASE, la dirección https (sin barra final) que se graba en las etiquetas; sin ella el servidor usa la de ensayo
// y lo avisa en la respuesta. Ningún registro de esta función incluye cuerpos de petición ni de respuesta.

import { entorno } from '../_shared/entorno.ts';
import postgres from 'npm:postgres@3.4.5';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import {
  MAX_BYTES_CUERPO, fichar, registrar, reclamosUtiles, respuestaDeError, type Dependencias, type Usuario,
} from '../_shared/fichaje_nfc.ts';
import { atenderProvision, MAX_BYTES_PROVISION, type DependenciasProvision } from '../_shared/provision_remota.ts';
import { base64aBytes } from '../_shared/firma.ts';
import { deHex } from '../_shared/sdm.ts';
import { cabecerasCors, origenesPermitidos } from '../_shared/cors.ts';

const sql = postgres(entorno('OPS_BORDE_DB_URL') ?? '', { prepare: false, max: 5 });
const KEK = entorno('OPS_KEK_SDM') ?? '';
const URL_BASE = entorno('OPS_NFC_URL_BASE') ?? '';
const auth = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '');
// CORS: solo los orígenes de la lista (OPS_CORS_ORIGENES; por defecto https://app.opskron.com). Una petición sin Origen (la herramienta de provisión,
// la aplicación nativa) no lo necesita.
const ORIGENES = origenesPermitidos(entorno('OPS_CORS_ORIGENES'));

async function usuarioDelToken(token: string | null): Promise<Usuario | null> {
  if (!token) return null;
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return null;
  // El token ya está verificado por Auth: su carga dice el nivel de autenticación y la sesión.
  const carga = JSON.parse(new TextDecoder().decode(base64aBytes(token.split('.')[1] ?? ''))) as Record<string, unknown>;
  return { id: data.user.id, claims: reclamosUtiles(carga) };
}

// Cada llamada a la base va en su transacción, con la clave de envoltura solo dentro de ella.
function tx<T>(f: (t: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return sql.begin(async (t) => {
    if (/^[0-9a-f]{64}$/.test(KEK)) await t`select set_config('ops.kek_sdm', ${KEK}, true)`;
    if (URL_BASE) await t`select set_config('ops.nfc_url_base', ${URL_BASE}, true)`;
    return f(t);
  }) as Promise<T>;
}

const dep: Dependencias = {
  usuario: usuarioDelToken,
  ficharNfc: async (u, p) => {
    const r = await tx((t) => t`select fich.borde_fichar_nfc(${u.id}::uuid, ${sql.json(u.claims as never)}, ${p.contenido}, ${p.turno_ref}::uuid,
      ${sql.json(p.evidencia as never)}) r`);
    return r[0]?.r;
  },
  registrarEtiqueta: async (u, p) => {
    const r = await tx((t) => t`select fich.borde_registrar_etiqueta(${u.id}::uuid, ${sql.json(u.claims as never)}, ${deHex(p.uid)}, ${p.tipo}, ${p.nombre},
      ${p.sede_id}::uuid, ${p.zona_id}::uuid, ${p.worker_ref}::uuid, ${p.sustituye}::uuid) r`);
    return r[0]?.r;
  },
};

const provision: DependenciasProvision = {
  usuario: usuarioDelToken,
  solicitar: async (u, p) => {
    const r = await tx((t) => t`select dispositivos.borde_provision_solicitar(${u.id}::uuid, ${sql.json(u.claims as never)}, ${deHex(p.uid)}, ${p.tipo}, ${p.nombre},
      ${p.sede_id}::uuid, ${p.zona_id}::uuid, ${p.worker_ref}::uuid, ${p.sustituye}::uuid, ${p.estado_final}, ${p.reprovisionar}) r`);
    return r[0]?.r;
  },
  claves: async (u, p) => {
    const r = await tx((t) => t`select dispositivos.borde_provision_claves_etapa(${u.id}::uuid, ${sql.json(u.claims as never)}, ${p.concesion}::uuid, ${deHex(p.uid)}, ${p.etapa}) r`);
    return r[0]?.r;
  },
  verificar: async (u, p) => {
    const r = await tx((t) => t`select dispositivos.borde_provision_verificar(${u.id}::uuid, ${sql.json(u.claims as never)}, ${p.concesion}::uuid, ${deHex(p.uid)}, ${p.sdm}) r`);
    return r[0]?.r;
  },
  cerrar: async (u, p) => {
    const r = await tx((t) => t`select dispositivos.borde_provision_cerrar(${u.id}::uuid, ${sql.json(u.claims as never)}, ${p.concesion}::uuid, ${deHex(p.uid)}, ${p.sdm}) r`);
    return r[0]?.r;
  },
  anular: async (u, p) => {
    const r = await tx((t) => t`select dispositivos.borde_provision_anular(${u.id}::uuid, ${sql.json(u.claims as never)}, ${p.concesion}::uuid, ${p.motivo}) r`);
    return r[0]?.r;
  },
  comprobar: async (u, p) => {
    const r = await tx((t) => t`select dispositivos.borde_provision_comprobar(${u.id}::uuid, ${sql.json(u.claims as never)}, ${p.sdm}) r`);
    return r[0]?.r;
  },
};

Deno.serve(async (req: Request) => {
  const cors = cabecerasCors(req.headers.get('origin'), ORIGENES);
  const responder = (status: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, 'content-type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: cors });
  const ruta = new URL(req.url).pathname.replace(/^\/fichaje-nfc/, '');
  const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? null;
  const bytes = new Uint8Array(await req.arrayBuffer());
  const esProvision = ruta.startsWith('/provision/');
  if (esProvision && bytes.length > MAX_BYTES_PROVISION) return responder(413, { estado: 'rechazado', motivo: 'peticion_demasiado_grande' });
  if (bytes.length > MAX_BYTES_CUERPO) return responder(413, { estado: 'rechazado', motivo: 'peticion_demasiado_grande' });
  let cuerpo: Record<string, unknown>;
  try {
    cuerpo = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return responder(400, { estado: 'rechazado', motivo: 'peticion_mal_formada' });
  }
  if (esProvision) {
    // Las respuestas de provisión llevan claves: sin caché y sin registro del cuerpo.
    const r = await atenderProvision(provision, ruta, token, cuerpo, req.headers.get('x-forwarded-proto'));
    return new Response(JSON.stringify(r.cuerpo), { status: r.status, headers: { ...cors, ...r.cabeceras, 'content-type': 'application/json' } });
  }
  try {
    const r = ruta === '/fichar' ? await fichar(dep, token, cuerpo)
      : ruta === '/registrar' ? await registrar(dep, token, cuerpo)
      : { status: 404, cuerpo: { estado: 'rechazado', motivo: 'ruta_desconocida' } };
    return responder(r.status, r.cuerpo);
  } catch (e) {
    const r = respuestaDeError(e);
    return responder(r.status, r.cuerpo);
  }
});
