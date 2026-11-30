import type { Metadata } from "next";
import { CabezaPagina } from "../../../../componentes/Bloques";
import { Icono } from "../../../../componentes/Iconos";
import { idiomas, mensajes } from "../../../../lib/i18n";
import { PUBLICO } from "../../../../lib/modo";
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
  const m = mensajes(locale);
  return metaPagina(locale, `legal/${pagina}`, { title: `${d.titulo} ${m.legal.sufijoBorrador}`, description: d.descripcion });
}

export default async function Legal({ params }: P) {
  const { locale, pagina } = await params;
  const m = mensajes(locale);
  const d = m.legal.paginas[pagina as Clave];
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={m.legal.etiqueta} titulo={d.titulo} migas={[{ texto: m.legal.etiqueta }, { texto: d.titulo }]} />
      <section className="seccion">
        <div className="contenedor texto-legal">
          <p className="banda-borrador" role="note" data-prueba="borrador">
            <Icono nombre="aviso" />
            {m.legal.borrador}
          </p>
          {PUBLICO && pagina === "aviso-legal" ? (
            <p className="banda-borrador" role="note" data-prueba="aviso-pendiente">
              <Icono nombre="aviso" />
              {m.legal.avisoPendiente}
            </p>
          ) : null}
          {d.secciones.map((s) => (
            <section key={s.h}>
              <h2>{s.h}</h2>
              <p>{s.p}</p>
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
