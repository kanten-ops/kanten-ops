// Pruebas del núcleo del asistente externo con proveedor, base, caché y uso simulados: sin red ni Supabase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  armarRespuesta, cobertura, consultar,
  type AnotacionUso, type CierreUso, type ConfigIA, type Entrada, type Puertos, type ProveedorIA, type RespuestaCruda, type RespuestaExterna, type ResumenBase,
} from './ia_externa_nucleo.ts';
import { PLANTILLA_ADVERTENCIA } from './ia_externa_texto.ts';

const CFG: ConfigIA = {
  externa_activa: true, automatica: false, proveedor: 'gemini', modelo_grande: 'g', modelo_pequeno: 'p', base_url: null, busqueda_url: null,
  sector: 'fincas', riesgo_desactivadas: [], riesgo_personalizadas: [], terminos_privados: ['hotel cálamo'], advertencia: null,
  limite_dia_usuario: 2, limite_dia_empresa: 5, tope_mes: 50, cache_dias: 7,
};
const BASE_LIMPIEZA: ResumenBase = { slug: 'limpiar-banos', titulo: 'Limpiar un baño', resumen: 'Pasos para limpiar y desinfectar un baño de oficina.' };

interface Mundo {
  p: Puertos; llamadasProveedor: string[]; clasificaciones: string[]; cierres: CierreUso[]; anotaciones: AnotacionUso[];
  cache: Map<string, RespuestaExterna>; consultasBase: string[];
}
function mundo(o: {
  cfg?: Partial<ConfigIA> | null; base?: ResumenBase[]; sinProveedor?: boolean; clasifica?: string; cruda?: RespuestaCruda; falla?: boolean;
  reserva?: 'ok' | 'dia_usuario' | 'dia_empresa' | 'mes';
} = {}): Mundo {
  const m: Mundo = { llamadasProveedor: [], clasificaciones: [], cierres: [], anotaciones: [], cache: new Map(), consultasBase: [], p: null as unknown as Puertos };
  const cfg = o.cfg === null ? null : { ...CFG, ...o.cfg };
  const prov: ProveedorIA = {
    tipo: 'gemini', modeloGrande: 'g', modeloPequeno: 'p',
    async clasificar(c) { m.clasificaciones.push(c); return { texto: o.clasifica ?? '{"riesgo": false, "categorias": []}', tokens_entrada: 30, tokens_salida: 5 }; },
    async responder(c) {
      m.llamadasProveedor.push(c);
      if (o.falla) throw new Error('boom con clave sk-secreta');
      return o.cruda ?? { texto: 'Desenrosca la boquilla y monta la nueva [1].', fuentes: [{ url: 'https://guias.ejemplo.eu/boquilla?utm_source=x', titulo: 'Guía de boquillas' }, { url: 'https://www.youtube.com/watch?v=abc', titulo: 'Cambiar boquilla' }], tokens_entrada: 200, tokens_salida: 60 };
    },
  };
  m.p = {
    config: async () => cfg,
    buscarBase: async (q) => { m.consultasBase.push(q); return o.base ?? []; },
    cacheLeer: async (k) => m.cache.get(k) ?? null,
    cacheEscribir: async (k, r) => { m.cache.set(k, r); },
    proveedor: async () => (o.sinProveedor ? null : prov),
    reservar: async () => (o.reserva && o.reserva !== 'ok' ? { ok: false, motivo: o.reserva, restantes_hoy: 0 } : { ok: true, id: 'uso-1', restantes_hoy: 1 }),
    cerrar: async (_id, c) => { m.cierres.push(c); },
    anotar: async (a) => { m.anotaciones.push(a); return `uso-${m.anotaciones.length}`; },
    restantesHoy: async () => 2,
  };
  return m;
}
const preg = (pregunta: string, modo?: Entrada['modo']): Entrada => ({ pregunta, modo });
const Q = 'Cómo cambio la cabeza de un aspersor pequeño del jardín';

test('si la base responde, no sale nada fuera', async () => {
  const m = mundo({ base: [BASE_LIMPIEZA] });
  const s = await consultar(m.p, preg('Cómo limpiar un baño de oficina', 'buscar_fuera'));
  assert.equal(s.estado, 'base_responde');
  assert.equal(m.llamadasProveedor.length + m.clasificaciones.length, 0);
});

