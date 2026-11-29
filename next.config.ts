import { randomUUID } from "node:crypto";
import withSerwistInit from "@serwist/next";
import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

// Dos modos de compilación con el mismo código:
//   - PWA (por defecto): servidor de Next, service worker de Serwist y cabeceras de seguridad.
//   - Contenedor (KANTEN_BUILD=app): exportación estática que Capacitor empaqueta en la app
//     de iPhone y Android. No hay servidor, así que no hay cabeceras ni service worker; la
//     seguridad del contenedor la da la configuración nativa (nota T_apps_nativas, sección 9).
const esContenedor = process.env.KANTEN_BUILD === "app";

// Idioma único por ahora: castellano. Sin rutas por idioma.
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // La cámara y el NFC se pedirán por función cuando existan. Hoy no se usa nada.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const comun: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
};

function configuracionPwa() {
  // Service worker de la PWA. Se desactiva en desarrollo para no servir copias antiguas.
  const withSerwist = withSerwistInit({
    swSrc: "src/app/sw.ts",
    swDest: "public/sw.js",
    disable: process.env.NODE_ENV === "development",
    additionalPrecacheEntries: [{ url: "/~offline", revision: randomUUID() }],
  });
  const nextConfig: NextConfig = {
    ...comun,
    async headers() {
      return [{ source: "/:path*", headers: securityHeaders }];
    },
  };
  return withNextIntl(withSerwist(nextConfig));
}

function configuracionContenedor() {
  const nextConfig: NextConfig = {
    ...comun,
    output: "export",
    // Directorio propio para no pisar la compilación de la PWA (.next). Capacitor lee de aquí (webDir).
    distDir: "out-app",
    // La optimización de imágenes necesita servidor.
    images: { unoptimized: true },
    trailingSlash: true,
  };
  return withNextIntl(nextConfig);
}

export default esContenedor ? configuracionContenedor() : configuracionPwa();
