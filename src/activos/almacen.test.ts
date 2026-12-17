import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { aDataUrl, idDeContenido, leerObjeto, mimeDe, prepararArgumentos, prepararArgumentosDe, rutaDe, sha256Hex, subirObjeto, type ContextoAlmacen, type MetaArchivo } from "./almacen.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const ctx: ContextoAlmacen = { urlBase: "http://x.invalid", claveApi: "k", tenantId: TENANT, token: async () => "t" };
const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });

const jpg = (s: string) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new TextEncoder().encode(s)]);
const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64");

describe("almacén de archivos", () => {
  it("el identificador sale del contenido y de la empresa, y tiene forma de UUID", async () => {
    const h = await sha256Hex(jpg("a"));
    const a = await idDeContenido(TENANT, h);
    assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.equal(a, await idDeContenido(TENANT, h));
    assert.notEqual(a, await idDeContenido("22222222-2222-4222-8222-222222222222", h));
    assert.notEqual(a, await idDeContenido(TENANT, await sha256Hex(jpg("b"))));
    assert.notEqual(a, await idDeContenido(TENANT, h, "p_firma_recibe:Ana"));
    assert.equal(await idDeContenido(TENANT, h, "x"), await idDeContenido(TENANT, h, "x"));
  });

  it("sube cada foto y firma con su ruta <empresa>/<id>.<ext> y cambia los argumentos", async () => {
    const llamadas: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => { llamadas.push({ url, init }); return new Response("{}", { status: 200 }); }) as typeof fetch;
    const foto = jpg("foto");
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const r = await prepararArgumentos(ctx, { p_id: "x", p_foto: { b64: b64(foto) }, p_firma: { png: b64(png), nombre: "Ana" }, p_otro: null });
    assert.equal(llamadas.length, 2);
    const f = r.p_foto as Record<string, unknown>;
    assert.equal(f.b64, undefined);
    assert.equal(f.mime, "image/jpeg");
    assert.equal(f.sha256, await sha256Hex(foto));
    assert.equal(f.ruta, rutaDe(TENANT, f.id as string, "image/jpeg"));
    const g = r.p_firma as Record<string, unknown>;
    assert.equal(g.png, undefined);
    assert.equal(g.nombre, "Ana");
    assert.match(String(g.ruta), /\.png$/);
    assert.equal(r.p_id, "x");
    assert.equal(llamadas[0]!.url, `http://x.invalid/storage/v1/object/act-archivos/${f.ruta}`);
    assert.equal((llamadas[0]!.init.headers as Record<string, string>).authorization, "Bearer t");
  });

  it("dos firmas idénticas de quien entrega y de quien recibe son dos archivos distintos", async () => {
    const nombres: string[] = [];
    globalThis.fetch = (async (url: string) => { nombres.push(String(url)); return new Response("{}", { status: 200 }); }) as typeof fetch;
    const png = b64(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 9, 9, 9]));
    const r = await prepararArgumentos(ctx, { p_firma_entrega: { png, nombre: "Ana" }, p_firma_recibe: { png, nombre: "Ana" } });
    assert.notEqual((r.p_firma_entrega as { id: string }).id, (r.p_firma_recibe as { id: string }).id);
    assert.equal(new Set(nombres).size, 2);
  });
  it("un reintento que responde «ya existe» se da por bueno (mismo contenido, mismo nombre)", async () => {
    globalThis.fetch = (async () => new Response('{"error":"Duplicate"}', { status: 409 })) as typeof fetch;
    const o = await subirObjeto(ctx, jpg("z"), "image/jpeg");
    assert.equal(o.bytes, jpg("z").length);
  });

  it("sin Storage en el proyecto devuelve los argumentos tal cual, con los bytes en la fila", async () => {
    globalThis.fetch = (async () => new Response('{"message":"Bucket not found"}', { status: 404 })) as typeof fetch;
    const args = { p_foto: { b64: b64(jpg("q")) } };
    assert.deepEqual(await prepararArgumentos(ctx, args), args);
  });

  it("con Storage presente, las operaciones de rondas llevan foto y firma en línea y no suben nada (D-RON-13)", async () => {
    let subidas = 0;
    globalThis.fetch = (async () => { subidas++; return new Response("{}", { status: 200 }); }) as typeof fetch;
    const args = { p_id: "x", p_foto: { b64: b64(jpg("ronda")) }, p_firma: { png: b64(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1])) } };
    for (const fn of ["ron_leer_punto", "ron_incidencia", "ron_saltar"]) assert.deepEqual(await prepararArgumentosDe(ctx, fn, args), args, fn);
    assert.equal(subidas, 0);
    // El resto de funciones (activos, visitas) siguen usando Storage.
    const r = await prepararArgumentosDe(ctx, "act_visita_foto", args);
    assert.equal(subidas, 2);
    assert.equal((r.p_foto as { b64?: string }).b64, undefined);
  });

  it("un fallo de red se propaga para que la operación siga en la bandeja", async () => {
    globalThis.fetch = (async () => { throw new TypeError("Failed to fetch"); }) as typeof fetch;
    await assert.rejects(prepararArgumentos(ctx, { p_foto: { b64: b64(jpg("n")) } }), /Failed to fetch/);
  });

  it("un error del servidor distinto de «no existe» se propaga", async () => {
    globalThis.fetch = (async () => new Response("{}", { status: 403 })) as typeof fetch;
    await assert.rejects(prepararArgumentos(ctx, { p_foto: { b64: b64(jpg("n")) } }), /403/);
  });

  it("sin contexto no toca nada", async () => {
    const args = { p_foto: { b64: "AAAA" } };
    assert.equal(await prepararArgumentos(null, args), args);
  });

  it("al leer comprueba la huella: coincide o se da por alterado", async () => {
    const bytes = jpg("contenido");
    globalThis.fetch = (async () => new Response(bytes, { status: 200 })) as typeof fetch;
    const meta: MetaArchivo = { id: "i", almacen: "storage", ruta: `${TENANT}/i.jpg`, mime: "image/jpeg", huella: await sha256Hex(bytes), bytes: bytes.length, datos: null };
    const bien = await leerObjeto(ctx, meta);
    assert.equal(bien?.integro, true);
    assert.equal(bien?.src, aDataUrl(bytes, "image/jpeg"));
    const mal = await leerObjeto(ctx, { ...meta, huella: await sha256Hex(jpg("otro")) });
    assert.equal(mal?.integro, false);
    globalThis.fetch = (async () => new Response("no", { status: 404 })) as typeof fetch;
    assert.equal(await leerObjeto(ctx, meta), null);
  });

  it("una fila con los bytes dentro se devuelve sin red", async () => {
    globalThis.fetch = (async () => { throw new Error("no debe llamar"); }) as typeof fetch;
    const r = await leerObjeto(ctx, { id: "i", almacen: "fila", ruta: null, mime: "image/png", huella: "", bytes: 1, datos: "data:image/png;base64,AAAA" });
    assert.deepEqual(r, { src: "data:image/png;base64,AAAA", integro: true });
  });

  it("reconoce JPEG, PNG y WebP", () => {
    assert.equal(mimeDe(jpg("")), "image/jpeg");
    assert.equal(mimeDe(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), "image/png");
    assert.equal(mimeDe(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), "image/webp");
  });
});