test('sin respuesta en la base solo se ofrece buscar fuera: no se llama a nadie sin que se pida', async () => {
  const m = mundo({ base: [BASE_LIMPIEZA] });
  const s = await consultar(m.p, preg(Q));
  assert.equal(s.estado, 'sin_base');
  assert.ok(s.estado === 'sin_base' && /No tenemos esta información en la base de tu empresa/.test(s.mensaje) && s.ofrece_externa);
  assert.equal(m.llamadasProveedor.length + m.clasificaciones.length, 0);
  // «auto» sin búsqueda automática de la empresa tampoco sale.
  const a = await consultar(m.p, preg(Q, 'auto'));
  assert.equal(a.estado, 'sin_base');
  assert.equal(m.llamadasProveedor.length, 0);
});

test('con búsqueda automática activada, «auto» busca fuera sin botón', async () => {
  const m = mundo({ cfg: { automatica: true } });
  const s = await consultar(m.p, preg(Q, 'auto'));
  assert.equal(s.estado, 'externa');
  assert.equal(m.llamadasProveedor.length, 1);
});

test('búsqueda externa: fuentes, vídeos como enlace, advertencia obligatoria y datos personales fuera de la petición', async () => {
  const m = mundo();
  const s = await consultar(m.p, preg('Soy Lucía Pardo (tel. 600 123 456, lucia@x.example, empleado nº 4821) en el Hotel Cálamo: cómo cambio la cabeza de un aspersor pequeño', 'buscar_fuera'));
  assert.equal(s.estado, 'externa');
  if (s.estado !== 'externa') return;
  const enviado = [...m.llamadasProveedor, ...m.clasificaciones].join(' | ');
  for (const d of ['Lucía', 'Pardo', '600 123', 'lucia@', '4821', 'Cálamo']) assert.ok(!enviado.includes(d), `viajó ${d}: ${enviado}`);
  assert.match(enviado, /aspersor/);
  assert.equal(s.advertencia, PLANTILLA_ADVERTENCIA);
  assert.equal(s.respuesta.fuentes.length, 1);
  assert.equal(s.respuesta.fuentes[0]!.url, 'https://guias.ejemplo.eu/boquilla');
  assert.equal(s.respuesta.videos.length, 1);
  assert.equal(s.respuesta.videos[0]!.plataforma, 'YouTube');
  assert.match(s.respuesta.busqueda_videos_url, /^https:\/\/www\.youtube\.com\/results\?search_query=/);
  assert.ok(!s.respuesta.busqueda_videos_url.includes('600') && !s.respuesta.busqueda_videos_url.includes('luc'));
  assert.deepEqual(m.cierres, [{ estado: 'hecha', tokens_entrada: 230, tokens_salida: 65 }]);
});

test('la advertencia de la empresa se usa; si la deja vacía rige la plantilla', async () => {
  const propia = 'Texto de la empresa: verifica siempre con tu encargado antes de tocar nada en la instalación.';
  const a = await consultar(mundo({ cfg: { advertencia: propia } }).p, preg(Q, 'buscar_fuera'));
  assert.ok(a.estado === 'externa' && a.advertencia === propia);
  const b = await consultar(mundo({ cfg: { advertencia: '   ' } }).p, preg(Q, 'buscar_fuera'));
  assert.ok(b.estado === 'externa' && b.advertencia === PLANTILLA_ADVERTENCIA);
});

test('tarea de riesgo: no se busca fuera ni se ofrece', async () => {
  const m = mundo();
  const s = await consultar(m.p, preg('Cómo cambio el cuadro eléctrico del cuarto de riego', 'buscar_fuera'));
  assert.equal(s.estado, 'riesgo');
  assert.ok(s.estado === 'riesgo' && /responsable/.test(s.mensaje) && s.categorias.includes('Electricidad'));
  assert.equal(m.llamadasProveedor.length + m.clasificaciones.length, 0);
  assert.deepEqual(m.anotaciones.map((a) => a.accion), ['riesgo']);
  const sinBoton = await consultar(m.p, preg('Huele a gas junto a la caldera'));
  assert.equal(sinBoton.estado, 'riesgo');
});

test('el modelo pequeño bloquea lo que las palabras clave no vieron; si falla o es ilegible, no se busca', async () => {
  const bloquea = mundo({ clasifica: '{"riesgo": true, "categorias": ["quimicos"]}' });
  const s = await consultar(bloquea.p, preg(Q, 'buscar_fuera'));
  assert.equal(s.estado, 'riesgo');
  assert.equal(bloquea.llamadasProveedor.length, 0);
  assert.deepEqual(bloquea.cierres.map((c) => c.estado), ['bloqueada_riesgo']);
  const ilegible = mundo({ clasifica: 'quién sabe' });
  const e = await consultar(ilegible.p, preg(Q, 'buscar_fuera'));
  assert.equal(e.estado, 'error');
  assert.equal(ilegible.llamadasProveedor.length, 0);
  assert.deepEqual(ilegible.cierres.map((c) => c.estado), ['error']);
});

