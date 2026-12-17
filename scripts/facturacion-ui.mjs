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
  const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2 });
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
    if (url.pathname.endsWith('/functions/v1/cobro/cambiar')) { peticiones.push({ ruta: 'cambiar', ...JSON.parse(req.postData() ?? '{}') }); return json(200, { ok: true, aviso: 'El cambio se aplica en cuanto Stripe confirme la suscripción.' }); }
    if (url.pathname.endsWith('/functions/v1/cobro/cancelar')) { peticiones.push({ ruta: 'cancelar', ...JSON.parse(req.postData() ?? '{}') }); return json(200, { ok: true, fin: '2027-02-01T00:00:00Z', aviso: 'La suscripción termina en esa fecha y la empresa pasa al plan Gratis. Lo ya guardado no se borra.' }); }
    if (url.pathname.endsWith('/functions/v1/cobro/sincronizar')) { peticiones.push({ ruta: 'sincronizar' }); return json(200, { sincronizado: true, trabajadores: 7 }); }
    return json(404, {});
  });
  const pagina = await ctx.newPage();
  if (process.env.DEPURAR) { pagina.on('console', (m) => console.log('console:', m.text().slice(0, 200))); pagina.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300))); pagina.on('request', (r) => r.url().startsWith(SUPA) && console.log('req', r.method(), r.url())); }
  return { ctx, pagina, peticiones };
}

