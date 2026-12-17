import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import "./globals.css";
import "./tailwind.css";
import { ProveedorSesion } from "@/lib/sesion";
import { GUION_TEMA } from "@/lib/tema";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Meta");
  return {
    title: t("title"),
    description: t("description"),
    applicationName: "Kanten Ops",
  };
}

export const viewport: Viewport = {
  // Color provisional. Se sustituye por el de la identidad de marca cuando se aplique.
  themeColor: "#0b7a6f",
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
      </head>
      <body>
        <NextIntlClientProvider messages={messages}>
          <ProveedorSesion>{children}</ProveedorSesion>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
