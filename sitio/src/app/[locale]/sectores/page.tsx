import type { Metadata } from "next";
import { CabezaPagina, LlamadaPiloto } from "../../../componentes/Bloques";
import { Icono, type NombreIcono } from "../../../componentes/Iconos";
import { mensajes } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "sectores", { title: m.sectores.titulo, description: m.sectores.descripcion });
}

const ICONOS: Record<string, NombreIcono> = { limpieza: "escoba", mantenimiento: "llaveInglesa", seguridad: "escudo", instalaciones: "edificio", profesionales: "maletin" };

export default async function Sectores({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const s = m.sectores;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={s.etiqueta} titulo={s.h1} intro={s.intro} migas={[{ texto: s.titulo }]}>
        <p className="mt-5">
          <span className="rotulo-maqueta claro">
            <Icono nombre="info" width={14} height={14} />
            {s.aviso}
          </span>
        </p>
      </CabezaPagina>

      <section className="seccion" aria-label={s.titulo}>
        <div className="contenedor" style={{ display: "grid", gap: 20 }}>
          {s.lista.map((x) => (
            <article className="sector" id={x.id} key={x.id}>
              <div>
                <span className="icono">
                  <Icono nombre={ICONOS[x.id] ?? "edificio"} />
                </span>
                <h2 style={{ fontSize: "1.6rem" }}>{x.titulo}</h2>
                <p>{x.dolor}</p>
                <span className="pildora">{x.lineas}</span>
              </div>
              <div>
                <h3 className="subtitulo-lista">{s.comoTitulo}</h3>
                <ul className="lista-check">
                  {x.como.map((c) => (
                    <li key={c}>
                      <Icono nombre="check" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      <LlamadaPiloto idioma={locale} titulo={s.ctaTitulo} texto={s.ctaTexto} />
    </>
  );
}
