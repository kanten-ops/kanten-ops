import type { Metadata } from "next";
import { CabezaPagina } from "../../../../componentes/Bloques";
import { Icono } from "../../../../componentes/Iconos";
import { idiomas, mensajes } from "../../../../lib/i18n";
import { crearLegal } from "../../../../lib/legal";
import { datosEntidad } from "../../../../lib/entidad";
import { metaPagina } from "../../../../lib/seo";

type P = { params: Promise<{ locale: string; pagina: string }> };
type Clave = keyof ReturnType<typeof mensajes>["legal"]["paginas"];

export const dynamicParams = false;
export function generateStaticParams() {
  return idiomas.flatMap((locale) => Object.keys(mensajes(locale).legal.paginas).map((pagina) => ({ locale, pagina })));
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, pagina } = await params;
  const d = mensajes(locale).legal.paginas[pagina as Clave];
  return metaPagina(locale, `legal/${pagina}`, { title: d.titulo, description: d.descripcion });
}

export default async function Legal({ params }: P) {
  const { locale, pagina } = await params;
  const m = mensajes(locale);
  const d = m.legal.paginas[pagina as Clave];
  const secciones = crearLegal(datosEntidad)[pagina] ?? [];
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={m.legal.etiqueta} titulo={d.titulo} migas={[{ texto: m.legal.etiqueta }, { texto: d.titulo }]} />
      <section className="seccion">
        <div className="contenedor">
          <div className="texto-legal">
            <p className="nota">
              <time dateTime="2026-12-19" data-prueba="version-legal">
                {"version" in d ? d.version : m.legal.version}
              </time>
            </p>
            {"aviso" in d ? (
              <p className="banda-borrador" role="note" data-prueba="aviso-borrador">
                <Icono nombre="aviso" />
                <span>{d.aviso}</span>
              </p>
            ) : null}
            {secciones.map((s) => (
              <section key={s.h}>
                <h2>{s.h}</h2>
                {s.p.map((t) => (
                  <p key={t}>{t}</p>
                ))}
                {s.lista && s.lista.length > 0 ? (
                  <ul>
                    {s.lista.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                ) : null}
                {s.datos && s.datos.length > 0 ? (
                  <dl className="datos-titular">
                    {s.datos.map((x) => (
                      <div key={x.etiqueta}>
                        <dt>{x.etiqueta}</dt>
                        <dd>{x.valor}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </section>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