test('caché: la segunda pregunta repetida no llama al proveedor ni gasta cuota', async () => {
  const m = mundo();
  const a = await consultar(m.p, preg(Q, 'buscar_fuera'));
  const b = await consultar(m.p, preg('aspersor pequeño: ¿cómo cambio la cabeza del jardín?', 'buscar_fuera'));
  assert.ok(a.estado === 'externa' && !a.desde_cache);
  assert.ok(b.estado === 'externa' && b.desde_cache && b.uso_id === 'uso-1', 'el acierto de caché se puede valorar');
  assert.equal(m.llamadasProveedor.length, 1);
  assert.equal(m.cierres.length, 1);
  assert.ok(m.anotaciones.some((x) => x.accion === 'cache'));
  const sinCache = mundo({ cfg: { cache_dias: 0 } });
  await consultar(sinCache.p, preg(Q, 'buscar_fuera'));
  await consultar(sinCache.p, preg(Q, 'buscar_fuera'));
  assert.equal(sinCache.llamadasProveedor.length, 2);
});

test('sin clave configurada: sin_configurar y nada sale; búsqueda desactivada: externa_desactivada', async () => {
  const m = mundo({ sinProveedor: true });
  const s = await consultar(m.p, preg(Q, 'buscar_fuera'));
  assert.equal(s.estado, 'sin_configurar');
  assert.ok(s.estado === 'sin_configurar' && /administrador/.test(s.mensaje));
  assert.equal((await consultar(mundo({ cfg: { externa_activa: false } }).p, preg(Q, 'buscar_fuera'))).estado, 'externa_desactivada');
  assert.equal((await consultar(mundo({ cfg: null }).p, preg(Q, 'buscar_fuera'))).estado, 'externa_desactivada');
});

test('límites: usuario, empresa y mes dan estado limite y no llaman al proveedor', async () => {
  for (const motivo of ['dia_usuario', 'dia_empresa', 'mes'] as const) {
    const m = mundo({ reserva: motivo });
    const s = await consultar(m.p, preg(Q, 'buscar_fuera'));
    assert.ok(s.estado === 'limite' && s.motivo === motivo, motivo);
    assert.equal(m.llamadasProveedor.length + m.clasificaciones.length, 0);
  }
});

test('un fallo del proveedor se cierra como error, sin filtrar su mensaje', async () => {
  const m = mundo({ falla: true });
  const s = await consultar(m.p, preg(Q, 'buscar_fuera'));
  assert.equal(s.estado, 'error');
  assert.ok(!JSON.stringify(s).includes('sk-secreta'));
  assert.deepEqual(m.cierres.map((c) => c.estado), ['error']);
});

test('consultas inválidas y consultas que solo eran datos personales', async () => {
  const m = mundo();
  assert.equal((await consultar(m.p, preg('hola'))).estado, 'consulta_invalida');
  assert.equal((await consultar(m.p, preg('Juan García 600123456 juan@x.example'))).estado, 'consulta_invalida');
  assert.equal(m.llamadasProveedor.length, 0);
});

test('armarRespuesta: quita citas inventadas, HTML y enlaces peligrosos; separa vídeos', () => {
  const r = armarRespuesta({
    texto: '<b>Pasos</b> [1] y [7]. Más en [enlace](javascript:alert(1)).',
    fuentes: [{ url: 'javascript:alert(1)' }, { url: 'https://a.example/x', titulo: 'A' }, { url: 'https://a.example/x', titulo: 'A otra vez' },
      { url: 'https://vimeo.com/123', titulo: 'Vídeo' }, { url: 'http://u:p@malo.example' }],
  }, 'cambiar boquilla', 'gemini', 'g')!;
  assert.ok(!r.resumen.includes('<') && !r.resumen.includes('javascript') && !r.resumen.includes('[7]') && r.resumen.includes('[1]'));
  assert.equal(r.fuentes.length, 1);
  assert.equal(r.videos[0]!.plataforma, 'Vimeo');
  assert.equal(armarRespuesta({ texto: '   ', fuentes: [] }, 'x', 'gemini', 'g'), null);
  assert.equal(armarRespuesta({ texto: 'Algo.', fuentes: [] }, 'cambiar boquilla', 'gemini', 'g')!.sin_fuentes, true);
});

test('cobertura de la base por palabras clave', () => {
  assert.ok(cobertura('limpiar un baño de oficina', BASE_LIMPIEZA) >= 0.6);
  assert.ok(cobertura(Q, BASE_LIMPIEZA) < 0.34);
});
