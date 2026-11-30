#!/usr/bin/env node
// Tras exportar en modo público (KANTEN_PUBLICO=1) escribe en la exportación:
//   robots.txt   permite indexar y apunta al sitemap
//   sitemap.xml  las 13 páginas con sus alternativas de idioma (hreflang) y x-default
//   index.html   la página de redirección de la raíz, sin noindex
// En el prototipo privado (predeterminado) no hace nada: public/robots.txt y public/index.html,
// que prohíben indexar, se quedan como están. Las direcciones absolutas salen de KANTEN_URL_SITIO
// (o de VERCEL_PROJECT_PRODUCTION_URL); sin ellas el modo público no compila.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CAMINOS, IDIOMAS } from "./paginas.mjs";
import { OUT, PUBLICO, SITIO } from "./salida.mjs";

export function leerUrlSitio(env) {
  const bruto = (env.KANTEN_URL_SITIO ?? "").trim() || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL.trim()}` : "");
  if (!bruto) return null;
  try {
    const u = new URL(bruto);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return `${u.origin}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ruta = (idioma, camino) => (camino ? `/${idioma}/${camino}` : `/${idioma}`).replace(/\/?$/, "/");

export function generarRobots(base) {
  return `# Sitio en construcción en modo público: se permite indexar todo.\nUser-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`;
}

export function generarSitemap(base, caminos = CAMINOS, idiomas = IDIOMAS) {
  const urls = [];
  for (const idioma of idiomas) {
    for (const camino of caminos) {
      const alternativas = [
        ...idiomas.map((i) => `    <xhtml:link rel="alternate" hreflang="${esc(i)}" href="${esc(base + ruta(i, camino))}"/>`),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(base + ruta(idiomas[0], camino))}"/>`,
      ];
      urls.push(`  <url>\n    <loc>${esc(base + ruta(idioma, camino))}</loc>\n${alternativas.join("\n")}\n  </url>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}

export function generarRaiz(base, nombre, idioma = IDIOMAS[0]) {
  return `<!doctype html>
<html lang="${idioma}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="0; url=/${idioma}/">
<link rel="canonical" href="${esc(base)}/${idioma}/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<title>${esc(nombre)}</title>
<style>body{font-family:system-ui,sans-serif;margin:3rem 1rem;color:#12262B}a{color:#0B7A6F}</style>
</head>
<body>
<p>Redirigiendo a la versión en español. Si no ocurre, <a href="/${idioma}/">entra aquí</a>.</p>
</body>
</html>
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (!PUBLICO) {
    console.log("Modo prototipo privado: robots.txt e index.html se dejan como están (noindex).");
  } else {
    const base = leerUrlSitio(process.env);
    if (!base) {
      console.error("Modo público sin dirección del sitio: define KANTEN_URL_SITIO (por ejemplo https://tu-dominio.es).");
      process.exit(1);
    }
    const marca = JSON.parse(readFileSync(join(SITIO, "src", "generado", "marca.json"), "utf8"));
    writeFileSync(join(OUT, "robots.txt"), generarRobots(base));
    writeFileSync(join(OUT, "sitemap.xml"), generarSitemap(base));
    writeFileSync(join(OUT, "index.html"), generarRaiz(base, marca.completo));
    console.log(`Modo público: robots.txt, sitemap.xml (${CAMINOS.length * IDIOMAS.length} páginas) e index.html escritos para ${base}`);
  }
}
