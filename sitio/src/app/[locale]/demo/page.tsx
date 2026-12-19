import type { Metadata } from "next";
import Link from "../../../componentes/Enlace";
import FormularioDemo from "../../../componentes/FormularioDemo";
import { CabezaPagina } from "../../../componentes/Bloques";
import { Icono, type NombreIcono } from "../../../componentes/Iconos";
import { mensajes, ruta } from "../../../lib/i18n";
import { correoContacto } from "../../../lib/entidad";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "demo", { title: m.demo.tituloMeta, description: m.demo.descripcion });
}

const ICONOS: NombreIcono[] = ["toque", "reloj", "check"];

export default async function Demo({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const p = m.demo;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={p.etiqueta} titulo={p.h1} intro={p.intro} migas={[{ texto: p.titulo }]} />
      <section className="seccion" aria-label={p.titulo}>
        <div className="contenedor">
          <div className="caja-probar">
            <div>
              <h2>{p.probarTitulo}</h2>
              <p>{p.probarTexto}</p>
            </div>
            <Link className="btn btn-primario" href={ruta(locale, m.comun.probarHref)}>
              {p.probarEnlace}
              <Icono nombre="flecha" />
            </Link>
          </div>
          <div className="rejilla r3">
            {p.bloques.map((b, i) => (
              <div className="tarjeta" key={b.titulo}>
                <span className="icono">
                  <Icono nombre={ICONOS[i] ?? "info"} />
                </span>
                <h2 style={{ fontSize: "1.2rem", fontWeight: 500 }}>{b.titulo}</h2>
                <p>{b.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="seccion seccion-alterna" aria-labelledby="formulario">
        <div className="contenedor form-envoltura">
          <div>
            <h2 id="formulario">{p.formTitulo}</h2>
            <h3 className="subtitulo-lista mt-5">{p.procesoTitulo}</h3>
            <ol className="proceso">
              {p.proceso.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </div>
          <FormularioDemo
            modo="correo"
            contacto={correoContacto}
            t={{
              campos: p.campos,
              errores: p.errores,
              formTexto: p.formTexto,
              privacidadCapa: p.privacidadCapa,
              exitoTitulo: p.exitoTitulo,
              exitoTexto: p.exitoTexto,
              otraVez: p.otraVez,
              enlacePrivacidad: ruta(locale, "legal/privacidad"),
              textoEnlacePrivacidad: p.textoEnlacePrivacidad,
              correo: p.correo,
            }}
          />
        </div>
      </section>
    </>
  );
}
