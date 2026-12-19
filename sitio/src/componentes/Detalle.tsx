import "../app/detalle.css";
import Link from "./Enlace";
import Captura from "./Captura";
import Movil from "./Movil";
import { CabezaPagina, LlamadaDemo } from "./Bloques";
import { Icono } from "./Iconos";
import MaquetaFichaje from "./MaquetaFichaje";
import VideoSitio from "./VideoSitio";
import Informe from "./Informe";
import { JsonLd, faqLd } from "./DatosEstructurados";
import NotaAcceso from "./NotaAcceso";
import HardwareBloque from "./HardwareBloque";
import NotaHardware from "./NotaHardware";
import datosHardware from "../datos/hardware.json";
import { mensajes, ruta } from "../lib/i18n";
import { carpetas, pagina, type PaginaDetalle } from "../lib/paginas";
import { muestraPreciosHardware, type DatosHardware } from "../lib/hardware";

// Dirección pública de una página de detalle o de su carpeta.
export function caminoDetalle(tipo: PaginaDetalle["tipo"], id: string) {
  return `${carpetas[tipo]}/${id}`;
}
// «producto/pausas» a { tipo, id } para resolver páginas relacionadas.
function resolver(ref: string): PaginaDetalle | undefined {
  const [c, id] = ref.split("/");
  const tipo = (Object.keys(carpetas) as PaginaDetalle["tipo"][]).find((t) => t === c || carpetas[t] === c);
  return tipo && id ? pagina(tipo, id) : undefined;
}

