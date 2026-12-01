// Servidor simulado del experimento: sirve la página y la cola, y hace de función de ingestión.
// Deduplica por event_id como el libro de la 1.2. Con `perdidaDeRespuesta` procesa el evento y
// corta la conexión sin contestar, que es el caso que provoca reenvíos.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const estaticos = {
  '/': ['index.html', 'text/html'],
  '/cola.js': ['cola.js', 'text/javascript'],
  '/vendor/dexie.mjs': ['node_modules/dexie/dist/dexie.mjs', 'text/javascript']
};

export function crearServidor({ perdidaDeRespuesta = 0, semilla = 7 } = {}) {
  const vistos = new Map();
  const stats = { recibidos: 0, unicos: 0, duplicados: 0, respuestasPerdidas: 0 };
  let s = semilla;
  const azar = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    // La app del paso 2 (src/cola) llama desde otro origen (capacitor://localhost, https://localhost
    // o el navegador): se permite CORS para /ingerir y /estado. Solo es un banco de pruebas.
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', 'content-type, apikey, authorization, content-profile');
    res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    if (req.method === 'POST' && url.pathname === '/ingerir') {
      let cuerpo = '';
      for await (const c of req) cuerpo += c;
      let ev;
      // Acepta el evento tal cual (cola.js del experimento) o el cuerpo de ledger.ingerir_evento,
      // {"p_contenido": "<texto JSON del evento>"}, que envía la cola de la app.
      try { ev = JSON.parse(cuerpo); if (typeof ev.p_contenido === 'string') ev = JSON.parse(ev.p_contenido); } catch { res.writeHead(400).end('{}'); return; }
      stats.recibidos++;
      let estado = 'creado';
      if (vistos.has(ev.event_id)) { estado = 'duplicado'; stats.duplicados++; } else { vistos.set(ev.event_id, ev); stats.unicos++; }
      if (azar() < perdidaDeRespuesta) { stats.respuestasPerdidas++; req.socket.destroy(); return; }
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ estado }));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/estado') {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ...stats, distintos: vistos.size }));
      return;
    }
    const f = estaticos[url.pathname];
    if (!f) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': f[1] + '; charset=utf-8' }).end(await readFile(path.join(aqui, f[0])));
  });
  return { server, stats, vistos };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server } = crearServidor();
  server.listen(8787, () => console.log('http://localhost:8787'));
}
