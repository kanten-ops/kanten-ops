import type { Metadata } from "next";
import Link from "../../../componentes/Enlace";
import Captura from "../../../componentes/Captura";
import Movil from "../../../componentes/Movil";
import { CabezaPagina, LlamadaDemo } from "../../../componentes/Bloques";
import { Icono } from "../../../componentes/Iconos";
import { mensajes, ruta } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";
import { pagina } from "../../../lib/paginas";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "producto", { title: m.producto.tituloMeta, description: m.producto.descripcion });
}

export default async function Producto({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const t = m.producto;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={t.etiqueta} titulo={t.h1} intro={t.intro} migas={[{ texto: t.titulo }]}>
        <ul className="indice-modulos" aria-label={t.indice}>
          {t.modulos.map((x) => (
            <li key={x.id}>
              <a href={`#${x.id}`}>{x.titulo}</a>
            </li>
          ))}
        </ul>
      </CabezaPagina>
      <div className="contenedor">
        {t.modulos.map((x, n) => (
          <section className="modulo" id={x.id} key={x.id} aria-labelledby={`h-${x.id}`}>
            <div className="modulo-texto">
              <h2 id={`h-${x.id}`}>
                {x.titulo} <span className="pildora">{`${t.enPlan} ${x.plan}`}</span>
              </h2>
              <p className="texto-modulo">{x.texto}</p>
              <ul className="lista-check">
                {x.puntos.map((p) => (
                  <li key={p}>
                    <Icono nombre="check" />
                    {p}
                  </li>
                ))}
              </ul>
              {pagina("producto", x.id) ? (
                <p>
                  <Link className="enlace-flecha" href={ruta(locale, `producto/${x.id}`)}>
                    {m.detalle.leerMas.replace("{titulo}", x.titulo)}
                  </Link>
                </p>
              ) : null}
            </div>
            <div className={`modulo-vistas${x.imagen && x.movil ? " con-movil" : ""}`}>
              {x.imagen ? (
                <div>
                  <p className="etiqueta-vista">{t.consolaEtiqueta}</p>
                  <Captura nombre={x.imagen} alt={x.alt} prioridad={n === 0} tamanos="(min-width: 1000px) 640px, 94vw" />
                </div>
              ) : null}
              {x.movil ? (
                <div>
                  <p className="etiqueta-vista">{t.movilEtiqueta}</p>
                  <Movil nombre={x.movil} alt={x.movilAlt} />
                </div>
              ) : null}
            </div>
          </section>
        ))}
        <p className="nota" style={{ paddingBottom: 24 }}>
          {m.comun.capturaReal}. <Link href={ruta(locale, "precios")}>{m.comun.ctaSecundaria}</Link>
        </p>
      </div>
      <LlamadaDemo idioma={locale} titulo={t.ctaTitulo} texto={t.ctaTexto} />
    </>
  );
}
