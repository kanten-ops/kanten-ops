import type { NextConfig } from "next";

// Prototipo privado del sitio (E1), con un modo público opcional (KANTEN_PUBLICO=1, ver src/lib/modo.ts). Exportación estática: no hay servidor en la ruta de lectura.
// Las cabeceras de seguridad (CSP, X-Robots-Tag) las pone el alojamiento (vercel.json en el prototipo
// privado, vercel.publico.json en modo público). En el prototipo cada página lleva
// <meta name="robots" content="noindex, nofollow"> y robots.txt prohíbe indexar; en modo público no.
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  poweredByHeader: false,
  reactStrictMode: true,
  images: { unoptimized: true },
  // La exportación estática va a node_modules/.cache/sitio-estatico, carpeta que el ESLint y el
  // TypeScript de la raíz del repositorio ya ignoran, sin tocar su configuración. Los intermedios
  // que Next deja en .next los borra scripts/limpiar-intermedios.mjs al terminar la compilación.
  // Con KANTEN_DESPLIEGUE=vercel la exportación va a la carpeta estándar `out`, que es la que publica Vercel.
  // El modo público (KANTEN_PUBLICO=1) usa una carpeta distinta para no pisar la exportación del prototipo.
  ...(process.env.KANTEN_DESPLIEGUE
    ? {}
    : { distDir: process.env.KANTEN_PUBLICO === "1" ? "node_modules/.cache/sitio-estatico-publico" : "node_modules/.cache/sitio-estatico" }),
  // El sitio es un proyecto aparte dentro del repositorio: su raíz es esta carpeta.
  turbopack: { root: __dirname },
  outputFileTracingRoot: __dirname,
};

export default config;
