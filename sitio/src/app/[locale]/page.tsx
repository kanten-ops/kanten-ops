import type { Metadata } from "next";
import type { CSSProperties } from "react";
import "../inicio.css";
import Link from "../../componentes/Enlace";
import MaquetaFichaje from "../../componentes/MaquetaFichaje";
import Captura from "../../componentes/Captura";
import CadenaDemo from "../../componentes/CadenaDemo";
import Repetir from "../../componentes/Repetir";
import { LlamadaPiloto } from "../../componentes/Bloques";
import { Icono } from "../../componentes/Iconos";
import { alterar, encadenar } from "../../lib/cadena";
import { marca, mensajes, ruta } from "../../lib/i18n";
import { metaPagina } from "../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "", { title: { absolute: `${marca.completo}: ${marca.descriptor}` }, description: m.inicio.descripcion });
}

// Marca de hora de cada tramo del turno de ejemplo. Va en la columna izquierda y hace de hilo de la página.
function Hora({ hora, texto }: { hora: string; texto: string }) {
  return (
    <p className="hito-hora">
      <time dateTime={hora}>{hora}</time>
      <span>{texto}</span>
    </p>
  );
}

export default async function Inicio({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const i = m.inicio;
  const original = encadenar(i.cadenaEventos);
  const alterada = alterar(original, 1, { hora: i.cadenaHoraAlterada });
  // Columna del cuadrante que recibe el turno movido (jueves) y fila que lo cede.
  const DIA_HUECO = 3;
  const FILA_MOVIDA = 3;

  return (
    <>
      <div className="dia" role="group" aria-label={i.diaAria}>
        <section className="hito hero">
          <div className="contenedor">
            <Hora hora="08:02" texto={i.hitos.entrada} />
            <div className="hito-cuerpo">
              <div className="hero-cabeza">
                <h1>{i.heroTitulo}</h1>
                <div className="hero-lado">
                  <p className="hero-texto">{i.heroTexto}</p>
                  <div className="hero-ctas">
                    <Link className="btn btn-primario" href={ruta(locale, "pilotos")}>
                      {m.comun.cta}
                    </Link>
                    <Link className="btn btn-secundario" href={ruta(locale, "como-funciona")}>
                      {m.comun.ctaSecundaria}
                    </Link>
                  </div>
                </div>
              </div>
              <div className="hero-escena">
                <MaquetaFichaje t={i.maqueta} />
                <Captura nombre="presencia-panel" alt={i.panelAlt} pie={i.panelPie} prioridad className="hero-panel" tamanos="(min-width: 1100px) 780px, 92vw" />
              </div>
              <ul className="hero-notas">
                {i.heroNotas.map((n) => (
                  <li key={n.titulo}>
                    <strong>{n.titulo}</strong>
                    <span>{n.texto}</span>
                  </li>
                ))}
              </ul>
              <p className="dia-nota">{i.diaNota}</p>
              <div className="aviso-estado" role="note" aria-labelledby="estado">
                <h2 id="estado">{i.estadoTitulo}</h2>
                <p>{i.estadoTexto}</p>
                <Link href={ruta(locale, "pilotos")}>{i.pilotoCta}</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="hito" aria-labelledby="sinred">
          <div className="contenedor">
            <Hora hora="10:15" texto={i.hitos.ronda} />
            <div className="hito-cuerpo">
              <div className="hito-cabeza">
                <h2 id="sinred">{i.sinRedTitulo}</h2>
                <p className="lead">{i.sinRedTexto}</p>
              </div>
              <div className="sync" id="demo-sinred" data-una-vez="">
                <div className="sync-col">
                  <h3>{i.sinRedMovil}</h3>
                  <ol>
                    {i.sinRedPuntos.map((p, n) => (
                      <li key={p.punto} style={{ "--n": n } as CSSProperties}>
                        <span className="sync-punto">
                          <b>{p.punto}</b> {p.lugar}
                        </span>
                        <span className="mono">{p.hora}</span>
                        <span className="sync-estado">
                          <span className="pend" aria-hidden="true">
                            {i.sinRedPendiente}
                          </span>
                          <span className="env">{i.sinRedEnviado}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="sync-enlace">
                  <span className="sync-rotulos">
                    <span className="corte" aria-hidden="true">
                      {i.sinRedCorte}
                    </span>
                    <span className="vuelta">{i.sinRedVuelta}</span>
                  </span>
                  <span className="sync-linea" aria-hidden="true">
                    <i />
                  </span>
                </div>
                <div className="sync-col servidor">
                  <h3>{i.sinRedServidor}</h3>
                  <ol>
                    {i.sinRedPuntos.map((p, n) => (
                      <li key={p.punto} style={{ "--n": n } as CSSProperties}>
                        <span className="sync-punto">
                          <b>{p.punto}</b> {i.sinRedRecibido}
                        </span>
                        <code className="mono">{p.recibo}</code>
                      </li>
                    ))}
                  </ol>
                </div>
                <p className="sync-resumen">
                  <span>{i.sinRedResumen}</span>
                  <Repetir objetivo="demo-sinred" texto={i.verOtraVez} />
                </p>
              </div>
              <p className="hito-pie">
                <span className="rotulo-maqueta">{i.sinRedRotulo}</span>
                {i.sinRedNota}
              </p>
            </div>
          </div>
        </section>

        <section className="hito" aria-labelledby="cuadrante">
          <div className="contenedor">
            <Hora hora="13:30" texto={i.hitos.cuadrante} />
            <div className="hito-cuerpo">
              <div className="hito-partido">
                <div className="hito-cabeza">
                  <h2 id="cuadrante">{i.cuadranteTitulo}</h2>
                  <p className="lead">{i.cuadranteTexto}</p>
                  <p className="nota">{i.cuadranteNota}</p>
                </div>
                <div className="cuadrante" id="demo-cuadrante" data-una-vez="">
                  <div className="cuadrante-barra">
                    <strong>{i.cuadranteSede}</strong>
                    <span className="rotulo-maqueta">{i.cuadranteRotulo}</span>
                  </div>
                  <table>
                    <caption className="sr-only">{i.cuadranteMovido}</caption>
                    <thead>
                      <tr>
                        <td />
                        {i.cuadranteDias.map((d) => (
                          <th scope="col" key={d}>
                            {d}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {i.cuadranteFilas.map((f, nf) => (
                        <tr key={f.nombre}>
                          <th scope="row">{f.nombre}</th>
                          {i.cuadranteDias.map((d, nd) => {
                            const destino = nf === FILA_MOVIDA && nd === DIA_HUECO;
                            const origen = nf === FILA_MOVIDA && nd === DIA_HUECO + 1;
                            const turno = destino ? "T" : origen ? "" : (f.turnos[nd] ?? "");
                            return (
                              <td key={d} className={origen ? "celda-origen" : undefined}>
                                {turno ? (
                                  <span className={`turno ${turno === "M" ? "m" : "t"}${destino ? " movido" : ""}`}>
                                    <abbr title={turno === "M" ? i.cuadranteTurnos.M : i.cuadranteTurnos.T}>{turno}</abbr>
                                  </span>
                                ) : null}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row">{i.cuadranteCobertura}</th>
                        {i.cuadranteDias.map((d, nd) => (
                          <td key={d}>
                            {i.cuadranteAntes[nd] !== i.cuadranteDespues[nd] ? (
                              <span className="cambio">
                                <span className="antes" aria-hidden="true">
                                  {i.cuadranteAntes[nd]}
                                </span>
                                <span className="despues">{i.cuadranteDespues[nd]}</span>
                              </span>
                            ) : (
                              <span className="despues">{i.cuadranteDespues[nd]}</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  </table>
                  <p className="cuadrante-estado">
                    <span className="cambio">
                      <span className="antes" aria-hidden="true">
                        <Icono nombre="aviso" />
                        {i.cuadranteHueco}
                      </span>
                      <span className="despues">
                        <Icono nombre="check" />
                        {i.cuadranteCubierto}
                      </span>
                    </span>
                    <Repetir objetivo="demo-cuadrante" texto={i.verOtraVez} />
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="hito banda" aria-labelledby="cadena">
          <div className="contenedor">
            <Hora hora="16:03" texto={i.hitos.salida} />
            <div className="hito-cuerpo">
              <div className="hito-cabeza">
                <h2 id="cadena">{i.cadenaTitulo}</h2>
                <p className="lead">{i.cadenaTexto}</p>
              </div>
              <CadenaDemo
                original={original}
                alterada={alterada}
                t={{
                  titulo: i.cadenaTitulo,
                  columnas: i.cadenaColumnas,
                  alterar: i.cadenaAlterar,
                  restaurar: i.cadenaRestaurar,
                  bien: i.cadenaBien,
                  mal: i.cadenaMal,
                  cambio: i.cadenaCambio,
                  noEncaja: i.cadenaNoEncaja,
                }}
              />
              <p className="hito-pie">
                <span className="rotulo-maqueta">{i.cadenaRotulo}</span>
                {i.cadenaNota}
              </p>
            </div>
          </div>
        </section>
      </div>

      <section className="seccion" aria-labelledby="lineas">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <h2 id="lineas">{i.lineasTitulo}</h2>
            <p>{i.lineasTexto}</p>
          </div>
          <ol className="indice">
            {m.lineas.map((l) => (
              <li key={l.id}>
                <Link href={`${ruta(locale, "producto")}#${l.id}`} className={l.id === "l6" ? "apagada" : undefined}>
                  <span className="mono">{l.codigo}</span>
                  <h3>{l.titulo}</h3>
                  <p>{l.corto}</p>
                  <Icono nombre="flecha" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="familia">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <h2 id="familia">{i.familiaTitulo}</h2>
            <p>{i.familiaTexto}</p>
          </div>
          <div className="capas">
            {i.familia.map((f) => (
              <div key={f.nombre}>
                <h3>{f.nombre}</h3>
                <p className="capa-rol">{f.rol}</p>
                <p>{f.texto}</p>
              </div>
            ))}
          </div>
          <div className="listas">
            <div>
              <h3>{i.modulosTitulo}</h3>
              <ul>
                {i.modulos.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>{i.metodosTitulo}</h3>
              <ul>
                {i.metodos.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="seccion" aria-labelledby="para-quien">
        <div className="contenedor">
          <h2 id="para-quien" className="titulo-suelto">
            {i.paraQuienTitulo}
          </h2>
          <div className="preguntas">
            {i.paraQuien.map((p) => (
              <div key={p.titulo}>
                <p className="quien">{p.titulo}</p>
                <h3>{p.pregunta}</h3>
                <p>{p.respuesta}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="limites">
        <div className="contenedor limites-zona">
          <div className="cabeza-seccion">
            <h2 id="limites">{i.limitesTitulo}</h2>
            <p>{i.limitesTexto}</p>
            <p>
              <Link className="enlace-flecha" href={ruta(locale, "seguridad-privacidad")}>
                {m.seguridad.titulo}
              </Link>
            </p>
          </div>
          <ul className="limites">
            {i.limites.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="seccion" aria-labelledby="cifras">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <h2 id="cifras">{i.cifrasTitulo}</h2>
            <p>{i.cifrasTexto}</p>
          </div>
          <dl className="cifras-proyecto">
            {i.cifras.map((c) => (
              <div key={c.etiqueta}>
                <dt>{c.etiqueta}</dt>
                <dd>{c.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <LlamadaPiloto idioma={locale} cta={i.pilotoCta} />
    </>
  );
}
