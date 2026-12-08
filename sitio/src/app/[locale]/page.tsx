import type { Metadata } from "next";
import Link from "../../componentes/Enlace";
import MaquetaFichaje from "../../componentes/MaquetaFichaje";
import FondoRed from "../../componentes/FondoRed";
import { Cadena, Cifras, Familia, SinRed } from "../../componentes/SeccionesInicio";
import { LlamadaPiloto } from "../../componentes/Bloques";
import { Icono } from "../../componentes/Iconos";
import { ICONOS_LINEA } from "../../lib/iconos-lineas";
import { marca, mensajes, ruta } from "../../lib/i18n";
import { metaPagina } from "../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "", { title: { absolute: `${marca.completo}: ${marca.descriptor}` }, description: m.inicio.descripcion });
}

export default async function Inicio({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const i = m.inicio;

  return (
    <>
      <section className="hero">
        <FondoRed />
        <div className="contenedor hero-grid">
          <div>
            <span className="etiqueta">{i.heroEtiqueta}</span>
            <h1>{i.heroTitulo}</h1>
            <p className="hero-texto">{i.heroTexto}</p>
            <ul className="hero-puntos">
              {i.heroPuntos.map((p) => (
                <li key={p}>
                  <Icono nombre="check" />
                  {p}
                </li>
              ))}
            </ul>
            <div className="hero-ctas">
              <Link className="btn btn-primario" href={ruta(locale, "pilotos")}>
                {m.comun.cta}
                <Icono nombre="flecha" />
              </Link>
              <Link className="btn btn-secundario" href={ruta(locale, "como-funciona")}>
                {m.comun.ctaSecundaria}
              </Link>
            </div>
          </div>
          <MaquetaFichaje t={i.maqueta} />
        </div>
      </section>

      <section className="seccion" style={{ paddingTop: 40, paddingBottom: 0 }} aria-labelledby="estado">
        <div className="contenedor">
          <div className="aviso-estado">
            <Icono nombre="info" />
            <div>
              <h2 id="estado">{i.estadoTitulo}</h2>
              <p>{i.estadoTexto}</p>
            </div>
            <Link className="btn btn-secundario" href={ruta(locale, "pilotos")}>
              {i.pilotoCta}
            </Link>
          </div>
        </div>
      </section>

      <Familia i={i} />

      <section className="seccion" aria-labelledby="lineas">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <span className="etiqueta">{i.lineasEtiqueta}</span>
            <h2 id="lineas">{i.lineasTitulo}</h2>
            <p>{i.lineasTexto}</p>
          </div>
          <div className="rejilla r3">
            {m.lineas.map((l) => (
              <Link key={l.id} href={`${ruta(locale, "producto")}#${l.id}`} className={`tarjeta tarjeta-linea${l.id === "l6" ? " apagada" : ""}`}>
                <div className="cabeza">
                  <span className="icono" style={{ marginBottom: 0 }}>
                    <Icono nombre={ICONOS_LINEA[l.id] ?? "toque"} />
                  </span>
                  <span className="codigo-linea">{l.codigo}</span>
                </div>
                <h3>{l.titulo}</h3>
                <p>{l.corto}</p>
                <span className="mas">
                  {m.comun.leerMas}
                  <Icono nombre="flecha" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="pasos">
        <div className="contenedor">
          <div className="cabeza-seccion centro">
            <span className="etiqueta">{i.pasosEtiqueta}</span>
            <h2 id="pasos">{i.pasosTitulo}</h2>
          </div>
          <ol className="pasos" style={{ listStyle: "none" }}>
            {i.pasos.map((p, n) => (
              <li className="paso" key={p.titulo}>
                <span className="num" aria-hidden="true">
                  {n + 1}
                </span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ol>
          <p className="centro mt-5">
            <Link className="btn btn-secundario" href={ruta(locale, "como-funciona")}>
              {m.comun.ctaSecundaria}
              <Icono nombre="flecha" />
            </Link>
          </p>
        </div>
      </section>

      <Cadena i={i} />

      <SinRed i={i} />

      <section className="seccion" aria-labelledby="para-quien">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <span className="etiqueta">{i.paraQuienEtiqueta}</span>
            <h2 id="para-quien">{i.paraQuienTitulo}</h2>
          </div>
          <div className="rejilla r3">
            {i.paraQuien.map((p, n) => (
              <div className="perfil" key={p.titulo}>
                <span className="pildora">{p.titulo}</span>
                <p className="pregunta">
                  <Icono nombre={(["maletin", "edificio", "escudo"] as const)[n] ?? "persona"} width={22} height={22} style={{ display: "inline", verticalAlign: "-4px", marginRight: 8, color: "var(--primario-texto)" }} />
                  {p.pregunta}
                </p>
                <p>{p.respuesta}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Cifras i={i} />

      <section className="seccion banda" aria-labelledby="limites">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <span className="etiqueta">{i.limitesEtiqueta}</span>
            <h2 id="limites">{i.limitesTitulo}</h2>
            <p>{i.limitesTexto}</p>
          </div>
          <ul className="limites">
            {i.limites.map((l) => (
              <li key={l}>
                <Icono nombre="aviso" />
                <span>{l}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5">
            <Link className="btn btn-secundario" href={ruta(locale, "seguridad-privacidad")}>
              {m.seguridad.titulo}
              <Icono nombre="flecha" />
            </Link>
          </p>
        </div>
      </section>

      <LlamadaPiloto idioma={locale} cta={i.pilotoCta} />
    </>
  );
}
