import type { Metadata } from "next";
import { CabezaPagina, LlamadaDemo } from "../../../componentes/Bloques";
import { JsonLd, faqLd } from "../../../componentes/DatosEstructurados";
import { Icono } from "../../../componentes/Iconos";
import { mensajes } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "preguntas-frecuentes", { title: m.faq.tituloMeta, description: m.faq.descripcion });
}

export default async function Faq({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const f = m.faq;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={f.etiqueta} titulo={f.h1} intro={f.intro} migas={[{ texto: m.nav.recursos.titulo }, { texto: f.titulo }]} />
      <JsonLd datos={faqLd(f.lista)} />
      <section className="seccion" aria-label={f.titulo}>
        <div className="contenedor">
          <div className="faq">
            {f.lista.map((x) => (
              <details key={x.p}>
                <summary>
                  {x.p}
                  <Icono nombre="cruz" />
                </summary>
                <div className="respuesta">
                  <p>{x.r}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>
      <LlamadaDemo idioma={locale} />
    </>
  );
}
