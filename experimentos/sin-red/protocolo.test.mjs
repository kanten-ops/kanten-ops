// Protocolo de la subetapa 1.4 que se puede ejecutar sin móviles: Chromium con Playwright.
// Lo que exige un iPhone o un Android reales (PWA instalada o no, reinicio del móvil, almacenamiento
// que borra el sistema) NO se prueba aquí y está en el README.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { crearServidor } from './servidor.mjs';

async function conServidor(opciones, cuerpo) {
  const { server, stats, vistos } = crearServidor(opciones);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kanten-1-4-'));
  try { await cuerpo({ base, stats, vistos, dir }); } finally {
    server.closeAllConnections?.(); await new Promise((r) => server.close(r)); await rm(dir, { recursive: true, force: true });
  }
}
const lanzar = (dir) => chromium.launchPersistentContext(dir, { headless: true, args: ['--no-sandbox'] });
const estado = (page) => page.evaluate(async () => { const m = await import('./cola.js'); return m.contar(m.abrir()); });
const crearN = (page, n) => page.evaluate(async (n) => { const m = await import('./cola.js'); const db = m.abrir(); const t = performance.now(); for (let i = 0; i < n; i++) await m.crear(db, m.eventoDePrueba(i)); return Math.round(performance.now() - t); }, n);
const subir = (page) => page.evaluate(async () => { const m = await import('./cola.js'); return m.subir(m.abrir()); });

test('50 eventos sin red sobreviven a recargar y a cerrar y reabrir el navegador, y suben sin pérdidas ni duplicados', async () => {
  await conServidor({}, async ({ base, stats, dir }) => {
    let ctx = await lanzar(dir);
    let page = await ctx.newPage();
    await page.goto(base);
    await ctx.setOffline(true);
    await crearN(page, 50);
    assert.deepEqual(await estado(page), { pendientes: 50, enviados: 0 });
    const intento = await subir(page);
    assert.equal(intento.enviados, 0, 'sin red no se envía nada');
    await ctx.setOffline(false);
    await page.reload();
    assert.deepEqual(await estado(page), { pendientes: 50, enviados: 0 }, 'recargar no pierde nada');
    await ctx.close();
    ctx = await lanzar(dir);
    page = await ctx.newPage();
    await page.goto(base);
    assert.deepEqual(await estado(page), { pendientes: 50, enviados: 0 }, 'cerrar y reabrir no pierde nada');
    const r = await subir(page);
    assert.equal(r.enviados, 50);
    assert.deepEqual(await estado(page), { pendientes: 0, enviados: 50 });
    assert.equal(stats.unicos, 50);
    assert.equal(stats.duplicados, 0);
    await ctx.close();
  });
});

test('con respuestas perdidas tras procesar, los reintentos no duplican ni pierden', async () => {
  await conServidor({ perdidaDeRespuesta: 0.35 }, async ({ base, stats, dir }) => {
    const ctx = await lanzar(dir);
    const page = await ctx.newPage();
    await page.goto(base);
    await crearN(page, 50);
    let rondas = 0;
    while ((await estado(page)).pendientes > 0 && rondas < 60) { await subir(page); rondas++; }
    assert.deepEqual(await estado(page), { pendientes: 0, enviados: 50 });
    assert.equal(stats.unicos, 50, 'el servidor tiene exactamente 50 eventos distintos');
    assert.ok(stats.respuestasPerdidas > 0, 'la prueba sí provocó pérdidas de respuesta');
    assert.ok(stats.duplicados > 0, 'y hubo reenvíos que el servidor reconoció como duplicados');
    await ctx.close();
  });
});

test('dos pestañas escriben a la vez sin perder eventos', async () => {
  await conServidor({}, async ({ base, dir }) => {
    const ctx = await lanzar(dir);
    const a = await ctx.newPage(); const b = await ctx.newPage();
    await a.goto(base); await b.goto(base);
    await Promise.all([crearN(a, 40), crearN(b, 40)]);
    assert.deepEqual(await estado(a), { pendientes: 80, enviados: 0 });
    await ctx.close();
  });
});

test('el contenido guardado va cifrado y la clave no se puede exportar', async () => {
  await conServidor({}, async ({ base, dir }) => {
    const ctx = await lanzar(dir);
    const page = await ctx.newPage();
    await page.goto(base);
    await crearN(page, 3);
    const r = await page.evaluate(async () => {
      const m = await import('./cola.js'); const db = m.abrir();
      const fila = (await db.eventos.toArray())[0];
      const claro = new TextEncoder().encode('"origen":"aparato"');
      const bytes = new Uint8Array(fila.datos);
      const buscado = (h, n) => { for (let i = 0; i <= h.length - n.length; i++) { let ok = true; for (let j = 0; j < n.length; j++) if (h[i + j] !== n[j]) { ok = false; break; } if (ok) return true; } return false; };
      const k = (await db.claves.get('principal')).k;
      let exporta = 'exportó';
      try { await crypto.subtle.exportKey('raw', k); } catch { exporta = 'rechazó'; }
      return { textoEnClaro: buscado(bytes, claro), extraible: k.extractable, exporta };
    });
    assert.equal(r.textoEnClaro, false);
    assert.equal(r.extraible, false);
    assert.equal(r.exporta, 'rechazó');
    await ctx.close();
  });
});

test('coste de cifrar y guardar: 500 eventos', async () => {
  await conServidor({}, async ({ base, dir }) => {
    const ctx = await lanzar(dir);
    const page = await ctx.newPage();
    await page.goto(base);
    const ms = await crearN(page, 500);
    console.log(`# coste: 500 eventos cifrados y guardados en ${ms} ms (${(ms / 500).toFixed(2)} ms por evento, Chromium de escritorio)`);
    assert.ok(ms < 30000);
    await ctx.close();
  });
});

test('borrar los datos del sitio pierde la cola: es un riesgo conocido, no un fallo de la prueba', async () => {
  await conServidor({}, async ({ base, dir }) => {
    const ctx = await lanzar(dir);
    const page = await ctx.newPage();
    await page.goto(base);
    await crearN(page, 10);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Storage.clearDataForOrigin', { origin: base, storageTypes: 'all' });
    await page.reload();
    assert.deepEqual(await estado(page), { pendientes: 0, enviados: 0 }, 'sin la cola no hay forma de saber qué faltaba por subir');
    await ctx.close();
  });
});
