#!/usr/bin/env node
// Proveedor de IA SIMULADO para las pruebas del asistente externo. Imita, sin llamar a nadie, las tres API que
// usa OpskrOn: Gemini (generateContent con Búsqueda de Google), Anthropic (messages con búsqueda web) y una
// compatible con OpenAI (chat/completions), más un buscador compatible con SearXNG. Comprueba la clave de cada
// llamada (así se prueba que llega la clave de la empresa correcta) y guarda lo que recibe para que las pruebas
// puedan afirmar que NINGÚN dato personal salió. Solo datos ficticios; las claves de aquí no protegen nada.
//
// Uso: node scripts/e2e-ia/proveedor-simulado.mjs   (E2E_IA_PUERTO, por defecto 55030)
//   GET  /_registro      lo recibido hasta ahora      POST /_reiniciar     vacía el registro
//   POST /_fallo?n=1&estado=500   las próximas n llamadas de modelo fallan
import { createServer } from 'node:http';

export const CLAVES = {
  'gem-ficticia-empresa-A': 'A:gemini', 'ant-ficticia-empresa-A': 'A:anthropic', 'oai-ficticia-empresa-A': 'A:openai',
  'gem-ficticia-empresa-B': 'B:gemini', 'ant-ficticia-empresa-B': 'B:anthropic', 'oai-ficticia-empresa-B': 'B:openai',
};

const registro = [];
let fallos = { n: 0, estado: 500 };

const FUENTES_BOQUILLA = [
  { titulo: 'Cómo cambiar la boquilla de un aspersor emergente', url: 'https://riego-facil.ejemplo.eu/guias/cambiar-boquilla?utm_source=buscador' },
  { titulo: 'Tipos de cabezas de aspersor y su alcance', url: 'https://jardineria-practica.ejemplo.eu/aspersores/cabezas' },
  { titulo: 'Cambiar boquilla de aspersor (vídeo)', url: 'https://www.youtube.com/watch?v=BoquillaDemo01' },
];
const TEXTO_BOQUILLA = 'Corta el agua del sector. Desenrosca la tapa del aspersor, tira del vástago y retira la boquilla vieja con unas pinzas. Monta la nueva con el mismo alcance y ángulo y vuelve a enroscar. Comprueba el riego antes de dejarlo [1].';

const dice = (cuerpo, ...ps) => ps.some((p) => cuerpo.includes(p));
const esClasificador = (c) => c.includes('filtro de seguridad laboral');
const consultaDe = (c) => (c.match(/<<<\\n([\s\S]*?)\\n>>>/) ?? [])[1] ?? '';
const clasificacion = (c) => (dice(consultaDe(c), 'poste de la pista')
  ? '{"riesgo": true, "categorias": ["altura"]}' : '{"riesgo": false, "categorias": []}');

function textoYFuentes(cuerpo) {
  const q = consultaDe(cuerpo);
  if (dice(q, 'boquilla', 'aspersor')) return { texto: TEXTO_BOQUILLA, fuentes: FUENTES_BOQUILLA, consulta: 'cambiar boquilla aspersor emergente' };
  if (dice(q, 'programador', 'riego automático')) return { texto: 'Revisa en el programador que la hora y los días de riego estén bien puestos [1].', fuentes: [FUENTES_BOQUILLA[1]], consulta: 'programar riego automático' };
  return { texto: 'No he encontrado información fiable sobre esto.', fuentes: [], consulta: q.slice(0, 60) };
}

function gemini(cuerpo, ruta) {
  if (esClasificador(cuerpo)) return { texto: clasificacion(cuerpo), usoE: 90, usoS: 12, extra: {} };
  const r = textoYFuentes(cuerpo);
  const grounding = r.fuentes.length ? { webSearchQueries: [r.consulta], groundingChunks: r.fuentes.map((f) => ({ web: { uri: f.url, title: f.url.includes('youtube') ? 'youtube.com' : new URL(f.url).hostname } })) } : undefined;
  return { texto: r.texto, usoE: 310, usoS: 84, extra: { grounding }, ruta };
}

function respuestaGemini(g) {
  return { candidates: [{ content: { role: 'model', parts: [{ text: g.texto }] }, finishReason: 'STOP', ...(g.extra.grounding ? { groundingMetadata: g.extra.grounding } : {}) }],
    usageMetadata: { promptTokenCount: g.usoE, candidatesTokenCount: g.usoS, totalTokenCount: g.usoE + g.usoS }, modelVersion: 'simulado' };
}

