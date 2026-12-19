import type { Metadata } from "next";
import "../../../detalle.css";
import Link from "../../../../componentes/Enlace";
import { CabezaPagina, LlamadaDemo } from "../../../../componentes/Bloques";
import { Icono } from "../../../../componentes/Iconos";
import { mensajes, ruta } from "../../../../lib/i18n";
import { metaPagina } from "../../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "seguridad-privacidad/registro-de-jornada", { title: m.jornada.tituloMeta, description: m.jornada.descripcion });
}

// Qué guarda la herramienta del registro de jornada en España, cuánto tiempo, quién responde y por qué los avisos de
// convenio son orientativos. Solo afirma lo que describen las plantillas RGPD y el código leídos, con su fuente y su marca.
export default async function RegistroDeJornada({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const t = m.jornada;
  return (
    <>
      <CabezaPagina
        idioma={locale}
        etiqueta={t.etiqueta}
        titulo={t.h1}
        intro={t.intro}
        migas={[{ texto: m.seguridad.titulo, href: "seguridad-privacidad" }, { texto: t.migas }]}
      />
      <section className="seccion" aria-labelledby="guarda">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="guarda">{t.guardaTitulo}</h2>
          </div>
          <ul className="lista-check" style={{ maxWidth: "70ch" }}>
            {t.guarda.map((x) => (
              <li key={x}>
                <Icono nombre="check" />
                {x}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="seccion seccion-alterna" aria-labelledby="tiempo">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="tiempo">{t.tiempoTitulo}</h2>
            <p>{t.tiempoTexto}</p>
          </div>
          <div className="tabla-envoltura" tabIndex={0} role="region" aria-label={t.tiempoTitulo}>
            <table className="tabla-matriz tabla-jornada">
              <thead>
                <tr>
                  <th scope="col">{t.tiempoColumnas.dato}</th>
                  <th scope="col">{t.tiempoColumnas.plazo}</th>
                  <th scope="col">{t.tiempoColumnas.motivo}</th>
                </tr>
              </thead>
              <tbody>
                {t.tiempo.map((f) => (
                  <tr key={f.dato}>
                    <th scope="row">{f.dato}</th>
                    <td>{f.plazo}</td>
                    <td>{f.motivo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <section className="seccion" aria-labelledby="quien">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="quien">{t.quienTitulo}</h2>
          </div>
          <ul className="lista-check" style={{ maxWidth: "70ch" }}>
            {t.quien.map((x) => (
              <li key={x}>
                <Icono nombre="check" />
                {x}
              </li>
            ))}
          </ul>
          <p className="mt-5">
            <Link className="enlace-flecha" href={ruta(locale, "legal/encargo")}>
              {t.contratoEnlace}
            </Link>
          </p>
        </div>
      </section>
      <section className="seccion seccion-alterna" aria-labelledby="avisos">
        <div className="contenedor">
          <div className="caja-nota" style={{ maxWidth: 820 }}>
            <h2 id="avisos" style={{ fontSize: "1.5rem" }}>
              {t.avisosTitulo}
            </h2>
            <p style={{ margin: 0 }}>{t.avisos}</p>
          </div>
        </div>
      </section>
      <section className="seccion" aria-labelledby="empresa">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="empresa">{t.empresaTitulo}</h2>
          </div>
          <ul className="lista-check" style={{ maxWidth: "70ch" }}>
            {t.empresa.map((x) => (
              <li key={x}>
                <Icono nombre="check" />
                {x}
              </li>
            ))}
          </ul>
          <p className="mt-5">
            <Link className="enlace-flecha" href={ruta(locale, "recursos/rgpd")}>
              {t.plantillasEnlace}
            </Link>
          </p>
        </div>
      </section>
      <section className="seccion seccion-alterna" aria-labelledby="fuentes">
        <div className="contenedor">
          <div className="texto-legal">
            <h2 id="fuentes">{t.fuentesTitulo}</h2>
            <p>{t.fuentesTexto}</p>
            <ul>
              {t.fuentes.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <LlamadaDemo idioma={locale} titulo={t.ctaTitulo} texto={t.ctaTexto} />
    </>
  );
}
