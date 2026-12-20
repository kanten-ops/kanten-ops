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
const tokenPlataforma = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({ sub: USER, role: 'authenticated', aal: 'aal2', aud: 'authenticated', ops_rol: 'superadmin', exp: ahora + 86400 })}.${'A'.repeat(43)}`;
const sesionPlataforma = { ...sesion, access_token: tokenPlataforma };
const perfil = (rol) => ({ usuario: USER, rol, mfa: true, tenant: { id: '11111111-1111-4111-8111-111111111111', nombre: 'Empresa de ensayo' }, sedes: [], trabajadores: [], modulos: [] });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

async function preparar(browser, { rol = 'admin_tenant', estado, ancho = 1100, alto = 900, rpc = {}, plataformaSinEmpresa = false }) {
  const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2 });
  await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), ['sb-127-auth-token', JSON.stringify(plataformaSinEmpresa ? sesionPlataforma : sesion)]);
  const peticiones = [];
  await ctx.route(`${SUPA}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const json = (status, cuerpo) => route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    // Usuario de plataforma sin empresa, como en el servicio real: mi_perfil responde 42501, mi_acceso solo «sin_rol».
    if (plataformaSinEmpresa && url.pathname.endsWith('/rpc/mi_perfil')) return json(403, { code: '42501', message: 'Sin permiso', details: null, hint: null });
    if (plataformaSinEmpresa && url.pathname.endsWith('/rpc/mi_acceso')) return json(200, { estado: 'sin_rol' });
    if (plataformaSinEmpresa && url.pathname.endsWith('/rpc/plataforma_perfil')) return json(200, { usuario: USER });
    if (url.pathname.endsWith('/rpc/mi_perfil')) return json(200, perfil(rol));
    const nombreRpc = url.pathname.split('/rpc/')[1];
    if (nombreRpc && nombreRpc in rpc) { peticiones.push({ ruta: nombreRpc, ...JSON.parse(req.postData() ?? '{}') }); return json(200, rpc[nombreRpc]); }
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
  suscripcion: { estado: 'active', plan: 'profesional', modalidad: 'mensual', origen: 'suscripcion', trabajadores: 7, complementos: [], modulos: ['ausencias', 'cuadrantes'], total_mensual_centimos: 2900, moneda: 'eur', periodo_inicio: '2026-12-17T00:00:00Z', periodo_fin: '2027-01-17T00:00:00Z', cancelar_al_final: false, permanencia_hasta: null },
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
    ok((await pagina.getByTestId('permanencia-plan').count()) === 0, 'Profesional mensual no avisa de permanencia (D-119: no hay permanencia)');
    await pagina.locator('input[name=modalidad][value=anual]').check();
    ok(euros(await total()) === '290,00€', `anual: 10 meses por 12, mínimo 290 € (${await total()})`);
    ok((await pagina.getByTestId('permanencia-plan').count()) === 0, 'la anual no lleva permanencia');
    ok((await pagina.getByText(/contrato mínimo/i).count()) === 0, 'la pantalla de pedido no habla de contrato mínimo');
    await pagina.locator('input[name=plan][value=completo]').check();
    ok((await pagina.locator('input[name=modalidad][value=mensual]').count()) === 1, 'Completo ya ofrece la modalidad mensual');
    await pagina.locator('input[name=modalidad][value=mensual]').check();
    ok(euros(await total()) === '29,00€', `Completo mensual con 5 trabajadores: 5 × 5,20 € = 26 € sube al mínimo de 29 € (${await total()})`);
    ok((await pagina.getByTestId('permanencia-plan').count()) === 0, 'Completo mensual tampoco avisa de permanencia (D-119)');
    await pagina.locator('input[name=modalidad][value=anual]').check();
    ok(euros(await total()) === '290,00€', `Completo anual con 5 trabajadores: 5 × 52 € = 260 € por debajo del mínimo (${await total()})`);
    await pagina.locator('input[name=modalidad][value=trienal]').check();
    ok(euros(await total()) === '783,00€', `trienal: mínimo 29 € × 27 = 783 € (${await total()})`);
    await pagina.getByLabel(/Instalación/).selectOption('guiada');
    ok((await pagina.getByTestId('unico').count()) === 0, 'con el pago trienal la instalación guiada va incluida: sin cobro único');
    ok(/incluida con el pago trienal/.test(await pagina.getByTestId('instalacion-incluida').innerText()), 'y el resumen dice «incluida con el pago trienal» con su valor');
    await pagina.getByLabel(/Instalación/).selectOption('completa');
    ok((await pagina.getByTestId('unico').count()) === 0 && /399/.test(await pagina.getByTestId('instalacion-incluida').innerText()), 'la completa también va incluida con el trienal (valor 399 €)');
    await pagina.locator('input[name=modalidad][value=anual]').check();
    ok(euros(await pagina.getByTestId('unico').innerText()) === '399,00€', 'con el pago anual la completa se cobra (399 € de cobro único)');
    await pagina.getByLabel(/Instalación/).selectOption('guiada');
    ok((await pagina.getByTestId('unico').count()) === 0 && /incluida con el pago anual/.test(await pagina.getByTestId('instalacion-incluida').innerText()), 'y la guiada va incluida con el pago anual');
    await pagina.locator('input[name=modalidad][value=trienal]').check();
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
    ok((await pagina.getByText('Permanencia hasta').count()) === 0, 'la suscripción mensual no muestra permanencia');
    ok(/Sin permanencia/.test(await pagina.getByTestId('sin-permanencia').innerText()), 'y dice que no hay permanencia');
    ok((await pagina.getByRole('button', { name: 'Cancelar al final del periodo' }).isEnabled()), 'la persona administradora puede cancelar al final del periodo sin bloqueo');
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
  // 3e. Baja programada con cancel_at: la pantalla la refleja con su fecha y ofrece reanudar.
  {
    const programada = { ...profesional, suscripcion: { ...profesional.suscripcion, cancelar_al_final: true, cancela_en: '2027-06-17T00:00:00Z' } };
    const { ctx, pagina } = await preparar(browser, { estado: programada });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByTestId('cancelacion-programada').waitFor({ timeout: 60000 });
    const t = await pagina.getByTestId('cancelacion-programada').innerText();
    ok(/Cancelación programada el/.test(t) && /2027/.test(t) && !/permanencia/.test(t), `la cancelación programada se ve con su fecha y sin hablar de permanencia: ${t.slice(0, 80)}`);
    ok((await pagina.getByRole('button', { name: 'Mantener la suscripción' }).count()) === 1, 'y se ofrece reanudar');
    await pagina.screenshot({ path: `${SALIDA}/3e-cancelacion-programada.png`, fullPage: true });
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
  // 6. Plan Gratis con protecciones: durmiente, lista de espera, prueba y cupo del asistente agotado.
  {
    const casos = [
      ['durmiente', { estado_gratis: 'durmiente', dias_inactividad: 60, dias_sin_actividad: 75 }, 'gratis-durmiente'],
      ['lista-espera', { estado_gratis: 'lista_espera', dias_inactividad: 60, dias_sin_actividad: 1 }, 'gratis-lista-espera'],
      ['prueba', { estado_gratis: 'prueba', prueba_hasta: '2027-01-16T00:00:00Z', dias_inactividad: 60, dias_sin_actividad: 1 }, 'gratis-prueba'],
    ];
    for (const [nombre, extra, id] of casos) {
      const { ctx, pagina } = await preparar(browser, { estado: { ...base, ...extra } });
      await pagina.goto(`${APP}/facturacion`);
      await pagina.getByTestId(id).waitFor({ timeout: 60000 });
      ok(true, `Gratis ${nombre}: la pantalla de facturación lo explica`);
      await pagina.screenshot({ path: `${SALIDA}/6-gratis-${nombre}.png`, fullPage: true });
      await ctx.close();
    }
    const cupo = { ...base, estado_gratis: 'activa', dias_inactividad: 60, dias_sin_actividad: 40, cupo_asistente: { ok: false, aplica: true, usadas: 25, limite: 25, por_trabajador: 5, mensaje: 'agotado' } };
    const { ctx, pagina } = await preparar(browser, { estado: cupo, ancho: 390, alto: 844 });
    await pagina.goto(`${APP}/facturacion`);
    await pagina.getByTestId('m-asistente').waitFor({ timeout: 60000 });
    ok(/25 de 25/.test(await pagina.getByTestId('m-asistente').innerText()) && (await pagina.getByText('Has agotado las preguntas al asistente').count()) === 1, 'el cupo del asistente agotado se ve con su aviso (5 por trabajador y mes)');
    ok((await pagina.getByTestId('gratis-inactividad').count()) === 1, 'y la inactividad avisa cuando se acerca el límite');
    ok(!(await pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'a 390 px no hay desbordamiento horizontal');
    await pagina.screenshot({ path: `${SALIDA}/6-gratis-cupo-movil.png`, fullPage: true });
    await ctx.close();
  }
  // 7. Tarjeta de conversión en la consola del administrador con plan Gratis.
  {
    const { ctx, pagina } = await preparar(browser, { estado: base, ancho: 1100, alto: 800 });
    await pagina.goto(`${APP}/consola/planificacion`);
    await pagina.getByTestId('tarjeta-planes').waitFor({ timeout: 90000 });
    const t = await pagina.getByTestId('tarjeta-planes').innerText();
    ok(/Profesional/.test(t) && /Completo/.test(t) && /Rondas de vigilancia/.test(t) && /Ausencias y saldos/.test(t), 'la tarjeta muestra lo bloqueado de Profesional y Completo');
    ok(/registro de jornada y su exportación siguen disponibles/.test(t), 'y aclara que el registro de jornada y su exportación no se limitan');
    ok((await pagina.getByRole('link', { name: 'Cambiar de plan' }).count()) === 1, 'con el botón que lleva a Facturación');
    await pagina.screenshot({ path: `${SALIDA}/7-tarjeta-planes-escritorio.png` });
    await ctx.close();
    const m = await preparar(browser, { estado: { ...base, plan: 'profesional' }, ancho: 390, alto: 844 });
    await m.pagina.goto(`${APP}/consola/planificacion`);
    await m.pagina.getByTestId('tarjeta-planes').waitFor({ timeout: 90000 });
    ok(!/Ausencias y saldos/.test(await m.pagina.getByTestId('tarjeta-planes').innerText()), 'con Profesional solo se enseña lo de Completo');
    ok(!(await m.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'la tarjeta no desborda a 390 px');
    await m.pagina.screenshot({ path: `${SALIDA}/7-tarjeta-planes-movil.png` });
    await m.ctx.close();
  }
  // 8. Panel de plataforma del plan Gratis (solo superadministrador).
  {
    const panel = {
      politica: { dias_inactividad: 60, dias_aviso: 14, limite_empresas: 200, modo_limite: 'lista_espera', prueba_dias: 30, preguntas_ia_trabajador_mes: 5, exigir_identificador_fiscal: true, alerta_db_pct: 70, alerta_gratis_pct: 80, db_incluida_mb: 8192, coste_db_gb_mes_eur: 0.115, coste_almacen_gb_mes_eur: 0.021, actualizado_por: null, actualizado_en: '2026-12-17T00:00:00Z' },
      resumen: { activas: 164, prueba: 3, durmientes: 41, lista_espera: 2, de_pago: 27, limite: 200 },
      conversion: [{ mes: '2026-10', altas_gratis: 31, convertidas: 4 }, { mes: '2026-11', altas_gratis: 44, convertidas: 7 }],
      base: { bytes: 6000000000, incluidos: 8589934592, pct: 69.8, medido_el: '2026-12-17' },
      empresas: [
        { tenant_id: 'a', nombre: 'Limpiezas Ejemplo SL', plan: 'gratis', estado_gratis: 'activa', motivo: null, estado_desde: '2026-10-01', ultima_actividad: '2026-12-16T00:00:00Z', trabajadores: 5, bytes_aprox: 52428800, fotos_bytes: 31457280, coste_estimado_eur_mes: 0.0116 },
        { tenant_id: 'b', nombre: 'Mantenimientos Prueba', plan: 'gratis', estado_gratis: 'durmiente', motivo: 'inactividad', estado_desde: '2026-11-01', ultima_actividad: '2026-09-02T00:00:00Z', trabajadores: 2, bytes_aprox: 9437184, fotos_bytes: 0, coste_estimado_eur_mes: 0.001 },
      ],
      alertas: [{ id: '00000000-0000-4000-8000-000000000001', tipo: 'gratis_limite', creada_en: '2026-12-16T00:00:00Z', detalle: { activas: 164, limite: 200, pct: 82, umbral_pct: 80 } }],
    };
    const { ctx, pagina, peticiones } = await preparar(browser, { rol: 'superadmin', estado: base, rpc: { plataforma_gratis_panel: panel, plataforma_gratis_politica_guardar: panel.politica, plataforma_alerta_atender: true } });
    await pagina.goto(`${APP}/plataforma/gratis`);
    await pagina.getByTestId('resumen-gratis').waitFor({ timeout: 90000 });
    ok((await pagina.getByTestId('n-activas').innerText()) === '164' && (await pagina.getByTestId('n-durmientes').innerText()) === '41', 'el panel muestra empresas activas y durmientes');
    ok((await pagina.getByTestId('tabla-conversion').innerText()).includes('2026-11'), 'y la conversión por mes');
    ok((await pagina.getByTestId('tabla-empresas').innerText()).includes('Limpiezas Ejemplo SL'), 'y el tamaño y coste estimado por empresa');
    ok((await pagina.getByTestId('alertas').innerText()).includes('82 %'), 'y la alerta de empresas Gratis');
    await pagina.screenshot({ path: `${SALIDA}/8-panel-plataforma-escritorio.png`, fullPage: true });
    await pagina.getByLabel('Límite de empresas Gratis activas').fill('250');
    await pagina.getByRole('button', { name: 'Guardar política' }).evaluate((b) => b.click());
    await pagina.getByText('Política guardada').waitFor({ timeout: 30000 });
    const g = peticiones.find((x) => x.ruta === 'plataforma_gratis_politica_guardar');
    ok(g && g.p.limite_empresas === 250, 'guardar la política envía el nuevo límite');
    await pagina.getByRole('button', { name: 'Marcar como atendida' }).evaluate((b) => b.click());
    await new Promise((r) => setTimeout(r, 500));
    ok(peticiones.some((x) => x.ruta === 'plataforma_alerta_atender'), 'atender una alerta llama a la función de plataforma');
    await ctx.close();
    const m = await preparar(browser, { rol: 'superadmin', estado: base, ancho: 390, alto: 844, rpc: { plataforma_gratis_panel: panel } });
    await m.pagina.goto(`${APP}/plataforma/gratis`);
    await m.pagina.getByTestId('resumen-gratis').waitFor({ timeout: 90000 });
    ok(!(await m.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'el panel no desborda a 390 px');
    await m.pagina.screenshot({ path: `${SALIDA}/8-panel-plataforma-movil.png`, fullPage: true });
    await m.ctx.close();
  }
  // 9. Superadministrador de plataforma SIN empresa abre /plataforma/gratis con sesión aal2: no se cae (defecto hallado en vivo).
  {
    const panel = { politica: { dias_inactividad: 60, dias_aviso: 14, limite_empresas: 200, modo_limite: 'lista_espera', prueba_dias: 30, preguntas_ia_trabajador_mes: 5, exigir_identificador_fiscal: true, alerta_db_pct: 70, alerta_gratis_pct: 80, db_incluida_mb: 8192, coste_db_gb_mes_eur: 0.115, coste_almacen_gb_mes_eur: 0.021 },
      resumen: { activas: 1, prueba: 0, durmientes: 0, lista_espera: 0, de_pago: 0, limite: 200 }, conversion: [], base: { bytes: 1, incluidos: 8589934592, pct: 0, medido_el: null }, empresas: [], alertas: [] };
    const { ctx, pagina } = await preparar(browser, { rol: 'superadmin', estado: base, plataformaSinEmpresa: true, rpc: { plataforma_gratis_panel: panel } });
    const errores = [];
    pagina.on('pageerror', (e) => errores.push(e.message));
    await pagina.goto(`${APP}/plataforma/gratis`);
    await pagina.getByTestId('resumen-gratis').waitFor({ timeout: 90000 });
    ok(errores.length === 0, `sin errores de página para un usuario de plataforma sin empresa (${errores.join('; ')})`);
    ok((await pagina.getByText("Cannot read properties of undefined").count()) === 0, 'y sin el error «reading dispositivo»');
    await pagina.screenshot({ path: `${SALIDA}/9-plataforma-sin-empresa.png`, fullPage: true });
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(fallos === 0 ? 'Facturación UI: todas las comprobaciones pasan.' : `Facturación UI: ${fallos} fallan.`);
process.exit(fallos === 0 ? 0 : 1);
