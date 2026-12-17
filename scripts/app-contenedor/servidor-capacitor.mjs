// Imita cómo sirve Capacitor la exportación estática dentro del WebView, para probar la navegación en un navegador
// de escritorio. Reglas copiadas de sus fuentes (v8.6.3):
//   Android, WebViewLocalServer.handleLocalRequest: «/» o una ruta cuyo último segmento no contiene «.» devuelve index.html.
//   iPhone, Router.swift (CapacitorRouter): una ruta sin extensión devuelve index.html.
// En ambos casos «/app/fichaje/» y «/app/fichaje» devuelven el index.html de la RAÍZ, no el de esa ruta. Las rutas con
// extensión (js, css, txt, png) se sirven tal cual. No es un WebView: no prueba CORS desde capacitor://localhost ni nada nativo.
import http from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const TIPOS = { ".html": "text/html", ".js": "application/javascript", ".mjs": "application/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };

export function rutaComoCapacitor(pathname) {
  const ultimo = pathname.split("/").filter(Boolean).pop() ?? "";
  return pathname === "/" || pathname.endsWith("/") || !ultimo.includes(".") ? "/index.html" : pathname;
}

export function crearServidorCapacitor(raiz, registro = []) {
  return http.createServer((req, res) => {
    const { pathname } = new URL(req.url ?? "/", "http://x");
    const p = rutaComoCapacitor(decodeURIComponent(pathname));
    registro.push({ pedida: pathname, servida: p, metodo: req.method });
    const f = join(raiz, normalize(p));
    if (!f.startsWith(raiz) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404).end("no existe"); return; }
    res.writeHead(200, { "content-type": TIPOS[extname(f)] ?? "application/octet-stream", "cache-control": "no-cache" }).end(readFileSync(f));
  });
}
