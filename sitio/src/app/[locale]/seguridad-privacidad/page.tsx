import type { Metadata } from "next";
import { CabezaPagina, LlamadaPiloto } from "../../../componentes/Bloques";
import { Icono, type NombreIcono } from "../../../componentes/Iconos";
import { mensajes } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "seguridad-privacidad", { title: m.seguridad.titulo, description: m.seguridad.descripcion });
}

const ICONOS_PRINCIPIO: NombreIcono[] = ["equipo", "ubicacion", "ojo", "huella", "europa", "cadena"];
const ICONOS_TECNICO: NombreIcono[] = ["candado", "llave", "cerrar", "registro"];

export default async function Seguridad({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const s = m.seguridad;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={s.etiqueta} titulo={s.h1} intro={s.intro} migas={[{ texto: s.titulo }]} />

      <section className="seccion" aria-label={s.titulo}>
        <div className="contenedor">
          <div className="rejilla r2">
            {s.principios.map((p, i) => (
              <div className="principio" key={p.titulo}>
                <span className="icono">
                  <Icono nombre={ICONOS_PRINCIPIO[i] ?? "escudo"} />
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

      <section className="seccion seccion-alterna" aria-labelledby="tecnico">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="tecnico">{s.tecnicoTitulo}</h2>
          </div>
          <div className="rejilla r4">
            {s.tecnico.map((t, i) => (
              <div className="tarjeta" key={t.titulo}>
                <span className="icono">
                  <Icono nombre={ICONOS_TECNICO[i] ?? "escudo"} />
                </span>
                <h3>{t.titulo}</h3>
                <p>{t.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion" aria-labelledby="responsabilidad">
        <div className="contenedor dos-col" style={{ alignItems: "start" }}>
          <div className="caja-nota">
            <h2 id="responsabilidad" style={{ fontSize: "1.5rem" }}>
              {s.responsabilidadTitulo}
            </h2>
            <p style={{ margin: 0 }}>{s.responsabilidad}</p>
          </div>
          <div className="caja-nota ambar">
            <h2 style={{ fontSize: "1.5rem" }}>{s.noPuedeTitulo}</h2>
            <ul className="lista-check">
              {s.noPuede.map((x) => (
                <li key={x}>
                  <Icono nombre="aviso" style={{ color: "var(--ambar)" }} />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <LlamadaPiloto idioma={locale} />
    </>
  );
}
