#!/usr/bin/env node
// Servidor estático mínimo para probar la exportación en local (sin dependencias).
// Uso: node scripts/servir.mjs [puerto]   y abrir http://localhost:4321/es/
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { OUT as RAIZ, PUBLICO } from "./salida.mjs";

// Con KANTEN_PUBLICO=1 sirve la exportación pública y no añade X-Robots-Tag, como haría vercel.publico.json.
export { RAIZ };
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".png": "image/png", ".ico": "image/x-icon", ".avif": "image/avif", ".webp": "image/webp",
};

export function crearServidor() {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      let ruta = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
      let archivo = join(RAIZ, ruta);
      if (!archivo.startsWith(RAIZ)) throw new Error("fuera de la raíz");
      let info = await stat(archivo).catch(() => null);
      if (info?.isDirectory()) {
        if (!url.pathname.endsWith("/")) {
          res.writeHead(308, { Location: `${url.pathname}/` }).end();
          return;
        }
        archivo = join(archivo, "index.html");
        info = await stat(archivo).catch(() => null);
      }
      if (!info) {
        res.writeHead(404, { "Content-Type": TIPOS[".html"] }).end(await readFile(join(RAIZ, "404.html")).catch(() => "404"));
        return;
      }
      res.writeHead(200, {
        "Content-Type": TIPOS[extname(archivo)] ?? "application/octet-stream",
        ...(PUBLICO ? {} : { "X-Robots-Tag": "noindex, nofollow" }),
        "Cache-Control": "no-store",
      });
      res.end(await readFile(archivo));
    } catch {
      res.writeHead(400).end();
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const puerto = Number(process.argv[2] ?? process.env.PORT ?? 4321);
  crearServidor().listen(puerto, "127.0.0.1", () => console.log(`${PUBLICO ? "Modo público" : "Prototipo"} en http://localhost:${puerto}/es/  (Ctrl+C para parar)`));
}
