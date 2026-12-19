import type { Metadata } from "next";
import Link from "../../../componentes/Enlace";
import { CabezaPagina, LlamadaDemo } from "../../../componentes/Bloques";
import { contacto } from "../../../lib/contacto";
import { Icono, type NombreIcono } from "../../../componentes/Iconos";
import { mensajes, ruta } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "seguridad-privacidad", { title: m.seguridad.tituloMeta, description: m.seguridad.descripcion });
}

export default async function Seguridad({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const t = m.seguridad;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={t.etiqueta} titulo={t.h1} intro={t.intro} migas={[{ texto: t.titulo }]} />
      <section className="seccion" aria-labelledby="medidas">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="medidas">{t.medidasTitulo}</h2>
          </div>
          <div className="rejilla r3">
            {t.principios.map((p) => (
              <div className="principio" key={p.titulo}>
                <span className="icono">
                  <Icono nombre={p.icono as NombreIcono} />
                </span>
                <div>
                  <h3>{p.titulo}</h3>
                  <p>{p.texto}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="seccion seccion-alterna" aria-labelledby="limites">
        <div className="contenedor">
          <div className="limites-zona">
            <div className="cabeza-seccion">
              <h2 id="limites">{t.limitesTitulo}</h2>
              <p>{t.limitesTexto}</p>
            </div>
            <ul className="limites">
              {t.limites.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <section className="seccion" aria-labelledby="responsabilidad">
        <div className="contenedor">
          <div className="caja-nota" style={{ maxWidth: 820 }}>
            <h2 id="responsabilidad" style={{ fontSize: "1.5rem" }}>
              {t.responsabilidadTitulo}
            </h2>
            <p>{t.responsabilidad}</p>
            <p style={{ margin: 0 }}>
              <Link href={ruta(locale, "legal/privacidad")}>{t.enlaces.privacidad}</Link> · <Link href={ruta(locale, "legal/privacidad-acceso")}>{t.enlaces.acceso}</Link> · <Link href={ruta(locale, "legal/terminos")}>{t.enlaces.terminos}</Link>
            </p>
          </div>
        </div>
      </section>
      <section className="seccion" aria-labelledby="jornada">
        <div className="contenedor">
          <div className="llamada">
            <div>
              <h2 id="jornada">{t.jornadaTitulo}</h2>
              <p>{t.jornadaTexto}</p>
            </div>
            <div className="llamada-acciones">
              <Link className="btn btn-secundario" href={ruta(locale, "seguridad-privacidad/registro-de-jornada")}>
                {t.jornadaEnlace}
                <Icono nombre="flecha" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section className="seccion seccion-alterna" aria-labelledby="vulnerabilidades" data-prueba="aviso-vulnerabilidades">
        <div className="contenedor">
          <div className="caja-nota" style={{ maxWidth: 820 }}>
            <h2 id="vulnerabilidades" style={{ fontSize: "1.5rem" }}>
              {t.avisoVuln}
            </h2>
            <p>{t.avisoVulnTexto.replace("{correo}", contacto.correos.seguridad)}</p>
            <p style={{ margin: 0 }}>
              <a href={`mailto:${contacto.correos.seguridad}`}>{contacto.correos.seguridad}</a> · <a href="/.well-known/security.txt">{t.avisoVulnEnlace}</a>
            </p>
          </div>
        </div>
      </section>
      <section className="seccion seccion-alterna" aria-labelledby="rgpd">
        <div className="contenedor">
          <div className="llamada">
            <div>
              <h2 id="rgpd">{t.rgpdTitulo}</h2>
              <p>{t.rgpdTexto}</p>
            </div>
            <div className="llamada-acciones">
              <Link className="btn btn-primario" href={ruta(locale, "recursos/rgpd")}>
                {t.rgpdEnlace}
                <Icono nombre="flecha" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <LlamadaDemo idioma={locale} titulo={t.ctaTitulo} texto={t.ctaTexto} />
    </>
  );
}
