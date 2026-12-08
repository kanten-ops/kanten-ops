import type { MetadataRoute } from "next";

// Necesario para la exportación estática del contenedor (KANTEN_BUILD=app); en la PWA ya era estático.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kanten Ops",
    short_name: "Kanten",
    description: "Operaciones de campo con evidencia que se puede comprobar, también sin conexión.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    // Color provisional, igual que en el diseño base.
    theme_color: "#0b3d4a",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
