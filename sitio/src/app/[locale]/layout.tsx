import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import Cabecera, { type DatosCabecera } from "../../componentes/Cabecera";
import { Pie } from "../../componentes/Bloques";
import Movimiento from "../../componentes/Movimiento";
import Animaciones from "../../componentes/Animaciones";
import AsistenteCarga from "../../componentes/AsistenteCarga";
import textosAsistente from "../../datos/asistente.json";
import { idiomas, marca, mensajes, ruta } from "../../lib/i18n";
import { PUBLICO } from "../../lib/modo";
import { datosEntidad } from "../../lib/entidad";
import { pendiente } from "../../lib/legal";
import { baseMetadatos } from "../../lib/seo";
import { urlSitioPublico } from "../../lib/modo";

export const dynamicParams = false;
export function generateStaticParams() {
  return idiomas.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return {
    title: { default: `${marca.completo}: ${marca.descriptor}`, template: `%s · ${marca.completo}` },
    description: m.meta.descripcionSitio,
    metadataBase: baseMetadatos(),
    // Prototipo privado (predeterminado): nada se indexa. En modo público (OPS_PUBLICO=1) no se emite
    // ninguna etiqueta robots y el sitio queda indexable, como ordenó el propietario (D-068).
    robots: PUBLICO ? undefined : { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
        { url: "/favicon.ico", sizes: "any" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#121211" },
  ],
};

const ICONOS: Record<string, DatosCabecera["grupos"][number]["iconos"]> = {
  producto: ["paquete", "toque", "calendario", "registro", "ruta", "maletin", "equipo", "info"],
  sectores: ["escoba", "llaveInglesa", "escudo", "maletin"],
  recursos: ["registro", "escudo", "candado", "info", "equipo"],
};

export default async function LayoutIdioma({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = mensajes(locale);
  const datos: DatosCabecera = {
    idioma: locale,
    marca: { nombre: marca.nombre, sufijo: marca.sufijo },
    textos: {
      abrirMenu: m.comun.abrirMenu,
      cerrarMenu: m.comun.cerrarMenu,
      menuPrincipal: m.comun.menuPrincipal,
      cta: m.comun.cta,
      empezarHref: m.comun.empezarHref,
      inicio: m.comun.inicio,
      acceder: m.comun.acceder,
      accederHref: m.comun.accederHref,
      probar: m.comun.ctaProbar,
      probarHref: ruta(locale, m.comun.probarHref),
      hablar: m.comun.ctaDemo,
      hablarHref: ruta(locale, "demo"),
      accesoAntes: m.comun.accesoAntes,
      accesoEnlace: m.comun.accesoEnlace,
      accesoHref: ruta(locale, m.comun.accesoHref),
    },
    grupos: [
      { id: "producto", titulo: m.nav.producto.titulo, items: m.nav.producto.items, iconos: ICONOS.producto ?? [], columnas: true },
      { id: "sectores", titulo: m.nav.sectores.titulo, items: m.nav.sectores.items, iconos: ICONOS.sectores ?? [] },
      { id: "recursos", titulo: m.nav.recursos.titulo, items: m.nav.recursos.items, iconos: ICONOS.recursos ?? [] },
    ],
    precios: m.nav.precios,
  };
  // Datos estructurados solo en modo público: el sitio y la organización con lo que se sabe (nombre,
  // dirección web y logotipo). No se declaran dirección, teléfono, valoraciones ni redes sociales que no existen.
  const base = PUBLICO ? urlSitioPublico() : "";
  const datosEstructurados = PUBLICO
    ? JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "@id": `${base}/#organizacion`, name: marca.completo, legalName: pendiente(datosEntidad.razonSocial) ? undefined : datosEntidad.razonSocial, url: `${base}/`, logo: `${base}/apple-touch-icon.png` },
          { "@type": "WebSite", "@id": `${base}/#sitio`, name: marca.completo, url: `${base}/${locale}/`, inLanguage: locale, description: m.meta.descripcionSitio, publisher: { "@id": `${base}/#organizacion` } },
        ],
      })
    : null;
  return (
    <html lang={locale}>
      <body>
        {datosEstructurados ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: datosEstructurados.replace(/</g, "\\u003c") }} /> : null}
        <a className="saltar" href="#contenido">
          {m.comun.saltar}
        </a>
        <Movimiento />
        <Animaciones textos={{ pausar: m.comun.animPausar, reanudar: m.comun.animReanudar }} />
        <Cabecera datos={datos} />
        <main id="contenido" tabIndex={-1}>
          {children}
        </main>
        <Pie idioma={locale} />
        <AsistenteCarga idioma={locale} etiqueta={textosAsistente.boton} aria={textosAsistente.botonAria} />
      </body>
    </html>
  );
}
