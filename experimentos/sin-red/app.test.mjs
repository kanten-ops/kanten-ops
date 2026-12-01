// Paso 2 de las apps nativas: la cola de la app (src/cola) dentro de la exportación estática que
// empaqueta Capacitor (out-app), en Chromium de escritorio con Playwright, contra el servidor de
// prueba de este experimento. Necesita `npm run build:app` en la raíz antes. Lo que exige un iPhone
// o un Android reales (WKWebView, WebView de Android, reinicio del teléfono) NO se prueba aquí.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { crearServidor } from './servidor.mjs';

const RAIZ_APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'out-app');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };

function servirApp() {
  return http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(RAIZ_APP, path.normalize(p));
    if (!f.startsWith(RAIZ_APP) || !existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] ?? 'application/octet-stream' }).end(await readFile(f));
  });
}

const escuchar = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)));
const cerrar = (s) => { s.closeAllConnections?.(); return new Promise((r) => s.close(r)); };
const lanzar = (dir) => chromium.launchPersistentContext(dir, { headless: true, args: ['--no-sandbox'] });
const contadores = (page) => page.getByTestId('contadores-cola');

async function banco(opciones, cuerpo) {
  const contextos = [];
  const ingesta = crearServidor(opciones);
  const app = servirApp();
  const urlIngesta = await escuchar(ingesta.server);
  const urlApp = await escuchar(app);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kanten-paso2-'));
  const abrir = async () => { const c = await lanzar(dir); contextos.push(c); return c; };
  try { await cuerpo({ urlIngesta, urlApp, abrir, stats: ingesta.stats }); } finally {
    for (const c of contextos) await c.close().catch(() => {});
    await cerrar(ingesta.server); await cerrar(app); await rm(dir, { recursive: true, force: true });
  }
}

const hayApp = existsSync(path.join(RAIZ_APP, 'index.html'));

test('la app guarda 50 eventos sin red, los conserva al recargar y al cerrar, y los sube sin pérdidas ni duplicados', { skip: !hayApp && 'falta out-app: ejecute npm run build:app en la raíz' }, async () => {
  await banco({}, async ({ urlIngesta, urlApp, abrir, stats }) => {
    let ctx = await abrir();
    await ctx.route(`${urlIngesta}/**`, (r) => r.abort('internetdisconnected')); // sin red hacia el servidor
    let page = await ctx.newPage();
    await page.goto(urlApp);
    await page.getByText('Pendientes: 0').waitFor();
    await page.getByLabel(/Dirección del servidor de prueba/).fill(`${urlIngesta}/ingerir`);
    await page.getByLabel(/Dirección del servidor de prueba/).blur();
    await page.getByRole('button', { name: 'Guardar 50 eventos de prueba' }).click();
    await contadores(page).getByText('Pendientes: 50').waitFor();
    assert.match(await page.getByTestId('recibo-cola').innerText(), /Recibo · [A-HJ-NP-Z2-9]{2}-[A-HJ-NP-Z2-9]{4}\s+Guardado en tu móvil, pendiente de envío/);

    await page.reload();
    await contadores(page).getByText('Pendientes: 50').waitFor();
    await ctx.close();
    ctx = await abrir();
    await ctx.route(`${urlIngesta}/**`, (r) => r.abort('internetdisconnected'));
    page = await ctx.newPage();
    await page.goto(urlApp);
    await contadores(page).getByText('Pendientes: 50').waitFor();
    assert.equal(stats.unicos, 0, 'nada llegó al servidor sin red');

    // Lo guardado no está en claro en IndexedDB.
    const crudo = await page.evaluate(() => new Promise((ok, mal) => {
      const r = indexedDB.open('kanten-cola');
      r.onerror = () => mal(r.error);
      r.onsuccess = () => { const q = r.result.transaction('documentos').objectStore('documentos').getAll(); q.onsuccess = () => ok(JSON.stringify(q.result.filter((d) => d.coleccion === 'cola_eventos'))); };
    }));
    assert.ok(crudo.includes('"estado":"pendiente"'));
    assert.ok(!crudo.includes('declared_metodo') && !crudo.includes('worker_ref'), 'el contenido del evento va cifrado');

    await ctx.unroute(`${urlIngesta}/**`);
    await page.getByRole('button', { name: 'Enviar ahora' }).click();
    await contadores(page).getByText('Enviados: 50').waitFor();
    await contadores(page).getByText('Pendientes: 0').waitFor();
    assert.equal(stats.unicos, 50);
    assert.equal(stats.duplicados, 0);
    assert.match(await page.getByTestId('recibo-cola').innerText(), /Guardado en tu móvil, enviado a las \d\d:\d\d/);
    await ctx.close();
  });
});

test('la app con un 35 % de respuestas perdidas termina con 50 eventos distintos en el servidor', { skip: !hayApp && 'falta out-app' }, async () => {
  await banco({ perdidaDeRespuesta: 0.35, semilla: 11 }, async ({ urlIngesta, urlApp, abrir, stats }) => {
    const ctx = await abrir();
    const page = await ctx.newPage();
    await page.goto(urlApp);
    await page.getByText('Pendientes: 0').waitFor();
    await page.getByLabel(/Dirección del servidor de prueba/).fill(`${urlIngesta}/ingerir`);
    await page.getByLabel(/Dirección del servidor de prueba/).blur();
    await page.getByRole('button', { name: 'Guardar 50 eventos de prueba' }).click();
    for (let i = 0; i < 200; i++) {
      if (await contadores(page).getByText('Enviados: 50').isVisible()) break;
      await page.getByRole('button', { name: 'Enviar ahora' }).click();
      await page.waitForTimeout(50);
    }
    await contadores(page).getByText('Enviados: 50').waitFor();
    assert.equal(stats.unicos, 50);
    assert.ok(stats.duplicados > 0, 'hubo reenvíos reconocidos como duplicados');
    await ctx.close();
  });
});
