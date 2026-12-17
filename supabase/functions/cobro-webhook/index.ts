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
// Secretos: KANTEN_COBRO_DB_URL (rol kanten_cobro) y STRIPE_WEBHOOK_SECRET (whsec_...). Sin el
// segundo contesta 503 «Cobro sin configurar». Responde 200 solo cuando el evento quedó
// registrado y aplicado (o ya lo estaba); si falla algo reintentable, 500 y Stripe reintenta.

import postgres from 'npm:postgres@3.4.5';
import { crearDbCobro } from '../_shared/cobro/db.ts';
import { recibirWebhook, type Dependencias } from '../_shared/cobro/manejadores.ts';

const sql = postgres(Deno.env.get('KANTEN_COBRO_DB_URL') ?? '', { prepare: false, max: 3 });

const dep: Dependencias = {
  usuario: async () => null, // el webhook no tiene usuario
  db: crearDbCobro(async (texto, parametros) => await sql.unsafe(texto, parametros as never[])),
  secretos: { STRIPE_WEBHOOK_SECRET: Deno.env.get('STRIPE_WEBHOOK_SECRET') },
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405 });
  const cuerpo = await req.text();
  const r = await recibirWebhook(cuerpo, req.headers.get('Stripe-Signature'), dep);
  return new Response(JSON.stringify(r.cuerpo), { status: r.status, headers: { 'Content-Type': 'application/json' } });
});
