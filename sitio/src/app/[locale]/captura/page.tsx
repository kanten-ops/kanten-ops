import type { Metadata } from "next";
import HubDetalle, { metaHub } from "../../../componentes/HubDetalle";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  return metaPagina(locale, "captura", metaHub(locale, "captura"));
}

export default async function Hub({ params }: P) {
  const { locale } = await params;
  return <HubDetalle idioma={locale} tipo="captura" />;
}
