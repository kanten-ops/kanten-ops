import type { Metadata } from "next";
import Link from "../../../componentes/Enlace";
import { CabezaPagina } from "../../../componentes/Bloques";
import { mensajes, ruta } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "recursos", { title: m.recursos.titulo, description: m.recursos.descripcion });
}

export default async function Recursos({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const r = m.recursos;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={r.etiqueta} titulo={r.h1} intro={r.intro} migas={[{ texto: m.nav.recursos.titulo }, { texto: r.titulo }]} />
      <section className="seccion" aria-label={r.titulo}>
        <div className="contenedor">
          <dl className="glosario">
            {r.terminos.map((x) => (
              <div key={x.t}>
                <dt>{x.t}</dt>
                <dd>{x.d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className="seccion" aria-labelledby="rgpd">
        <div className="contenedor">
          <h2 id="rgpd">{r.rgpdTitulo}</h2>
          <p style={{ color: "var(--texto-2)", maxWidth: "68ch" }}>{r.rgpdTexto}</p>
          <p>
            <Link className="enlace-flecha" href={ruta(locale, "recursos/rgpd")}>
              {r.rgpdEnlace}
            </Link>
          </p>
        </div>
      </section>
      <section className="seccion seccion-alterna" aria-labelledby="mas">
        <div className="contenedor">
          <h2 id="mas">{r.masTitulo}</h2>
          <p style={{ color: "var(--texto-2)" }}>{r.masTexto}</p>
        </div>
      </section>
    </>
  );
}