function respuestaAnthropic(cuerpo, modelo) {
  if (esClasificador(cuerpo)) {
    return { id: 'msg_sim_c', type: 'message', role: 'assistant', model: modelo, content: [{ type: 'text', text: clasificacion(cuerpo) }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 95, output_tokens: 14 } };
  }
  const r = textoYFuentes(cuerpo);
  const contenido = [];
  if (r.fuentes.length) {
    contenido.push({ type: 'server_tool_use', id: 'srvtoolu_sim1', name: 'web_search', input: { query: r.consulta } });
    contenido.push({ type: 'web_search_tool_result', tool_use_id: 'srvtoolu_sim1',
      content: r.fuentes.map((f) => ({ type: 'web_search_result', title: f.titulo, url: f.url, encrypted_content: 'ZW5jcmlwdGFkbw==', page_age: null })) });
  }
  contenido.push({ type: 'text', text: r.texto, ...(r.fuentes.length ? { citations: r.fuentes.map((f) => ({ type: 'web_search_result_location', url: f.url, title: f.titulo, encrypted_index: 'aW5kZXg=', cited_text: 'texto citado' })) } : {}) });
  return { id: 'msg_sim_r', type: 'message', role: 'assistant', model: modelo, content: contenido, stop_reason: 'end_turn', stop_sequence: null,
    usage: { input_tokens: 420, output_tokens: 96, ...(r.fuentes.length ? { server_tool_use: { web_search_requests: 1 } } : {}) } };
}

function respuestaOpenAI(cuerpo, modelo) {
  const texto = esClasificador(cuerpo) ? clasificacion(cuerpo) : (() => {
    const r = textoYFuentes(cuerpo);
    return cuerpo.includes('<contexto>') && r.fuentes.length ? r.texto : cuerpo.includes('<contexto>') ? 'No hay fuentes para esto.' : r.texto.replace(' [1]', '');
  })();
  return { id: 'chatcmpl-sim', object: 'chat.completion', created: 1790000000, model: modelo,
    choices: [{ index: 0, message: { role: 'assistant', content: texto }, finish_reason: 'stop' }], usage: { prompt_tokens: 260, completion_tokens: 70, total_tokens: 330 } };
}

function leer(req) { return new Promise((ok) => { const t = []; req.on('data', (x) => t.push(x)); req.on('end', () => ok(Buffer.concat(t).toString())); }); }
const json = (res, st, c) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(c)); };

export function crearServidor() {
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/_registro') return json(res, 200, registro);
    if (url.pathname === '/_reiniciar') { registro.length = 0; fallos = { n: 0, estado: 500 }; return json(res, 200, { ok: true }); }
    if (url.pathname === '/_fallo') { fallos = { n: Number(url.searchParams.get('n') ?? 1), estado: Number(url.searchParams.get('estado') ?? 500) }; return json(res, 200, fallos); }
    if (url.pathname === '/salud') return json(res, 200, { ok: true });

    const cuerpo = req.method === 'POST' ? await leer(req) : '';
    const clave = req.headers['x-goog-api-key'] ?? req.headers['x-api-key'] ?? String(req.headers.authorization ?? '').replace(/^Bearer /i, '');

    if (url.pathname === '/searxng/search') {
      registro.push({ proveedor: 'searxng', ruta: url.pathname, consulta: url.searchParams.get('q'), cuerpo: '' });
      const q = url.searchParams.get('q') ?? '';
      return json(res, 200, { results: dice(q, 'boquilla', 'aspersor')
        ? FUENTES_BOQUILLA.map((f) => ({ title: f.titulo, url: f.url, content: 'Pasos para cambiar la boquilla de un aspersor emergente: cortar el agua, retirar la boquilla y montar la nueva.' })) : [] });
    }

    const proveedor = url.pathname.includes(':generateContent') ? 'gemini' : url.pathname.endsWith('/messages') ? 'anthropic' : url.pathname.endsWith('/chat/completions') ? 'openai' : null;
    if (!proveedor) return json(res, 404, { error: 'ruta desconocida' });
    const etiqueta = CLAVES[clave];
    registro.push({ proveedor, ruta: url.pathname, clave_etiqueta: etiqueta ?? 'DESCONOCIDA', cuerpo, clasificador: esClasificador(cuerpo) });
    if (!etiqueta || !etiqueta.endsWith(proveedor)) {
      return json(res, 401, proveedor === 'gemini' ? { error: { code: 401, message: 'API key not valid', status: 'UNAUTHENTICATED' } }
        : proveedor === 'anthropic' ? { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } : { error: { message: 'Incorrect API key provided', type: 'invalid_request_error' } });
    }
    if (fallos.n > 0) { fallos.n--; return json(res, fallos.estado, { error: { message: 'fallo simulado del proveedor' } }); }
    const modelo = (JSON.parse(cuerpo || '{}').model ?? url.pathname.match(/models\/([^:]+)/)?.[1] ?? 'simulado');
    if (proveedor === 'gemini') return json(res, 200, respuestaGemini(gemini(cuerpo, url.pathname)));
    if (proveedor === 'anthropic') return json(res, 200, respuestaAnthropic(cuerpo, modelo));
    return json(res, 200, respuestaOpenAI(cuerpo, modelo));
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const puerto = Number(process.env.E2E_IA_PUERTO ?? 55030);
  crearServidor().listen(puerto, '127.0.0.1', () => console.log(`Proveedor simulado en http://127.0.0.1:${puerto}`));
}
