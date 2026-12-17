import type { Metadata } from "next";
import Captura from "../../../componentes/Captura";
import { CabezaPagina, LlamadaDemo } from "../../../componentes/Bloques";
import { Icono } from "../../../componentes/Iconos";
import { mensajes } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "sectores", { title: m.sectores.tituloMeta, description: m.sectores.descripcion });
}

export default async function Sectores({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const s = m.sectores;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={s.etiqueta} titulo={s.h1} intro={s.intro} migas={[{ texto: s.titulo }]} />
      <div className="contenedor">
        {s.lista.map((x, n) => (
          <section className="sector" id={x.id} key={x.id} aria-labelledby={`h-${x.id}`}>
            <div>
              <h2 id={`h-${x.id}`}>{x.titulo}</h2>
              <p>{x.texto}</p>
              <ul className="lista-check">
                {x.puntos.map((p) => (
                  <li key={p}>
                    <Icono nombre="check" />
                    {p}
                  </li>
                ))}
              </ul>
              <p className="nota" style={{ marginTop: 16 }}>
                <strong>{s.modulosEtiqueta}:</strong> {x.modulos.join(", ")}.
              </p>
            </div>
            <Captura nombre={x.imagen} alt={x.alt} prioridad={n === 0} tamanos="(min-width: 900px) 640px, 94vw" />
          </section>
        ))}
        <p className="nota" style={{ paddingBottom: 24 }}>
          {s.aviso}
        </p>
      </div>
      <LlamadaDemo idioma={locale} titulo={s.ctaTitulo} texto={s.ctaTexto} />
    </>
  );
}
