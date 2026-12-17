import type { Metadata } from "next";
import { CabezaPagina, LlamadaPiloto } from "../../../componentes/Bloques";
import Captura from "../../../componentes/Captura";
import { Icono, type NombreIcono } from "../../../componentes/Iconos";
import { ICONOS_LINEA } from "../../../lib/iconos-lineas";
import { mensajes } from "../../../lib/i18n";
import { metaPagina } from "../../../lib/seo";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "producto", { title: m.producto.titulo, description: m.producto.descripcion });
}

const ICONOS_CANAL: NombreIcono[] = ["movil", "monitor", "chip"];
// Maqueta de panel de cada línea (public/img/producto, generadas desde docs/diseno_paneles/maquetas).
const FIGURA: Record<string, string> = { l1: "presencia-panel", l2: "rondas-panel", l3: "ordenes-panel", l4: "turnos-panel", l5: "visitantes-panel", l6: "seguridad-panel" };

export default async function Producto({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const p = m.producto;
  return (
    <>
      <CabezaPagina idioma={locale} etiqueta={p.etiqueta} titulo={p.h1} intro={p.intro} migas={[{ texto: p.titulo }]} />

      <section className="seccion" aria-label={p.titulo}>
        <div className="contenedor">
          {m.lineas.map((l) => (
            <article className="linea-detalle" id={l.id} key={l.id} style={{ scrollMarginTop: 96 }}>
              <div>
                <h2>
                  <span className="codigo-linea">{l.codigo}</span>
                  {l.titulo}
                </h2>
                <p>
                  <span className={`pildora${l.id === "l6" ? " ambar" : ""}`}>{l.id === "l6" ? p.estadoL6 : p.estadoLinea}</span>
                </p>
                <p style={{ fontSize: "1.1rem" }}>{l.corto}</p>
                <p style={{ color: "var(--texto-2)" }}>{l.detalle}</p>
              </div>
              <div>
                <h3 className="subtitulo-lista">{p.modulosTitulo}</h3>
                <ul className="lista-check">
                  {l.modulos.map((x) => (
                    <li key={x}>
                      <Icono nombre={l.id === "l6" ? "info" : "check"} />
                      {x}
                    </li>
                  ))}
                </ul>
                <div className="caja-ejemplo">
                  <strong>
                    <Icono nombre={ICONOS_LINEA[l.id] ?? "toque"} width={14} height={14} style={{ display: "inline", verticalAlign: "-2px", marginRight: 6 }} />
                    {p.ejemploTitulo}
                  </strong>
                  <p>{l.ejemplo}</p>
                </div>
              </div>
              {FIGURA[l.id] ? (
                <div className="capturas">
                  <Captura nombre={FIGURA[l.id] ?? ""} alt={p.figuras[l.id as keyof typeof p.figuras] ?? l.titulo} pie={p.figuraPie} prioridad={l.id === "l1"} />
                  {l.id === "l1" ? <Captura nombre="presencia-movil" alt={p.figuras.l1movil} pie={`${p.movilTitulo}. ${p.figuraPie}`} /> : null}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="canales">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <span className="etiqueta">{p.canalesEtiqueta}</span>
            <h2 id="canales">{p.canalesTitulo}</h2>
          </div>
          <div className="rejilla r3">
            {p.canales.map((c, n) => (
              <div className="tarjeta" key={c.titulo}>
                <span className="icono">
                  <Icono nombre={ICONOS_CANAL[n] ?? "movil"} />
                </span>
                <h3>{c.titulo}</h3>
                <p>{c.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion" aria-labelledby="capas">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <h2 id="capas">{p.capasTitulo}</h2>
          </div>
          <div className="rejilla r3">
            {p.capas.map((c, n) => (
              <div className="tarjeta" key={c.nombre}>
                <span className="icono">
                  <Icono nombre={(["toque", "ojo", "cadena"] as const)[n] ?? "toque"} />
                </span>
                <h3>{c.nombre}</h3>
                <p>{c.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="opcionales">
        <div className="contenedor dos-col" style={{ alignItems: "start" }}>
          <div>
            <span className="etiqueta">{p.opcionalesEtiqueta}</span>
            <h2 id="opcionales">{p.opcionalesTitulo}</h2>
            <p className="lead">{p.opcionalesTexto}</p>
            <ul className="lista-check mt-5">
              {p.opcionales.map((x) => (
                <li key={x}>
                  <Icono nombre="candado" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="caja-nota ambar">
            <h3>{p.compuertasTitulo}</h3>
            <ol className="proceso">
              {p.compuertas.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <LlamadaPiloto idioma={locale} />
    </>
  );
}