export default function Detalle({ idioma, p }: { idioma: string; p: PaginaDetalle }) {
  const m = mensajes(idioma);
  const d = m.detalle;
  const hub = carpetas[p.tipo];
  const miga = { producto: d.migaProducto, captura: d.migaCaptura, servicio: d.migaServicio }[p.tipo];
  const indice = [
    ...(p.maqueta ? ([["prueba", d.pruebalo]] as const) : []),
    ...(p.informe ? ([["informe", d.informeIndice]] as const) : []),
    ["como", d.como],
    ["incluye", d.incluye],
    ...(p.bloque === "hardware" ? ([["sedes", m.hardware.indice]] as const) : []),
    ["roles", d.roles],
    ["antes-ahora", d.comparacion],
    ["guias", d.guias],
    ["preguntas", d.faq],
  ] as const;
  // En las páginas de módulo, «Probar este módulo» lleva a la demo con ese módulo ya elegido (?modulo=, se lee en el navegador sin guardar nada).
  const hrefProbar = p.tipo === "producto" ? `${ruta(idioma, m.comun.probarHref)}?modulo=${p.id}` : ruta(idioma, m.comun.probarHref);
  const textoProbar = p.tipo === "producto" ? m.comun.ctaProbarModulo : m.comun.ctaProbar;
  const relacionados = p.relacionados.map((r) => ({ ref: r, pg: resolver(r) })).filter((x) => x.pg);
  // La nota de precios sale en toda página que muestra el precio de un artículo de hardware, o que lo declara con notaHardware.
  const conNota = p.notaHardware === true || muestraPreciosHardware(JSON.stringify(p), datosHardware as unknown as DatosHardware);
  const combinaciones = p.composiciones.map((c) => ({ ...c, pg: resolver(c.con) }));
  return (
    <>
      <CabezaPagina
        idioma={idioma}
        etiqueta={p.plan ? `${d.desdePlan} ${p.plan}` : d.tituloSeccion[p.tipo]}
        titulo={p.h1}
        intro={p.promesa}
        migas={[{ texto: miga, href: hub }, { texto: p.titulo }]}
      >
        <ul className="det-hechos" aria-label={d.hechosEtiqueta}>
          {p.hechos.map((h) => (
            <li key={h.etiqueta}>
              <b>{h.valor}</b>
              <span>{h.etiqueta}</span>
            </li>
          ))}
        </ul>
        <div className="acciones" style={{ marginTop: 28, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link className="btn btn-primario" href={hrefProbar}>
            {textoProbar}
            <Icono nombre="flecha" />
          </Link>
          <a className="btn btn-secundario" href={m.comun.empezarHref}>
            {m.comun.cta}
          </a>
          <Link className="enlace-discreto" href={ruta(idioma, "demo")}>
            {m.comun.ctaDemo}
          </Link>
        </div>
        <NotaAcceso idioma={idioma} />
        <p className="nota" style={{ marginTop: 16, maxWidth: "70ch" }}>{d.estadoNota}</p>
        {conNota ? <NotaHardware idioma={idioma} /> : null}
      </CabezaPagina>

      {p.video ? (
        <div className="contenedor" style={{ marginTop: 8 }}>
          <VideoSitio src={p.video.src} poster={p.video.poster} descripcion={p.video.alt} pie={p.video.pie} reproducir={d.reproducir} pausar={d.pausar} />
        </div>
      ) : null}

      {p.imagen || p.movil ? (
        <div className="contenedor">
          <div className={`det-vistas${p.imagen && p.movil ? " con-movil" : ""}`}>
            {p.imagen ? (
              <div>
                <p className="etiqueta-vista">{d.consola}</p>
                <Captura nombre={p.imagen.nombre} alt={p.imagen.alt} prioridad tamanos="(min-width: 1000px) 900px, 94vw" />
              </div>
            ) : null}
            {p.movil ? (
              <div>
                <p className="etiqueta-vista">{d.movil}</p>
                <Movil nombre={p.movil.nombre} alt={p.movil.alt} />
              </div>
            ) : null}
          </div>
          <p className="nota" style={{ marginTop: 12 }}>{m.comun.capturaReal}.</p>
        </div>
      ) : null}

      <nav className="det-indice" aria-label={d.indice}>
        <div className="contenedor">
          <ul>
            {indice.map(([id, t]) => (
              <li key={id}>
                <a href={`#${id}`}>{t}</a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <section className="det-sec" aria-labelledby="h-problema">
        <div className="contenedor">
          <h2 id="h-problema">{p.problema.titulo}</h2>
          <p className="det-problema">{p.problema.texto}</p>
        </div>
      </section>

      {p.maqueta === "fichaje" ? (
        <section className="det-sec" id="prueba" aria-labelledby="h-prueba">
          <div className="contenedor">
            <div className="dos-col">
              <div>
                <p className="ceja">{m.comun.maqueta}</p>
                <h2 id="h-prueba">{d.pruebalo}</h2>
                <p className="det-problema">{d.pruebaTexto}</p>
              </div>
              <div className="maqueta-columna">
                <MaquetaFichaje t={m.inicio.maqueta} />
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {p.informe ? (
        <section className="det-sec" id="informe" aria-labelledby="h-informe">
          <div className="contenedor">
            <h2 id="h-informe">{p.informe.titulo}</h2>
            <p className="det-problema">{p.informe.texto}</p>
            <Informe t={p.informe} />
          </div>
        </section>
      ) : null}

      <section className="det-sec" id="como" aria-labelledby="h-como">
        <div className="contenedor">
          <h2 id="h-como">{d.como}</h2>
          <ol className="det-pasos">
            {p.pasos.map((x) => (
              <li key={x.titulo}>
                <h3>{x.titulo}</h3>
                <p>{x.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="det-sec" id="incluye" aria-labelledby="h-incluye">
        <div className="contenedor">
          <h2 id="h-incluye">{d.incluye}</h2>
          <div className="det-comp-lista">
            {p.componentes.map((x) => (
              <article className="det-comp" key={x.titulo}>
                {x.estado && x.estado !== "disponible" ? <span className="pildora ambar">{d.estados[x.estado]}</span> : null}
                <h3>{x.titulo}</h3>
                <p>{x.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {p.bloque === "hardware" ? <HardwareBloque idioma={idioma} /> : null}

      <section className="det-sec" id="roles" aria-labelledby="h-roles">
        <div className="contenedor">
          <h2 id="h-roles">{d.roles}</h2>
          <div className="det-roles">
            {p.roles.map((x) => (
              <article className="det-rol" key={x.rol}>
                <h3>{x.rol}</h3>
                <p>{x.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {combinaciones.length ? (
        <section className="det-sec" id="combina" aria-labelledby="h-combina">
          <div className="contenedor">
            <h2 id="h-combina">{d.composiciones}</h2>
            <ul className="det-combina">
              {combinaciones.map((c) => (
                <li key={c.con}>
                  {c.pg ? (
                    <Link href={ruta(idioma, caminoDetalle(c.pg.tipo, c.pg.id))}>
                      <strong>{c.pg.titulo}</strong>
                      <span>{c.texto}</span>
                    </Link>
                  ) : (
                    <div className="det-combina-texto">
                      <strong>{c.con}</strong>
                      <span>{c.texto}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section className="det-sec" id="antes-ahora" aria-labelledby="h-antes">
        <div className="contenedor">
          <h2 id="h-antes">{d.comparacion}</h2>
          <div className="det-tabla">
            {p.comparacion.map((f) => (
              <div className="det-fila" key={f.aspecto}>
                <h3>{f.aspecto}</h3>
                <p className="antes">
                  <small>{d.antes}</small>
                  {f.antes}
                </p>
                <p className="ahora">
                  <small>{d.ahora}</small>
                  {f.ahora}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="det-sec" id="guias" aria-labelledby="h-guias">
        <div className="contenedor">
          <h2 id="h-guias">{d.guias}</h2>
          <div className="det-guias">
            {p.guias.map((g) => (
              <article className="det-guia" key={g.titulo}>
                <h3>{g.titulo}</h3>
                <p>{g.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {p.sinRed ? (
        <section className="det-sec" aria-labelledby="h-sinred">
          <div className="contenedor">
            <h2 id="h-sinred">{d.sinRed}</h2>
            <div className="det-nota">
              <p>{p.sinRed}</p>
            </div>
          </div>
        </section>
      ) : null}

      <section className="det-sec" aria-labelledby="h-limites">
        <div className="contenedor">
          <h2 id="h-limites">{d.limites}</h2>
          <ul className="det-limites">
            {p.limites.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="det-sec" id="preguntas" aria-labelledby="h-faq">
        <div className="contenedor">
          <h2 id="h-faq">{d.faq}</h2>
          <JsonLd datos={faqLd(p.faq)} />
          <div className="faq">
            {p.faq.map((x) => (
              <details key={x.p}>
                <summary>
                  {x.p}
                  <Icono nombre="cruz" />
                </summary>
                <div className="respuesta">
                  <p>{x.r}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {relacionados.length ? (
        <section className="det-sec" aria-labelledby="h-rel">
          <div className="contenedor">
            <h2 id="h-rel">{d.relacionados}</h2>
            <div className="det-rel">
              {relacionados.map(({ pg }) =>
                pg ? (
                  <Link key={`${pg.tipo}/${pg.id}`} href={ruta(idioma, caminoDetalle(pg.tipo, pg.id))}>
                    <strong>{pg.titulo}</strong>
                    <span>{pg.promesa}</span>
                  </Link>
                ) : null,
              )}
            </div>
          </div>
        </section>
      ) : null}

      {p.recursos?.length ? (
        <section className="det-sec" aria-labelledby="h-recursos">
          <div className="contenedor">
            <h2 id="h-recursos">{d.recursos}</h2>
            <div className="det-rel">
              {p.recursos.map((r) => (
                <Link key={r.href} href={ruta(idioma, r.href)}>
                  <strong>{r.titulo}</strong>
                  <span>{r.texto}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <LlamadaDemo idioma={idioma} titulo={d.ctaTitulo} texto={d.ctaTexto} probar={hrefProbar} probarTexto={textoProbar} />
    </>
  );
}
