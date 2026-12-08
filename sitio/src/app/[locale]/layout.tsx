import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import Cabecera, { type DatosCabecera } from "../../componentes/Cabecera";
import { BarraEstado, Pie } from "../../componentes/Bloques";
import Movimiento from "../../componentes/Movimiento";
import { idiomas, marca, mensajes } from "../../lib/i18n";
import { PUBLICO } from "../../lib/modo";
import { baseMetadatos } from "../../lib/seo";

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
    // Prototipo privado (predeterminado): nada se indexa. En modo público (KANTEN_PUBLICO=1) no se emite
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0C1A1E" },
  ],
};

const ICONOS: Record<string, DatosCabecera["grupos"][number]["iconos"]> = {
  producto: ["paquete", "ruta", "escudo", "toque", "registro", "calendario"],
  sectores: ["escoba", "llaveInglesa", "escudo", "edificio", "maletin"],
  recursos: ["info", "registro", "equipo"],
};

export default async function LayoutIdioma({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = mensajes(locale);
  const datos: DatosCabecera = {
    idioma: locale,
    marca: { nombre: marca.nombre, sufijo: marca.sufijo, provisional: marca.provisional },
    textos: {
      abrirMenu: m.comun.abrirMenu,
      cerrarMenu: m.comun.cerrarMenu,
      menuPrincipal: m.comun.menuPrincipal,
      cta: m.comun.cta,
      inicio: m.comun.inicio,
      nombreProvisional: m.comun.nombreProvisional,
    },
    grupos: [
      { id: "producto", titulo: m.nav.producto.titulo, items: m.nav.producto.items, iconos: ICONOS.producto ?? [], columnas: true },
      { id: "sectores", titulo: m.nav.sectores.titulo, items: m.nav.sectores.items, iconos: ICONOS.sectores ?? [] },
      { id: "recursos", titulo: m.nav.recursos.titulo, items: m.nav.recursos.items, iconos: ICONOS.recursos ?? [] },
    ],
    precios: m.nav.precios,
  };
  return (
    <html lang={locale}>
      <body>
        <a className="saltar" href="#contenido">
          {m.comun.saltar}
        </a>
        <BarraEstado idioma={locale} />
        <Movimiento />
        <Cabecera datos={datos} />
        <main id="contenido" tabIndex={-1}>
          {children}
        </main>
        <Pie idioma={locale} />
      </body>
    </html>
  );
}
