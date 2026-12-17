#!/usr/bin/env node
// Recorrido de navegador de las pantallas de facturación con Chromium (Playwright). NO usa Supabase
// ni Stripe: intercepta las llamadas del navegador (perfil de la sesión y funciones de cobro) con
// respuestas simuladas, de modo que prueba las pantallas y su cálculo, no el servidor.
// Requiere un servidor de Next en marcha (por defecto http://localhost:3100, el de desarrollo, con
// NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321). Uso: node scripts/facturacion-ui.mjs [carpeta-capturas]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');

const APP = process.env.APP_URL ?? 'http://localhost:3100';
const SUPA = process.env.SUPA_URL ?? 'http://127.0.0.1:54321';
const SALIDA = process.argv[2] ?? '/tmp/facturacion-capturas';
mkdirSync(SALIDA, { recursive: true });
let fallos = 0;
const ok = (c, m) => { console.log(`${c ? 'ok' : 'FALLO'} - ${m}`); if (!c) fallos++; };

const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ahora = Math.floor(Date.now() / 1000);
const USER = '22222222-2222-4222-8222-222222222222';
const token = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({ sub: USER, role: 'authenticated', aal: 'aal2', aud: 'authenticated', exp: ahora + 86400 })}.${'A'.repeat(43)}`;
const sesion = { access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: ahora + 86400, user: { id: USER, aud: 'authenticated', email: 'admin@prueba.invalid', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } };
const perfil = (rol) => ({ usuario: USER, rol, mfa: true, tenant: { id: '11111111-1111-4111-8111-111111111111', nombre: 'Empresa de ensayo' }, sedes: [], trabajadores: [], modulos: [] });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

async function preparar(browser, { rol = 'admin_tenant', estado, ancho = 1100, alto = 900 }) {
  const ctx = await browser.newContext({ viewport: { width: ancho, height: alto } });
  await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), ['sb-127-auth-token', JSON.stringify(sesion)]);
  const peticiones = [];
  await ctx.route(`${SUPA}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const json = (status, cuerpo) => route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    if (url.pathname.endsWith('/rpc/mi_perfil')) return json(200, perfil(rol));
    if (url.pathname.endsWith('/rpc/verificar_mi_cadena')) return json(200, { ok: true });
    if (url.pathname.endsWith('/functions/v1/cobro/estado')) return json(200, typeof estado === 'function' ? estado() : estado);
    if (url.pathname.endsWith('/functions/v1/cobro/checkout')) {
      peticiones.push(JSON.parse(req.postData() ?? '{}'));
      return json(200, { url: `${APP}/facturacion/resultado?session_id=cs_test_demo`, session_id: 'cs_test_demo' });
    }
    if (url.pathname.endsWith('/functions/v1/cobro/portal')) return json(200, { url: `${APP}/facturacion?desde_portal=1` });
    return json(404, {});
  });
  const pagina = await ctx.newPage();
  if (process.env.DEPURAR) { pagina.on('console', (m) => console.log('console:', m.text().slice(0, 200))); pagina.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300))); pagina.on('request', (r) => r.url().startsWith(SUPA) && console.log('req', r.method(), r.url())); }
  return { ctx, pagina, peticiones };
}

