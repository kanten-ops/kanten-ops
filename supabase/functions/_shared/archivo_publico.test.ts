import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { CORS, ipDe, preflight, servirArchivo, type DepsArchivoPublico } from './archivo_publico.ts';

const TOKEN = 'abcdefghijklmnopqrstuvwxyz012345';
const ID = '11111111-1111-4111-8111-111111111111';
const bytes = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]);
const huella = createHash('sha256').update(bytes).digest('hex');
const q = (o: Record<string, string | undefined>) => new URLSearchParams(Object.entries(o).filter((e): e is [string, string] => e[1] !== undefined));

function deps(meta: unknown, o: { error?: { code?: string; message: string }; descarga?: Uint8Array | null } = {}): DepsArchivoPublico & { llamadas: { n: string; a: Record<string, unknown>; ip: string | null }[]; descargas: string[] } {
  const llamadas: { n: string; a: Record<string, unknown>; ip: string | null }[] = [];
  const descargas: string[] = [];
  return {
    llamadas, descargas,
    rpc: async (n, a, ip) => { llamadas.push({ n, a, ip }); return { datos: meta, error: o.error ?? null }; },
    descargar: async (r) => { descargas.push(r); return o.descarga === undefined ? bytes : o.descarga; },
  };
}

describe('archivo público por enlace', () => {
  it('sirve desde Storage con su tipo y comprueba la huella', async () => {
    const d = deps({ almacen: 'storage', mime: 'image/jpeg', ruta: 'e/a.jpg', huella });
    const r = await servirArchivo(d, q({ t: TOKEN, a: ID }), '198.51.100.1');
    assert.equal(r.estado, 200);
    assert.equal(r.cabeceras['content-type'], 'image/jpeg');
    assert.deepEqual(r.cuerpo, bytes);
    assert.equal(d.llamadas[0]!.n, 'archivo_info');
    assert.equal(d.llamadas[0]!.ip, '198.51.100.1');
    assert.deepEqual(d.descargas, ['e/a.jpg']);
    assert.match(r.cabeceras['cache-control']!, /private/);
  });
  it('un archivo alterado en el cubo no se sirve', async () => {
    const r = await servirArchivo(deps({ almacen: 'storage', mime: 'image/jpeg', ruta: 'e/a.jpg', huella }, { descarga: new Uint8Array([0xff, 0xd8, 0xff, 9]) }), q({ t: TOKEN, a: ID }), null);
    assert.equal(r.estado, 422);
    assert.match(String(r.cuerpo), /alterado/);
  });
  it('una fila con los bytes dentro se decodifica del data:', async () => {
    const r = await servirArchivo(deps({ almacen: 'fila', mime: 'image/png', datos: `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`, huella }), q({ t: TOKEN, a: ID }), null);
    assert.equal(r.estado, 200);
    assert.deepEqual(Buffer.from(r.cuerpo as Uint8Array), Buffer.from(bytes));
  });
  it('el portal usa su propia función de la base', async () => {
    const d = deps({ almacen: 'storage', mime: 'image/png', ruta: 'e/l.png', huella });
    await servirArchivo(d, q({ p: TOKEN, a: ID }), null);
    assert.equal(d.llamadas[0]!.n, 'archivo_portal_info');
  });
  it('enlace desconocido o archivo que no es del informe: 404, y no descarga nada', async () => {
    const d = deps(null);
    assert.equal((await servirArchivo(d, q({ t: TOKEN, a: ID }), null)).estado, 404);
    assert.deepEqual(d.descargas, []);
  });
  it('el exceso de intentos de la base se convierte en 429 con espera', async () => {
    const r = await servirArchivo(deps(null, { error: { code: 'PT429', message: 'Demasiados intentos. Espera unos minutos.' } }), q({ t: TOKEN, a: ID }), null);
    assert.equal(r.estado, 429);
    assert.equal(r.cabeceras['retry-after'], '600');
  });
  it('rechaza peticiones mal formadas sin llamar a la base', async () => {
    const d = deps(null);
    for (const p of [{ a: ID }, { t: TOKEN }, { t: TOKEN, a: 'no-uuid' }, { t: TOKEN, p: TOKEN, a: ID }]) assert.equal((await servirArchivo(d, q(p), null)).estado, 400);
    assert.equal((await servirArchivo(d, q({ t: 'corto', a: ID }), null)).estado, 404);
    assert.equal((await servirArchivo(d, q({ t: 'a/b/../../' + TOKEN, a: ID }), null)).estado, 404);
    assert.equal(d.llamadas.length, 0);
  });
  it('no sirve tipos que no sean imagen', async () => {
    assert.equal((await servirArchivo(deps({ almacen: 'storage', mime: 'text/html', ruta: 'e/a.html', huella }), q({ t: TOKEN, a: ID }), null)).estado, 404);
  });
  it('un fallo de la base es 502 y no se confunde con «no existe»', async () => {
    assert.equal((await servirArchivo(deps(null, { error: { message: 'caída' } }), q({ t: TOKEN, a: ID }), null)).estado, 502);
  });
  it('si la llamada con la cabecera de IP falla, se repite sin ella y sirve el archivo', async () => {
    const llamadas: (string | null)[] = [];
    const d: DepsArchivoPublico = {
      rpc: async (_n, _a, ip) => { llamadas.push(ip); return ip ? { datos: null, error: { code: 'XX000', message: 'cabecera rechazada' } } : { datos: { almacen: 'storage', mime: 'image/jpeg', ruta: 'e/a.jpg', huella }, error: null }; },
      descargar: async () => bytes,
    };
    const r = await servirArchivo(d, q({ t: TOKEN, a: ID }), '198.51.100.1');
    assert.equal(r.estado, 200);
    assert.deepEqual(llamadas, ['198.51.100.1', null]);
  });
  it('sin cabecera de IP no falla ni repite, y la limitación de frecuencia no se repite', async () => {
    const d = deps({ almacen: 'storage', mime: 'image/jpeg', ruta: 'e/a.jpg', huella });
    assert.equal((await servirArchivo(d, q({ t: TOKEN, a: ID }), null)).estado, 200);
    assert.equal(d.llamadas.length, 1);
    const l = deps(null, { error: { code: 'PT429', message: 'x' } });
    assert.equal((await servirArchivo(l, q({ t: TOKEN, a: ID }), '1.1.1.1')).estado, 429);
    assert.equal(l.llamadas.length, 1);
  });
  it('CORS admite authorization, apikey, x-client-info y content-type, y el preflight responde 204', () => {
    const h = CORS['access-control-allow-headers'].split(',').map((x) => x.trim());
    for (const n of ['authorization', 'apikey', 'x-client-info', 'content-type']) assert.ok(h.includes(n), n);
    const p = preflight();
    assert.equal(p.estado, 204);
    assert.equal(p.cabeceras['access-control-allow-origin'], '*');
    assert.match(p.cabeceras['access-control-allow-methods']!, /OPTIONS/);
  });
  it('la dirección sale de cf-connecting-ip, x-real-ip o la última de x-forwarded-for', () => {
    const c = (o: Record<string, string>) => ({ get: (n: string) => o[n] ?? null });
    assert.equal(ipDe(c({ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9, 2.2.2.2' })), '1.1.1.1');
    assert.equal(ipDe(c({ 'x-real-ip': '3.3.3.3' })), '3.3.3.3');
    assert.equal(ipDe(c({ 'x-forwarded-for': '9.9.9.9, 4.4.4.4' })), '4.4.4.4');
    assert.equal(ipDe(c({})), null);
  });
});
