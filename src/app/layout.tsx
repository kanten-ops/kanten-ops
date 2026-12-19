import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import "./globals.css";
import "./tailwind.css";
import { ProveedorSesion } from "@/lib/sesion";
import { GUION_TEMA } from "@/lib/tema";
import { GUION_VISTA_COMPLETA } from "@/lib/marco-movil";
import MarcoMovil from "@/componentes/MarcoMovil";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Meta");
  return {
    title: t("title"),
    description: t("description"),
    applicationName: "OpskrOn",
    // La app está en pruebas con datos de ejemplo: no se indexa hasta que el propietario decida abrirla al público.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  // Color provisional. Se sustituye por el de la identidad de marca cuando se aplique.
  themeColor: "#1d1d1b",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: GUION_TEMA }} />
        <script dangerouslySetInnerHTML={{ __html: GUION_VISTA_COMPLETA }} />
      </head>
      <body>
        <NextIntlClientProvider messages={messages}>
          <ProveedorSesion><MarcoMovil>{children}</MarcoMovil></ProveedorSesion>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
