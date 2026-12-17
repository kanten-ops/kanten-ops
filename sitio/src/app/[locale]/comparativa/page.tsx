import type { Metadata } from "next";
import Link from "../../../componentes/Enlace";
import { CabezaPagina, LlamadaDemo } from "../../../componentes/Bloques";
import { Icono } from "../../../componentes/Iconos";
import { mensajes, ruta } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "comparativa", { title: m.comparativa.tituloMeta, description: m.comparativa.descripcion });
}

export default async function Comparativa({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const t = m.comparativa;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={t.etiqueta} titulo={t.h1} intro={t.intro} migas={[{ texto: t.titulo }]} />
      <section className="seccion">
        <div className="contenedor">
          <h2 id="tabla" className="sr-only">
            {t.titulo}
          </h2>
          <div className="tabla-envoltura" tabIndex={0} role="region" aria-label={t.titulo}>
            <table className="tabla-comparativa">
              <thead>
                <tr>
                  <th scope="col">{t.producto}</th>
                  <th scope="col">{t.plan}</th>
                  <th scope="col">{t.precio}</th>
                  <th scope="col">{t.nota}</th>
                  <th scope="col">{t.fuente}</th>
                </tr>
              </thead>
              <tbody>
                <tr className="kanten">
                  <th scope="row">{t.kantenFila}</th>
                  <td>{t.kantenPlanes}</td>
                  <td>{t.kantenPrecio}</td>
                  <td>{t.kantenNota}</td>
                  <td>
                    <Link href={ruta(locale, "precios")}>{m.nav.precios.titulo}</Link>
                  </td>
                </tr>
                {t.filas.map((f) => (
                  <tr key={`${f.producto}-${f.plan}`}>
                    <th scope="row">{f.producto}</th>
                    <td>{f.plan}</td>
                    <td>{f.precio}</td>
                    <td>{f.nota}</td>
                    <td>
                      <a href={f.fuente} rel="noopener noreferrer" target="_blank">
                        {f.fuente.replace(/^https?:\/\//, "")}
                      </a>
                      <br />
                      <span className="nota">
                        {t.consultado} {f.fecha}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="dos-col mt-6" style={{ alignItems: "start" }}>
            <div className="caja-nota">
              <h3>{t.cautelasTitulo}</h3>
              <ul className="lista-check">
                {t.cautelas.map((c) => (
                  <li key={c}>
                    <Icono nombre="info" />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
            <div className="caja-ejemplo">
              <strong>{t.ejemploTitulo}</strong>
              <p>{t.ejemploTexto}</p>
            </div>
          </div>
        </div>
      </section>
      <LlamadaDemo idioma={locale} titulo={t.ctaTitulo} texto={t.ctaTexto} />
    </>
  );
}