const base = { tenant_id: 'x', tiene_cliente: false, ultima_sesion: null, modulos_activos: [], cobro_configurado: true };
const activa = { estado: 'active', plan: 'base', centros: 3, modulos: ['ausencias', 'cuadrantes'], total_mensual_centimos: 5100, moneda: 'eur', periodo_inicio: '2026-12-17T00:00:00Z', periodo_fin: '2027-01-17T00:00:00Z', cancelar_al_final: false };

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
try {
  // 1. Sin suscripción: configurador con total calculado.
  {
    const { ctx, pagina, peticiones } = await preparar(browser, { estado: { ...base, suscripcion: null } });
    await pagina.goto(`${APP}/facturacion`);
    if (process.env.DEPURAR) { await pagina.waitForTimeout(10000); console.log(pagina.url(), (await pagina.innerText('body')).slice(0, 400)); }
    await pagina.getByLabel('Centros de trabajo').waitFor({ timeout: 60000 });
    const total = () => pagina.getByTestId('total').innerText();
    ok((await total()).replace(/\s/g, '') === '49,00€', `con 1 centro el total sube a la facturación mínima (${await total()})`);
    await pagina.getByLabel('Centros de trabajo').fill('3');
    await pagina.getByLabel(/Cuadrantes de turnos/).check();
    await pagina.getByLabel(/Ausencias y saldos/).check();
    ok((await total()).replace(/\s/g, '') === '51,00€', `3 centros con cuadrantes y ausencias: ${await total()}`);
    ok((await pagina.getByText('Importe provisional de prueba').count()) >= 4, 'los módulos con importe provisional lo dicen');
    await pagina.screenshot({ path: `${SALIDA}/1-configurador.png`, fullPage: true });
    await pagina.getByLabel('Centros de trabajo').fill('0');
    ok(await pagina.getByRole('button', { name: 'Contratar' }).isDisabled(), 'con 0 centros no se puede contratar');
    await pagina.getByLabel('Centros de trabajo').fill('3');
    await pagina.getByRole('button', { name: 'Contratar' }).click();
    await pagina.waitForURL(/facturacion\/resultado/, { timeout: 30000 });
    ok(peticiones.length === 1 && peticiones[0].centros === 3 && JSON.stringify(peticiones[0].modulos) === JSON.stringify(['ausencias', 'cuadrantes']) && peticiones[0].plan === 'base',
      `«Contratar» envía plan, centros y módulos: ${JSON.stringify(peticiones[0])}`);
    await pagina.getByText('Estamos confirmando tu pago').waitFor({ timeout: 30000 });
    ok((await pagina.getByText('Estamos confirmando tu pago').count()) === 1, 'la página de vuelta dice que está confirmando mientras no haya suscripción');
    await ctx.close();
  }
  // 2. Página de vuelta: pasa de «confirmando» a «activada».
  {
    let n = 0;
    const { ctx, pagina } = await preparar(browser, { estado: () => ({ ...base, tiene_cliente: true, suscripcion: ++n >= 3 ? activa : null, modulos_activos: n >= 3 ? ['ausencias', 'cuadrantes'] : [] }) });
    await pagina.goto(`${APP}/facturacion/resultado?session_id=cs_test_demo`);
    await pagina.getByText('Suscripción activada').waitFor({ timeout: 60000 });
    ok(true, 'la página de vuelta consulta hasta ver la suscripción activa');
    ok((await pagina.getByTestId('centros').innerText()) === '3' && /Cuadrantes de turnos/.test(await pagina.getByTestId('modulos').innerText()), 'y muestra centros y módulos');
    await pagina.screenshot({ path: `${SALIDA}/2-resultado-activa.png`, fullPage: true });
    await ctx.close();
  }
  // 3. Con suscripción: vista de la suscripción y portal.
  {
    const { ctx, pagina } = await preparar(browser, { estado: { ...base, tiene_cliente: true, suscripcion: activa, modulos_activos: ['ausencias', 'cuadrantes'] }, ancho: 390, alto: 800 });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByTestId('estado').waitFor({ timeout: 60000 });
    ok((await pagina.getByTestId('estado').innerText()) === 'Activa', 'la vista de la suscripción muestra el estado');
    ok((await pagina.getByLabel('Centros de trabajo').count()) === 0, 'y no ofrece contratar de nuevo');
    const desborda = await pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    ok(!desborda, 'a 390 px de ancho no hay desbordamiento horizontal');
    await pagina.screenshot({ path: `${SALIDA}/3-suscripcion-movil.png`, fullPage: true });
    await pagina.getByRole('button', { name: /Gestionar facturación/ }).click();
    await pagina.waitForURL(/desde_portal=1/, { timeout: 30000 });
    ok(true, 'el botón del portal abre la sesión del portal de cliente');
    await ctx.close();
  }
  // 4. Cancelación del pago y cobro sin configurar.
  {
    const { ctx, pagina } = await preparar(browser, { estado: { ...base, suscripcion: null, cobro_configurado: false } });
    await pagina.goto(`${APP}/facturacion?cancelado=1`);
    await pagina.getByText('Has cancelado el pago').waitFor({ timeout: 60000 });
    ok((await pagina.getByText('Cobro sin configurar').count()) === 1, 'avisa de la cancelación y de que el cobro no está configurado');
    await ctx.close();
  }
  // 5. Quien no es administrador.
  {
    const { ctx, pagina } = await preparar(browser, { rol: 'supervisor', estado: { ...base, suscripcion: null } });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByText('Solo el administrador de la empresa gestiona la facturación').waitFor({ timeout: 60000 });
    ok((await pagina.getByLabel('Centros de trabajo').count()) === 0, 'un supervisor no ve el configurador');
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(fallos === 0 ? 'Facturación UI: todas las comprobaciones pasan.' : `Facturación UI: ${fallos} fallan.`);
process.exit(fallos === 0 ? 0 : 1);
