// Pruebas de los adaptadores del AI SDK contra el proveedor SIMULADO local (scripts/e2e-ia/proveedor-simulado.mjs).
// Se ejecutan con Deno (el AI SDK se importa por npm:): deno test --allow-net --allow-env --allow-read --allow-sys <este archivo>
import { assert, assertEquals, assertRejects, assertStringIncludes } from 'jsr:@std/assert@1';
import { crearServidor } from '../../../scripts/e2e-ia/proveedor-simulado.mjs';
import { crearProveedor, probarConexion } from './ia_externa_proveedores.ts';
import { armarRespuesta } from './ia_externa_nucleo.ts';
import { categoriasEfectivas } from './ia_externa_riesgo.ts';

const PUERTO = 55031;
const URL_SIM = `http://127.0.0.1:${PUERTO}`;
const servidor = crearServidor();
await new Promise<void>((ok) => servidor.listen(PUERTO, '127.0.0.1', ok));
const registro = async () => (await (await fetch(`${URL_SIM}/_registro`)).json()) as { proveedor: string; clave_etiqueta: string; cuerpo: string; clasificador?: boolean; consulta?: string }[];
const reiniciar = () => fetch(`${URL_SIM}/_reiniciar`, { method: 'POST' }).then((r) => r.text());
const Q = 'Cómo cambio la boquilla de un aspersor pequeño';
const cats = categoriasEfectivas();
const base = { modeloGrande: 'modelo-grande', modeloPequeno: 'modelo-pequeno', permitirLocal: true, urlsBase: { gemini: `${URL_SIM}/v1beta`, anthropic: `${URL_SIM}/v1` } };

Deno.test('Gemini: Búsqueda de Google, fuentes citadas, consulta usada y tokens', async () => {
  await reiniciar();
  const p = crearProveedor({ ...base, modeloGrande: 'gemini-2.5-pro', modeloPequeno: 'gemini-2.5-flash', tipo: 'gemini', clave: 'gem-ficticia-empresa-A' });
  const r = await p.responder(Q, { sector: 'fincas' });
  assertStringIncludes(r.texto, 'boquilla');
  assertEquals(r.fuentes.length, 3);
  assertEquals(r.tokens_entrada, 310);
  assertEquals(r.consultas, ['cambiar boquilla aspersor emergente']);
  const reg = await registro();
  assertEquals(reg[0]?.clave_etiqueta, 'A:gemini');
  assertStringIncludes(reg[0]!.cuerpo, 'googleSearch');
  const arm = armarRespuesta(r, Q, 'gemini', 'gemini-2.5-pro')!;
  assertEquals(arm.videos.length, 1, 'el vídeo sale como enlace aparte');
  assert(arm.fuentes.every((f) => f.url.startsWith('https://')));
  const c = await p.clasificar(Q, cats);
  assertStringIncludes(c.texto, '"riesgo": false');
  assertEquals((await registro()).at(-1)!.proveedor, 'gemini');
});

Deno.test('Anthropic: búsqueda web del proveedor y fuentes de los resultados', async () => {
  await reiniciar();
  const p = crearProveedor({ ...base, tipo: 'anthropic', clave: 'ant-ficticia-empresa-A' });
  const r = await p.responder(Q, { sector: null });
  assertEquals(r.fuentes.length, 3);
  assertEquals(r.consultas?.[0], 'cambiar boquilla aspersor emergente');
  const reg = await registro();
  assertEquals(reg[0]?.clave_etiqueta, 'A:anthropic');
  assertStringIncludes(reg[0]!.cuerpo, 'web_search');
  const c = await p.clasificar('Cambiar la lámpara del poste de la pista', cats);
  assertStringIncludes(c.texto, '"riesgo": true');
});

Deno.test('Compatible con OpenAI: sin buscador no hay fuentes; con buscador abierto se recupera y luego se redacta', async () => {
  await reiniciar();
  const sin = crearProveedor({ ...base, tipo: 'openai_compatible', clave: 'oai-ficticia-empresa-A', baseUrl: `${URL_SIM}/v1` });
  const a = await sin.responder(Q, { sector: null });
  assertEquals(a.fuentes.length, 0);
  assertEquals(armarRespuesta(a, Q, 'openai_compatible', 'm')!.sin_fuentes, true);
  const con = crearProveedor({ ...base, tipo: 'openai_compatible', clave: 'oai-ficticia-empresa-B', baseUrl: `${URL_SIM}/v1`, busquedaUrl: `${URL_SIM}/searxng` });
  const b = await con.responder(Q, { sector: null });
  assertEquals(b.fuentes.length, 3);
  assertStringIncludes(b.texto, '[1]');
  const reg = await registro();
  const chat = reg.filter((x) => x.proveedor === 'openai');
  assertEquals(chat[1]?.clave_etiqueta, 'B:openai', 'cada empresa llega con su propia clave');
  assertStringIncludes(chat[1]!.cuerpo, '<contexto>');
  assert(reg.some((x) => x.proveedor === 'searxng'));
});

Deno.test('una clave equivocada falla sin devolver la clave', async () => {
  const p = crearProveedor({ ...base, tipo: 'gemini', clave: 'gem-ficticia-mala-ZZZ' });
  const e = await assertRejects(() => p.responder(Q, { sector: null }));
  assert(!String((e as Error).message).includes('gem-ficticia-mala-ZZZ'));
  const prueba = await probarConexion(p);
  assertEquals(prueba.ok, false);
  assert(!prueba.mensaje.includes('gem-ficticia-mala-ZZZ'));
  const buena = await probarConexion(crearProveedor({ ...base, tipo: 'gemini', clave: 'gem-ficticia-empresa-A' }));
  assertEquals(buena.ok, true);
});

Deno.test('un servicio propio no puede apuntar a una red interna ni redirigir', async () => {
  const sinLocal = { ...base, permitirLocal: false, tipo: 'openai_compatible' as const, clave: 'oai-ficticia-empresa-A' };
  for (const baseUrl of [`${URL_SIM}/v1`, 'https://10.0.0.5/v1', 'https://169.254.169.254/latest', 'http://llm.ejemplo.eu/v1', 'https://servidor-interno/v1']) {
    await assertRejects(() => crearProveedor({ ...sinLocal, baseUrl }).responder(Q, { sector: null }), Error, 'Dirección no permitida', baseUrl);
  }
  await assertRejects(() => crearProveedor({ ...sinLocal, baseUrl: 'https://llm.ejemplo.eu/v1', resolver: async () => ['10.1.2.3'] }).responder(Q, { sector: null }), Error, 'red interna');
});

Deno.test('cierre', async () => { await new Promise((ok) => servidor.close(ok)); });
