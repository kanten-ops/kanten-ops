import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Detalle from "../../../../componentes/Detalle";
import { idiomas } from "../../../../lib/i18n";
import { ids, pagina } from "../../../../lib/paginas";
import { metaPagina } from "../../../../lib/seo";

type P = { params: Promise<{ locale: string; id: string }> };

export function generateStaticParams() {
  return idiomas.flatMap((locale) => ids("captura").map((id) => ({ locale, id })));
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, id } = await params;
  const p = pagina("captura", id);
  if (!p) return {};
  return metaPagina(locale, `captura/${id}`, { title: p.meta.titulo, description: p.meta.descripcion });
}

export default async function Pagina({ params }: P) {
  const { locale, id } = await params;
  const p = pagina("captura", id);
  if (!p) notFound();
  return <Detalle idioma={locale} p={p} />;
}
