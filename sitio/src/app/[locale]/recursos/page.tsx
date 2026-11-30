import type { Metadata } from "next";
import Link from "../../../componentes/Enlace";
import { CabezaPagina, enlace } from "../../../componentes/Bloques";
import { Icono } from "../../../componentes/Iconos";
import { mensajes } from "../../../lib/i18n";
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
      <section className="seccion seccion-alterna" aria-labelledby="mas">
        <div className="contenedor">
          <h2 id="mas">{r.masTitulo}</h2>
          <div className="rejilla r3 mt-5">
            {[m.nav.producto.items[1], m.nav.producto.items[2], m.nav.recursos.items[0]].map((x) =>
              x ? (
                <Link className="tarjeta" key={x.href} href={enlace(locale, x.href)}>
                  <h3>{x.titulo}</h3>
                  <p>{x.desc}</p>
                  <span className="mas" style={{ color: "var(--primario-texto)", fontWeight: 600, display: "inline-flex", gap: 6, alignItems: "center" }}>
                    {m.comun.leerMas}
                    <Icono nombre="flecha" width={16} height={16} />
                  </span>
                </Link>
              ) : null,
            )}
          </div>
        </div>
      </section>
    </>
  );
}
