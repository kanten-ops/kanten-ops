import type { Metadata } from "next";
import type { CSSProperties } from "react";
import "../inicio.css";
import Link from "../../componentes/Enlace";
import MaquetaFichaje from "../../componentes/MaquetaFichaje";
import Captura from "../../componentes/Captura";
import Movil from "../../componentes/Movil";
import Recorrido from "../../componentes/Recorrido";
import Contador from "../../componentes/Contador";
import CadenaDemo from "../../componentes/CadenaDemo";
import Repetir from "../../componentes/Repetir";
import { LlamadaDemo } from "../../componentes/Bloques";
import { Icono } from "../../componentes/Iconos";
import { alterar, encadenar } from "../../lib/cadena";
import { marca, mensajes, ruta } from "../../lib/i18n";
import { metaPagina } from "../../lib/seo";
import { euros, precios } from "../../lib/precios";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  const m = mensajes(locale);
  return metaPagina(locale, "", { title: { absolute: `${marca.completo}: control horario para equipos de campo` }, description: m.inicio.descripcion });
}

export default async function Inicio({ params }: P) {
  const { locale } = await params;
  const m = mensajes(locale);
  const i = m.inicio;
  const original = encadenar(i.cadenaEventos);
  const alterada = alterar(original, 1, { hora: i.cadenaHoraAlterada });

  return (
    <>
      <section className="hero" aria-labelledby="titulo-inicio">
        <div className="contenedor hero-rejilla">
          <div className="hero-texto-bloque">
            <h1 id="titulo-inicio">{i.heroTitulo}</h1>
            <p className="lead">{i.heroTexto}</p>
            <div className="hero-ctas">
              <Link className="btn btn-primario" href={ruta(locale, "demo")}>
                {m.comun.cta}
              </Link>
              <Link className="btn btn-secundario" href={ruta(locale, "precios")}>
                {m.comun.ctaSecundaria}
              </Link>
            </div>
          </div>
          <div className="hero-escena">
            <Captura nombre="cuadrante" alt={i.heroAlt} prioridad className="hero-panel" tamanos="(min-width: 1100px) 700px, 94vw" />
            <Movil nombre="m-fichaje" alt={i.heroMovilAlt} prioridad className="hero-movil" />
          </div>
        </div>
        <div className="contenedor">
          <p className="nota hero-nota">{m.comun.capturaReal}.</p>
        </div>
      </section>

      <section className="seccion-corta" aria-label="Datos del producto">
        <div className="contenedor">
          <ul className="hechos">
            {i.hechos.map((h) => (
              <li key={h.texto}>
                <span className="hecho-valor">
                  <Contador valor={Number(h.valor.replace(",", "."))} decimales={"decimales" in h ? h.decimales : 0} />
                  {h.unidad ? <small>{h.unidad}</small> : null}
                </span>
                <span className="hecho-texto">{h.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="recorrido">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <h2 id="recorrido">{i.recorridoTitulo}</h2>
            <p>{i.recorridoTexto}</p>
          </div>
          <Recorrido pasos={i.recorrido} familias={i.familias} t={{ aria: i.recorridoAria, ver: i.recorridoVer, pausa: i.recorridoPausa, seguir: i.recorridoSeguir }} href={ruta(locale, "producto")} />
        </div>
      </section>

      <section className="seccion" aria-labelledby="sectores">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <h2 id="sectores">{i.sectoresTitulo}</h2>
            <p>{i.sectoresTexto}</p>
          </div>
          <div className="rejilla r4">
            {m.sectores.lista.map((s) => (
              <Link key={s.id} href={`${ruta(locale, "sectores")}#${s.id}`} className="sector-tarjeta">
                <Captura nombre={s.imagen} alt={s.alt} tamanos="(min-width: 980px) 300px, (min-width: 640px) 45vw, 94vw" />
                <h3>{s.titulo}</h3>
                <p>{s.corto}</p>
                <span className="enlace-flecha">{i.sectoresVer}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="sinred">
        <div className="contenedor">
          <div className="dos-col">
            <div>
              <h2 id="sinred">{i.sinRedTitulo}</h2>
              <p className="lead">{i.sinRedTexto}</p>
              <p className="nota">{i.sinRedNota}</p>
            </div>
            <div className="maqueta-columna">
              <MaquetaFichaje t={i.maqueta} />
            </div>
          </div>
          <h3 className="subtitulo-sync">{i.sinRedDemoTitulo}</h3>
          <div className="sync" id="demo-sinred" data-una-vez="">
            <div className="sync-col">
              <h4>{i.sinRedMovil}</h4>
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
              <h4>{i.sinRedServidor}</h4>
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
          </p>
        </div>
      </section>

      <section className="seccion banda" aria-labelledby="cadena">
        <div className="contenedor">
          <div className="cabeza-seccion">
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
          <p className="mt-5">
            <Link className="btn btn-secundario" href={ruta(locale, "seguridad-privacidad")}>
              {i.seguridadVer}
              <Icono nombre="flecha" />
            </Link>
          </p>
        </div>
      </section>

      <section className="seccion" aria-labelledby="precios">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <h2 id="precios">{i.preciosTitulo}</h2>
            <p>{i.preciosTexto}</p>
          </div>
          <div className="rejilla r4 precios-resumen">
            {precios.planes.map((p) => (
              <div className="precio-base" key={p.id}>
                <h3 style={{ margin: 0 }}>{p.nombre}</h3>
                <p className="precio-cifra" style={{ margin: 0, fontSize: "clamp(2.2rem, 1.6rem + 1.6vw, 3rem)" }}>
                  {p.precioTrabajadorMes === 0 ? "0 €" : euros(p.precioTrabajadorMes, 2)}
                  <small>{p.precioTrabajadorMes === 0 ? `hasta ${"trabajadoresMax" in p ? p.trabajadoresMax : ""} trabajadores` : i.porTrabajador}</small>
                </p>
                <p style={{ margin: 0, color: "var(--texto-2)" }}>{p.resumen}</p>
              </div>
            ))}
          </div>
          <p className="mt-5">
            <Link className="enlace-flecha" href={ruta(locale, "precios")}>
              {i.preciosVer}
            </Link>
          </p>
        </div>
      </section>

      <LlamadaDemo idioma={locale} />
    </>
  );
}
