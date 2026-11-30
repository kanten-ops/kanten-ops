import type { Metadata } from "next";
import { CabezaPagina, LlamadaPiloto } from "../../../componentes/Bloques";
import { Icono } from "../../../componentes/Iconos";
import { mensajes } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "como-funciona", { title: m.comoFunciona.titulo, description: m.comoFunciona.descripcion });
}

export default async function ComoFunciona({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const c = m.comoFunciona;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={c.etiqueta} titulo={c.h1} intro={c.intro} migas={[{ texto: c.titulo }]} />

      <section className="seccion" aria-label={c.titulo}>
        <div className="contenedor">
          <ol className="flujo">
            {c.flujo.map((f) => (
              <li key={f.titulo}>
                <h3>{f.titulo}</h3>
                <p>{f.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="niveles">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <span className="etiqueta">{c.nivelesEtiqueta}</span>
            <h2 id="niveles">{c.nivelesTitulo}</h2>
            <p>{c.nivelesTexto}</p>
          </div>
          <div className="niveles">
            {c.niveles.map((n, i) => (
              <article className="nivel" key={n.nombre}>
                <div className="barras" aria-hidden="true">
                  {[0, 1, 2].map((b) => (
                    <span key={b} className={b <= i ? "on" : ""} />
                  ))}
                </div>
                <h3 style={{ margin: 0 }}>{n.nombre}</h3>
                <span className="pildora" style={{ alignSelf: "flex-start" }}>
                  {n.resumen}
                </span>
                <p>{n.texto}</p>
                <dl>
                  <div>
                    <dt>{c.cubre}</dt>
                    <dd>{n.cubre}</dd>
                  </div>
                  <div>
                    <dt>{c.deja}</dt>
                    <dd>{n.deja}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion" aria-labelledby="sin-red">
        <div className="contenedor dos-col" style={{ alignItems: "start" }}>
          <div>
            <h2 id="sin-red">{c.sinRedTitulo}</h2>
            <div className="tabla-envoltura mt-5">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{c.colSituacion}</th>
                    <th scope="col">{c.colQue}</th>
                  </tr>
                </thead>
                <tbody>
                  {c.sinRed.map((s) => (
                    <tr key={s.situacion}>
                      <th scope="row" style={{ background: "transparent" }}>
                        {s.situacion}
                      </th>
                      <td>{s.que}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h2>{c.panelTitulo}</h2>
            <p className="lead">{c.panelTexto}</p>
            <p>
              <span className="rotulo-maqueta claro">
                <Icono nombre="info" width={14} height={14} />
                {m.inicio.maqueta.rotulo}
              </span>
            </p>
            <div className="panel-maqueta" role="img" aria-label={`${m.inicio.maqueta.rotulo}: ${c.panel.barra}`}>
              <div className="panel-barra" aria-hidden="true">
                <i />
                <i />
                <i />
                <span>{c.panel.barra}</span>
              </div>
              <div className="panel-cuerpo" aria-hidden="true">
                <div className="cifras">
                  {c.panel.cifras.map((x) => (
                    <div className="cifra" key={x.t}>
                      <b>{x.n}</b>
                      <span>{x.t}</span>
                    </div>
                  ))}
                </div>
                {c.panel.filas.map((f) => (
                  <div className="fila-evento" key={f.ini}>
                    <span className="avatar">{f.ini}</span>
                    <span>
                      {f.nombre}
                      <small>{f.detalle}</small>
                    </span>
                    <span className={`pildora${f.estado === "Por revisar" ? " ambar" : ""}`}>{f.estado}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <LlamadaPiloto idioma={locale} />
    </>
  );
}
