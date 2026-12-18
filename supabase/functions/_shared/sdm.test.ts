// Pruebas del verificador SDM en TypeScript con los mismos vectores que la base de datos.
// Ejecutar: node --test supabase/functions/_shared/*.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { an10922, cmac, deHex, descifrarPicc, hex, kMeta, kPlaca, mensajeDePlaca, sdmMac, verificarMensaje } from './sdm.ts';

interface Vectores {
  rfc4493: { k: string; casos: { m: string; t: string }[] };
  an10922: { k: string; m: string; esperado: string };
  sdm_publicos: { nombre: string; k_meta: string; k_file: string; picc: string; entrada: string; mac: string; uid: string; contador: number }[];
  sdm_plano: { k_file: string; uid: string; contador: number; mac: string };
  maestras: Record<string, string>;
  k_meta: Record<string, string>;
  claves_derivadas: { tenant: string; uid: string; epoca: number; n: number; clave: string }[];
  escenario: { nombre: string; tenant: string; uid: string; epoca: number; contador: number; picc: string; mac: string }[];
  diferencial: { maestra: string; uid: string; epoca: number; contador: number; k_meta: string; k_file: string; picc: string; mac: string }[];
}

const V: Vectores = JSON.parse(readFileSync(new URL('../../tests/vectors/sdm_v1.json', import.meta.url), 'utf8'));

test('AES-CMAC: los cuatro vectores de RFC 4493', async () => {
  assert.equal(V.rfc4493.casos.length, 4);
  for (const c of V.rfc4493.casos) assert.equal(hex(await cmac(deHex(V.rfc4493.k), deHex(c.m))), c.t);
});

test('AN10922: ejemplo de NXP y rama con relleno distinta de CMAC', async () => {
  assert.equal(hex(await an10922(deHex(V.an10922.k), deHex(V.an10922.m))), V.an10922.esperado);
  const k = deHex(V.rfc4493.k);
  assert.notEqual(hex(await an10922(k, deHex('0102'))), hex(await cmac(k, deHex('010102'))));
  const m31 = Uint8Array.from({ length: 31 }, (_, i) => i);
  assert.equal(hex(await an10922(k, m31)), hex(await cmac(k, Uint8Array.from([1, ...m31]))));
  await assert.rejects(an10922(k, new Uint8Array(32)));
});

test('AN12196 y sdm-backend: descifrado de PICCData y MAC', async () => {
  for (const v of V.sdm_publicos) {
    const p = await descifrarPicc(deHex(v.k_meta), deHex(v.picc));
    assert.equal(p.etiqueta, 0xc7, v.nombre);
    assert.equal(hex(p.uid), v.uid, v.nombre);
    assert.equal(p.contador, v.contador, v.nombre);
    assert.equal(hex(await sdmMac(deHex(v.k_file), p.uid, p.ctrLe, deHex(v.entrada))), v.mac, v.nombre);
  }
  const pl = V.sdm_plano;
  const ctr = Uint8Array.from([pl.contador & 255, (pl.contador >> 8) & 255, pl.contador >> 16]);
  assert.equal(hex(await sdmMac(deHex(pl.k_file), deHex(pl.uid), ctr)), pl.mac);
});

test('derivación de OpskrOn igual a la del oráculo', async () => {
  for (const [t, m] of Object.entries(V.maestras)) assert.equal(hex(await kMeta(deHex(m))), V.k_meta[t]);
  for (const c of V.claves_derivadas) {
    assert.equal(hex(await kPlaca(deHex(V.maestras[c.tenant] as string), deHex(c.uid), c.epoca, c.n)), c.clave);
  }
  await assert.rejects(kPlaca(new Uint8Array(16), new Uint8Array(6), 1, 2));
  await assert.rejects(kPlaca(new Uint8Array(16), new Uint8Array(7), 0, 2));
});

test('diferencial de 200 mensajes: verifica, y cada alteración se rechaza', async () => {
  assert.equal(V.diferencial.length, 200);
  for (const d of V.diferencial) {
    const maestra = deHex(d.maestra);
    assert.equal(hex(await kMeta(maestra)), d.k_meta);
    assert.equal(hex(await kPlaca(maestra, deHex(d.uid), d.epoca, 2)), d.k_file);
    const r = await verificarMensaje(`${d.picc}:${d.mac}`, deHex(d.k_meta), async () => deHex(d.k_file));
    assert.ok(r.valido && hex(r.uid) === d.uid && r.contador === d.contador);
    const macMal = d.mac.slice(0, 15) + (d.mac.endsWith('0') ? '1' : '0');
    assert.equal((await verificarMensaje(`${d.picc}:${macMal}`, deHex(d.k_meta), async () => deHex(d.k_file))).valido, false);
    const otra = deHex(d.k_file);
    otra[0] = (otra[0] as number) ^ 1;
    assert.equal((await verificarMensaje(`${d.picc}:${d.mac}`, deHex(d.k_meta), async () => otra)).valido, false);
  }
});

test('escenario de las pruebas pgTAP: mensajes del oráculo y simulador de placa', async () => {
  const claves = new Map(V.claves_derivadas.map((c) => [`${c.tenant}/${c.uid}/${c.epoca}/${c.n}`, c.clave]));
  let n = 0;
  for (const f of V.escenario) {
    const kf = claves.get(`${f.tenant}/${f.uid}/${f.epoca}/2`);
    if (!kf) continue;
    const r = await verificarMensaje(`${f.picc}:${f.mac}`, deHex(V.k_meta[f.tenant] as string), async () => deHex(kf));
    assert.ok(r.valido && r.contador === f.contador, f.nombre);
    n++;
  }
  assert.ok(n >= 15);
  // El simulador produce mensajes que el verificador acepta y el oráculo reproduce.
  const maestra = deHex(V.maestras.a as string);
  const uid = deHex('04a10000000001');
  const msg = await mensajeDePlaca(await kMeta(maestra), await kPlaca(maestra, uid, 1, 2), uid, 2, new Uint8Array(5));
  const r = await verificarMensaje(msg, await kMeta(maestra), async (u) => kPlaca(maestra, u, 1, 2));
  assert.ok(r.valido && r.contador === 2);
  assert.deepEqual(await verificarMensaje('zz', new Uint8Array(16), async () => new Uint8Array(16)), { valido: false, motivo: 'formato' });
});
