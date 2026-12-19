import { randomUUID } from "node:crypto";
import withSerwistInit from "@serwist/next";
import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

// Dos modos de compilación con el mismo código:
//   - PWA (por defecto): servidor de Next, service worker de Serwist y cabeceras de seguridad.
//   - Contenedor (OPS_BUILD=app): exportación estática que Capacitor empaqueta en la app
//     de iPhone y Android. No hay servidor, así que no hay cabeceras ni service worker; la
//     seguridad del contenedor la da la configuración nativa (nota T_apps_nativas, sección 9).
const esContenedor = process.env.OPS_BUILD === "app";

// Idioma único por ahora: castellano. Sin rutas por idioma.
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // La cámara y el micrófono se pedirán por función cuando existan. La ubicación la usa la app del
  // trabajador solo en el instante de fichar y solo en esta misma web (geocerca configurable por sede).
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
];

const comun: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // El indicador de desarrollo tapa la barra inferior de la app móvil y los recorridos de navegador.
  devIndicators: false,
};

function configuracionPwa() {
  // Service worker de la PWA. Se desactiva en desarrollo para no servir copias antiguas.
  const withSerwist = withSerwistInit({
    swSrc: "src/app/sw.ts",
    swDest: "public/sw.js",
    disable: process.env.NODE_ENV === "development",
    // Por defecto Serwist recarga la página al volver la red: la app ya sincroniza sola al volver y una
    // recarga perdería lo que la persona estuviera escribiendo.
    reloadOnOnline: false,
    // Las pantallas de la app del trabajador se guardan al instalar el service worker: así se abre la
    // app sin red aunque la persona solo las haya visitado navegando dentro de la propia app.
    additionalPrecacheEntries: ["/~offline", "/acceso", "/app", "/app/planificacion", "/app/fichaje", "/app/solicitudes", "/app/intercambios", "/app/cuenta", "/app/datos", "/privacidad"]
      .map((url) => ({ url, revision: randomUUID() })),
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
    // Lo lee el código de cliente para activar los ajustes propios del contenedor (rescate de ruta, plugins).
    env: { NEXT_PUBLIC_OPS_APP: "1" },
  };
  return withNextIntl(nextConfig);
}

export default esContenedor ? configuracionContenedor() : configuracionPwa();