const base = {
  tenant_id: 'x', mercado: 'es_europa', plan: 'gratis', plan_fuente: 'gratis', modalidad: null, trabajadores_activos: 5, centros: 1, tope_trabajadores: 5, max_centros: 1,
  suscripcion: null, tiene_cliente: false, ultima_sesion: null, asientos_pendientes: false, modulos_activos: ['asistente_ia', 'base_conocimiento', 'metodos_fichaje'], cobro_configurado: true,
};
const profesional = {
  ...base, plan: 'profesional', plan_fuente: 'suscripcion', modalidad: 'mensual', trabajadores_activos: 7, centros: 3, tope_trabajadores: null, max_centros: null, tiene_cliente: true,
  modulos_activos: ['asistente_ia', 'ausencias', 'base_conocimiento', 'cuadrantes', 'metodos_fichaje'],
  suscripcion: { estado: 'active', plan: 'profesional', modalidad: 'mensual', origen: 'suscripcion', trabajadores: 7, complementos: [], modulos: ['ausencias', 'cuadrantes'], total_mensual_centimos: 2900, moneda: 'eur', periodo_inicio: '2026-12-17T00:00:00Z', periodo_fin: '2027-01-17T00:00:00Z', cancelar_al_final: false, permanencia_hasta: '2027-06-17T00:00:00Z' },
};
const euros = (t) => t.replace(/\s/g, '').replace(' ', '');

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
try {
  // 1. Plan Gratis en el límite: medidores, aviso y configurador con total calculado.
  {
    const { ctx, pagina, peticiones } = await preparar(browser, { estado: base });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByTestId('plan-actual').waitFor({ timeout: 90000 });
    ok((await pagina.getByTestId('plan-actual').innerText()) === 'Gratis', 'el plan actual es Gratis');
    ok(/5 de 5/.test(await pagina.getByTestId('m-trabajadores').innerText()) && /1 de 1/.test(await pagina.getByTestId('m-centros').innerText()), 'los medidores muestran 5 de 5 trabajadores y 1 de 1 centro');
    ok((await pagina.getByText('Has llegado al límite del plan Gratis').count()) === 1, 'avisa del límite y de pasar a un plan de pago');
    await pagina.locator('input[name=plan][value=profesional]').check();
    await pagina.locator('input[name=modalidad][value=mensual]').check();
    const total = () => pagina.getByTestId('total').innerText();
    ok(euros(await total()) === '29,00€', `con 5 trabajadores en Profesional mensual se aplica la mínima de 29 € (${await total()})`);
    ok(/Contrato mínimo de 6 meses/.test(await pagina.getByTestId('permanencia-plan').innerText()), 'Profesional mensual avisa de 6 meses de permanencia');
    await pagina.locator('input[name=modalidad][value=anual]').check();
    ok(euros(await total()) === '290,00€', `anual: 10 meses por 12, mínimo 290 € (${await total()})`);
    ok((await pagina.getByTestId('permanencia-plan').count()) === 0, 'la anual no lleva permanencia');
    await pagina.locator('input[name=plan][value=completo]').check();
    ok((await pagina.locator('input[name=modalidad][value=mensual]').count()) === 1, 'Completo ya ofrece la modalidad mensual');
    await pagina.locator('input[name=modalidad][value=mensual]').check();
    ok(euros(await total()) === '29,00€', `Completo mensual con 5 trabajadores: 5 × 5,20 € = 26 € sube al mínimo de 29 € (${await total()})`);
    ok(/Contrato mínimo de 12 meses/.test(await pagina.getByTestId('permanencia-plan').innerText()), 'Completo mensual avisa de 12 meses de permanencia');
    await pagina.locator('input[name=modalidad][value=anual]').check();
    ok(euros(await total()) === '290,00€', `Completo anual con 5 trabajadores: 5 × 52 € = 260 € por debajo del mínimo (${await total()})`);
    await pagina.locator('input[name=modalidad][value=trienal]').check();
    ok(euros(await total()) === '783,00€', `trienal: mínimo 29 € × 27 = 783 € (${await total()})`);
    await pagina.getByLabel(/Instalación/).selectOption('guiada');
    ok(euros(await pagina.getByTestId('unico').innerText()) === '149,00€', 'la instalación guiada suma 149 € de cobro único');
    await pagina.getByLabel(/API con claves y webhooks/).check();
    ok(euros(await total()) === '1215,00€', `con el complemento de la API el total sube: 5 × 140,40 € + 19 € × 27 (${await total()})`);
    await pagina.screenshot({ path: `${SALIDA}/1-gratis-escritorio.png`, fullPage: true });
    await pagina.getByRole('button', { name: 'Contratar' }).click();
    await pagina.waitForURL(/facturacion\/resultado/, { timeout: 30000 });
    const p = peticiones.find((x) => x.plan);
    ok(p && p.plan === 'completo' && p.modalidad === 'trienal' && p.instalacion === 'guiada' && JSON.stringify(p.complementos) === JSON.stringify(['api_webhooks']) && !('trabajadores' in p),
      `«Contratar» envía plan, modalidad, instalación y complementos, sin trabajadores: ${JSON.stringify(p)}`);
    await ctx.close();
  }
  // 1b. El mismo recorrido en móvil.
  {
    const { ctx, pagina } = await preparar(browser, { estado: base, ancho: 390, alto: 844 });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByTestId('plan-actual').waitFor({ timeout: 90000 });
    await pagina.locator('input[name=plan][value=profesional]').check();
    ok(!(await pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'a 390 px de ancho no hay desbordamiento horizontal en el configurador');
    await pagina.screenshot({ path: `${SALIDA}/1b-gratis-movil.png`, fullPage: true });
    await ctx.close();
  }
  // 2. Página de vuelta: pasa de «confirmando» a «activada».
  {
    let n = 0;
    const { ctx, pagina } = await preparar(browser, { estado: () => (++n >= 3 ? profesional : { ...base, tiene_cliente: true }) });
    await pagina.goto(`${APP}/facturacion/resultado?session_id=cs_test_demo`);
    await pagina.getByText('Suscripción activada').waitFor({ timeout: 60000 });
    ok(true, 'la página de vuelta consulta hasta ver la suscripción activa');
    ok((await pagina.getByTestId('plan').innerText()) === 'Profesional' && (await pagina.getByTestId('trabajadores').innerText()) === '7', 'y muestra plan y trabajadores');
    await pagina.screenshot({ path: `${SALIDA}/2-resultado-activa.png`, fullPage: true });
    await ctx.close();
  }
  // 3. Con suscripción mensual: plan actual, próxima factura, cambio de plan y cancelación.
  {
    const { ctx, pagina, peticiones } = await preparar(browser, { estado: profesional });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByTestId('estado').waitFor({ timeout: 60000 });
    ok((await pagina.getByTestId('estado').innerText()) === 'Activa' && (await pagina.getByTestId('plan-actual').innerText()) === 'Profesional', 'el plan actual muestra Profesional y su estado');
    ok(/7/.test(await pagina.getByTestId('m-trabajadores').innerText()) && !/7 de \d/.test(await pagina.getByTestId('m-trabajadores').innerText()), 'los trabajadores activos (7) sin tope');
    ok(euros(await pagina.getByTestId('proxima-factura').innerText()) === '29,00€', `la próxima factura estimada es la mínima de 29 € (7 × 3,20 € = 22,40 €): ${await pagina.getByTestId('proxima-factura').innerText()}`);
    ok((await pagina.getByText('Permanencia hasta').count()) === 1, 'muestra la permanencia de la modalidad mensual');
    ok((await pagina.getByLabel(/^Instalación/).count()) === 0, 'cambiar de plan no ofrece instalación');
    await pagina.screenshot({ path: `${SALIDA}/3-suscripcion-escritorio.png`, fullPage: true });
    await pagina.locator('input[name=plan][value=completo]').check();
    await pagina.locator('input[name=modalidad][value=anual]').check();
    await pagina.getByRole('button', { name: 'Cambiar de plan' }).click();
    await pagina.getByText('El cambio se aplica en cuanto Stripe confirme').first().waitFor({ timeout: 30000 });
    const c = peticiones.find((x) => x.ruta === 'cambiar');
    ok(c && c.plan === 'completo' && c.modalidad === 'anual', `«Cambiar de plan» envía el plan y la modalidad nuevos: ${JSON.stringify(c)}`);
    pagina.once('dialog', (d) => d.accept());
    await pagina.getByRole('button', { name: 'Cancelar al final del periodo' }).click();
    await pagina.getByText('La suscripción termina en esa fecha').waitFor({ timeout: 30000 });
    ok(peticiones.some((x) => x.ruta === 'cancelar' && x.reanudar === false), 'cancelar al final del periodo llama a la función de cancelación');
    await pagina.getByRole('button', { name: /Facturas y método de pago/ }).click();
    await pagina.waitForURL(/desde_portal=1/, { timeout: 30000 });
    ok(true, 'el botón del portal abre la sesión del portal de cliente');
    await ctx.close();
  }
  {
    const { ctx, pagina } = await preparar(browser, { estado: profesional, ancho: 390, alto: 844 });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByTestId('estado').waitFor({ timeout: 60000 });
    ok(!(await pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'a 390 px de ancho no hay desbordamiento horizontal con suscripción');
    await pagina.screenshot({ path: `${SALIDA}/3b-suscripcion-movil.png`, fullPage: true });
    await ctx.close();
  }
  // 3c. Asientos pendientes: al abrir la pantalla se sincroniza.
  {
    const { ctx, pagina, peticiones } = await preparar(browser, { estado: { ...profesional, asientos_pendientes: true } });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByTestId('estado').waitFor({ timeout: 60000 });
    ok(peticiones.some((x) => x.ruta === 'sincronizar'), 'con asientos pendientes, abrir la pantalla lanza la sincronización');
    await ctx.close();
  }
  // 3d. Contrato trienal prepagado: pagado hasta, sin cambio de plan.
  {
    const trienal = { ...profesional, modalidad: 'trienal', tope_trabajadores: 7, suscripcion: { ...profesional.suscripcion, origen: 'prepago', modalidad: 'trienal', periodo_fin: '2029-12-17T00:00:00Z', permanencia_hasta: null } };
    const { ctx, pagina } = await preparar(browser, { estado: trienal });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByTestId('pagado-hasta').waitFor({ timeout: 60000 });
    ok((await pagina.getByText('Contrato prepagado').count()) === 1 && (await pagina.getByRole('button', { name: 'Cambiar de plan' }).count()) === 0, 'un prepago muestra «pagado hasta» y no ofrece cambiar de plan');
    await pagina.screenshot({ path: `${SALIDA}/3d-prepago-escritorio.png`, fullPage: true });
    await ctx.close();
  }
  // 4. Cancelación del pago y cobro sin configurar.
  {
    const { ctx, pagina } = await preparar(browser, { estado: { ...base, cobro_configurado: false } });
    await pagina.goto(`${APP}/facturacion?cancelado=1`);
    await pagina.getByText('Has cancelado el pago').waitFor({ timeout: 60000 });
    ok((await pagina.getByText('Cobro sin configurar').count()) === 1, 'avisa de la cancelación y de que el cobro no está configurado');
    await ctx.close();
  }
  // 4b. Mercado sin tarifas (Colombia): no se puede contratar.
  {
    const { ctx, pagina } = await preparar(browser, { estado: { ...base, mercado: 'colombia' } });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByText('Tu región todavía no tiene tarifas publicadas').waitFor({ timeout: 60000 });
    ok((await pagina.getByRole('button', { name: 'Contratar' }).count()) === 0, 'un mercado sin lista de precios no ofrece contratar');
    await ctx.close();
  }
  // 5. Quien no es administrador.
  {
    const { ctx, pagina } = await preparar(browser, { rol: 'supervisor', estado: base });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByText('Solo el administrador de la empresa gestiona la facturación').waitFor({ timeout: 60000 });
    ok((await pagina.getByRole('button', { name: 'Contratar' }).count()) === 0, 'un supervisor no ve el configurador');
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(fallos === 0 ? 'Facturación UI: todas las comprobaciones pasan.' : `Facturación UI: ${fallos} fallan.`);
process.exit(fallos === 0 ? 0 : 1);
