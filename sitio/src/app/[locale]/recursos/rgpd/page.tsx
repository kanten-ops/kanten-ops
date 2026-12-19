import "../../../rgpd.css";
import type { Metadata } from "next";
import Link from "../../../../componentes/Enlace";
import { CabezaPagina, LlamadaDemo } from "../../../../componentes/Bloques";
import { Texto } from "../../../../componentes/ContenidoMd";
import { Icono } from "../../../../componentes/Iconos";
import { mensajes, ruta } from "../../../../lib/i18n";
import { datosRgpd, descargasRgpd, documentosRgpd } from "../../../../lib/rgpd";
import { metaPagina } from "../../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const t = mensajes(locale).rgpd;
  return metaPagina(locale, "recursos/rgpd", { title: t.titulo, description: t.descripcion });
}

export default async function IndiceRgpd({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const t = m.rgpd;
  const total = documentosRgpd.length;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={t.etiqueta} titulo={t.h1} intro={t.intro} migas={[{ texto: m.nav.recursos.titulo, href: "recursos" }, { texto: t.etiqueta }]}>
        <p className="rg-aviso">{datosRgpd.aviso}</p>
      </CabezaPagina>

      <section className="seccion" aria-labelledby="plantillas">
        <div className="contenedor">
          <h2 id="plantillas" className="sr-only">
            {t.etiqueta}
          </h2>
          <ol className="rg-tarjetas">
            {documentosRgpd.map((d) => {
              const doc = t.docs[d.id as keyof typeof t.docs];
              const dl = descargasRgpd(d);
              return (
                <li className="rg-tarjeta" key={d.id}>
                  <span className="rg-num">{t.numero.replace("{n}", String(d.orden)).replace("{total}", String(total))}</span>
                  <h3>
                    <Link href={ruta(locale, `recursos/rgpd/${d.id}`)}>{doc.corto}</Link>
                  </h3>
                  <p>{d.descripcion}</p>
                  <p className="rg-quien">
                    <b>{t.tarjetaQuien}.</b> {d.quien_lo_rellena}
                  </p>
                  <div className="rg-acciones">
                    <Link className="btn btn-secundario" href={ruta(locale, `recursos/rgpd/${d.id}`)}>
                      {t.verPlantilla}
                      <Icono nombre="flecha" />
                    </Link>
                    <span className="rg-dl">
                      {t.descargar}{" "}
                      <a className="enlace-discreto" href={dl.html} download>
                        HTML
                      </a>
                      {" · "}
                      <a className="enlace-discreto" href={dl.md} download>
                        Markdown
                      </a>
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="nota" style={{ marginTop: 20 }}>
            {t.descargaAyuda}
          </p>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="rol">
        <div className="contenedor">
          <div className="caja-nota" style={{ maxWidth: 820 }}>
            <h2 id="rol" style={{ fontSize: "1.5rem" }}>
              {t.rolTitulo}
            </h2>
            <p style={{ margin: 0 }}>{datosRgpd.rol_opskron}</p>
          </div>
        </div>
      </section>

      <section className="seccion" aria-labelledby="marcas">
        <div className="contenedor">
          <h2 id="marcas">{t.marcasTitulo}</h2>
          <p className="nota" style={{ marginBottom: 16 }}>
            {t.marcasTexto}
          </p>
          <ul className="rg-lista">
            {(Object.entries(datosRgpd.marcas) as [string, string][]).map(([k, v]) => (
              <li key={k}>
                <span className="rg-marca" data-marca={k}>
                  {k}
                </span>{" "}
                {v}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="fuentes">
        <div className="contenedor">
          <h2 id="fuentes">{t.fuentesHubTitulo}</h2>
          <p className="nota" style={{ marginBottom: 20 }}>
            {t.fuentesHubTexto}
          </p>
          <ul className="rg-fuentes">
            {datosRgpd.fuentes.map((f) => (
              <li key={f.id}>
                <strong>
                  {f.nombre} <span className="rg-marca" data-marca={f.marca}>{f.marca}</span>
                </strong>
                <p>{f.detalle}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="seccion" aria-labelledby="sitio">
        <div className="contenedor">
          <h2 id="sitio">{t.sitioTitulo}</h2>
          <p style={{ color: "var(--texto-2)", maxWidth: "62ch" }}>
            <Texto texto={t.sitioTexto} />
          </p>
          <ul className="rg-enlaces">
            {t.sitioEnlaces.map((e) => (
              <li key={e.href}>
                <Link href={ruta(locale, e.href)}>{e.texto}</Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <LlamadaDemo idioma={locale} titulo={t.ctaTitulo} texto={t.ctaTexto} />
    </>
  );
}
