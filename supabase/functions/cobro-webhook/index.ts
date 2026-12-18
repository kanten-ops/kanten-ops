// Función de borde «cobro-webhook» (Supabase Edge Functions, Deno): receptor de webhooks de Stripe.
//
// ESTADO: escrita y revisada, NO EJECUTADA en Deno. La verificación de firma y la traducción de
// eventos están en ../_shared/cobro/, y la aplicación a la base en cobro.aplicar_evento; todo
// probado con node --test, pgTAP y scripts/cobro-e2e.mjs.
//
// Esta función NO lleva el JWT de Supabase: la autenticación es la firma de Stripe
// (supabase/config.toml: [functions.cobro-webhook] verify_jwt = false). Lee el cuerpo EXACTO
// como texto, antes de interpretarlo, porque la firma cubre esos bytes.
//
// Secretos: OPS_COBRO_DB_URL (rol ops_cobro) y STRIPE_WEBHOOK_SECRET (whsec_...). Una entidad vendedora
// distinta de la principal registra su endpoint con ?cuenta=<alias> y su secreto STRIPE_WEBHOOK_SECRET_<ALIAS>. Sin el
// segundo contesta 503 «Cobro sin configurar». Responde 200 solo cuando el evento quedó
// registrado y aplicado (o ya lo estaba); si falla algo reintentable, 500 y Stripe reintenta.

import { entorno } from '../_shared/entorno.ts';
import postgres from 'npm:postgres@3.4.5';
import { crearDbCobro } from '../_shared/cobro/db.ts';
import { DATOS } from '../_shared/cobro/catalogo.ts';
import { recibirWebhook, type Dependencias, type Secretos } from '../_shared/cobro/manejadores.ts';

const sql = postgres(entorno('OPS_COBRO_DB_URL') ?? '', { prepare: false, max: 3 });

const dep: Dependencias = {
  usuario: async () => null, // el webhook no tiene usuario
  db: crearDbCobro(async (texto, parametros) => await sql.unsafe(texto, parametros as never[])),
  secretos: secretosWebhook(),
};

function secretosWebhook(): Secretos {
  const s: Secretos = { STRIPE_WEBHOOK_SECRET: Deno.env.get('STRIPE_WEBHOOK_SECRET') };
  for (const m of DATOS.mercados) {
    if (m.cuenta_cobro === 'principal') continue;
    const nombre = `STRIPE_WEBHOOK_SECRET_${m.cuenta_cobro.toUpperCase()}`;
    s[nombre] = Deno.env.get(nombre);
  }
  return s;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405 });
  const cuerpo = await req.text();
  const cuenta = new URL(req.url).searchParams.get('cuenta') ?? 'principal';
  if (!/^[a-z][a-z0-9_]{1,40}$/.test(cuenta) || !DATOS.mercados.some((m) => m.cuenta_cobro === cuenta)) {
    return new Response(JSON.stringify({ error: 'cuenta_desconocida' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
  }
  const r = await recibirWebhook(cuerpo, req.headers.get('Stripe-Signature'), dep, cuenta);
  return new Response(JSON.stringify(r.cuerpo), { status: r.status, headers: { 'Content-Type': 'application/json' } });
});
