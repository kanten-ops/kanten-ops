import type { NextConfig } from "next";

// Prototipo privado del sitio (E1). Exportación estática: no hay servidor en la ruta de lectura.
// Las cabeceras de seguridad (CSP, X-Robots-Tag) las pondrá el alojamiento cuando se apruebe (A4);
// mientras tanto, cada página lleva <meta name="robots" content="noindex, nofollow"> y robots.txt
// prohíbe indexar.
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
  ...(process.env.KANTEN_DESPLIEGUE ? {} : { distDir: "node_modules/.cache/sitio-estatico" }),
  // El sitio es un proyecto aparte dentro del repositorio: su raíz es esta carpeta.
  turbopack: { root: __dirname },
  outputFileTracingRoot: __dirname,
};

export default config;
