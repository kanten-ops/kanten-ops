import type { Metadata } from "next";
import { PUBLICO, urlSitioPublico } from "./modo";
import { idiomas, marca, mensajes, ruta } from "./i18n";

export const IMAGEN_SOCIAL = { ruta: "/og.png", ancho: 1200, alto: 630 } as const;

type Datos = { title: string | { absolute: string }; description: string };

// Metadatos de una página. En el prototipo privado devuelve solo título y descripción (el layout pone
// noindex). En modo público añade canónica, alternativas de idioma, Open Graph y tarjeta social con la
// imagen propia del sitio, sin imágenes de terceros.
export function metaPagina(locale: string, camino: string, d: Datos): Metadata {
  if (!PUBLICO) return { title: d.title, description: d.description };
  const m = mensajes(locale);
  const titulo = typeof d.title === "string" ? `${d.title} · ${marca.completo}` : d.title.absolute;
  const url = ruta(locale, camino);
  const alt = m.meta.imagenAlt;
  return {
    title: d.title,
    description: d.description,
    alternates: {
      canonical: url,
      languages: { ...Object.fromEntries(idiomas.map((i) => [i, ruta(i, camino)])), "x-default": ruta(idiomas[0], camino) },
    },
    openGraph: {
      type: "website",
      siteName: marca.completo,
      locale: m.meta.idioma,
      url,
      title: titulo,
      description: d.description,
      images: [{ url: IMAGEN_SOCIAL.ruta, width: IMAGEN_SOCIAL.ancho, height: IMAGEN_SOCIAL.alto, alt }],
    },
    twitter: { card: "summary_large_image", title: titulo, description: d.description, images: [{ url: IMAGEN_SOCIAL.ruta, alt }] },
  };
}

export function baseMetadatos(): URL | undefined {
  return PUBLICO ? new URL(urlSitioPublico()) : undefined;
}
