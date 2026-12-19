import type { Metadata } from "next";
import type { CSSProperties } from "react";
import "../inicio.css";
import Link from "../../componentes/Enlace";
import { pagina } from "../../lib/paginas";
import MaquetaFichaje from "../../componentes/MaquetaFichaje";
import Captura from "../../componentes/Captura";
import Movil from "../../componentes/Movil";
import Recorrido from "../../componentes/Recorrido";
import Contador from "../../componentes/Contador";
import CadenaDemo from "../../componentes/CadenaDemo";
import TarjetasAnimadas from "../../componentes/TarjetasAnimadas";
import Configurador from "../../componentes/ConfiguradorCarga";
import { LlamadaDemo } from "../../componentes/Bloques";
import { Icono, type NombreIcono } from "../../componentes/Iconos";
import { alterar, encadenar } from "../../lib/cadena";
import { marca, mensajes, ruta } from "../../lib/i18n";
import { metaPagina } from "../../lib/seo";
import { precios } from "../../lib/precios";
import NotaAcceso from "../../componentes/NotaAcceso";
import CasosDePrecio from "../../componentes/CasosDePrecio";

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
  const partes = i.heroTitulo.split(i.heroResalte);

  return (
    <>
      <section className="portada" aria-labelledby="titulo-inicio">
        <div className="portada-fondo" aria-hidden="true" />
        <div className="contenedor portada-cuerpo">
          <p className="insignia">
            <span className="insignia-punto" aria-hidden="true" />
            {i.heroInsignia}
          </p>
          <h1 id="titulo-inicio">
            {partes[0]}
            <span className="resalte">{i.heroResalte}</span>
            {partes[1]}
          </h1>
          <p className="lead">{i.heroTexto}</p>
          <div className="hero-ctas">
            <Link className="btn btn-primario" href={ruta(locale, m.comun.probarHref)}>
              {m.comun.ctaProbar}
              <Icono nombre="flecha" />
            </Link>
            <a className="btn btn-secundario" href={m.comun.empezarHref}>
              {m.comun.cta}
            </a>
          </div>
          <p className="hero-terciarias">
            <Link className="enlace-discreto" href={ruta(locale, "demo")}>
              {m.comun.ctaDemo}
            </Link>
            <Link className="enlace-discreto" href={ruta(locale, "precios")}>
              {m.comun.ctaSecundaria}
            </Link>
          </p>
          <NotaAcceso idioma={locale} />
          <ul className="garantias">
            {i.heroGarantias.map((g) => (
              <li key={g}>
                <Icono nombre="check" aria-hidden="true" />
                {g}
              </li>
            ))}
          </ul>
        </div>
        <div className="contenedor portada-dia">
          <section className="dia" id="demo-dia" aria-labelledby="dia-titulo" data-bucle="" data-ciclo-ms="15000">
            <header className="dia-cabeza">
              <h2 id="dia-titulo">{i.animadas.dia.titulo}</h2>
              <p className="nota">{i.animadas.dia.texto}</p>
            </header>
            <p className="sr-only">{i.animadas.dia.alt}</p>
            <span className="dia-riel" aria-hidden="true">
              <i className="dia-relleno" />
              <b className="dia-marca" />
            </span>
            <ol className="dia-lista">
              {i.animadas.dia.paradas.map((p, k) => (
                <li key={p.hora} className="dia-parada" style={{ "--t": `${k * 3}s` } as CSSProperties}>
                  <span className="dia-hora mono">{p.hora}</span>
                  <h3>{p.titulo}</h3>
                  <p>{p.texto}</p>
                  <Link className="enlace-flecha" href={ruta(locale, p.modulo)}>
                    {i.animadas.dia.ver}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <div className="contenedor portada-escena">
          <div className="portada-marco">
            <div className="ventana">
              <div className="ventana-barra" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
              <Captura nombre="cuadrante" alt={i.heroAlt} prioridad className="hero-panel" tamanos="(min-width: 1100px) 1080px, 94vw" />
            </div>
            <Movil nombre="m-fichaje" alt={i.heroMovilAlt} prioridad className="hero-movil" />
          </div>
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

      <section className="seccion" aria-labelledby="como">
        <div className="contenedor">
          <div className="cabeza-seccion centro">
            <p className="ceja">{i.comoCeja}</p>
            <h2 id="como">{i.comoTitulo}</h2>
            <p>{i.comoTexto}</p>
          </div>
          <ol className="pasos">
            {i.comoPasos.map((p, n) => (
              <li key={p.titulo} className="paso">
                <span className="paso-icono">
                  <Icono nombre={p.icono as NombreIcono} aria-hidden="true" />
                  <b className="paso-n" aria-hidden="true">
                    {n + 1}
                  </b>
                </span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="recorrido">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <p className="ceja">{i.recorridoCeja}</p>
            <h2 id="recorrido">{i.recorridoTitulo}</h2>
            <p>{i.recorridoTexto}</p>
          </div>
          <Recorrido pasos={i.recorrido} familias={i.familias} t={{ aria: i.recorridoAria, ver: i.recorridoVer, pausa: i.recorridoPausa, seguir: i.recorridoSeguir, pasoDe: i.recorridoPasoDe }} href={ruta(locale, "producto")} />
        </div>
      </section>

      <section className="seccion" aria-labelledby="animadas">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <p className="ceja">{i.animadas.ceja}</p>
            <h2 id="animadas">{i.animadas.titulo}</h2>
            <p>{i.animadas.texto}</p>
          </div>
          <TarjetasAnimadas
            t={{ verModulo: i.recorridoVer, tarjetas: i.animadas.tarjetas }}
            hrefModulo={(modulo) => ruta(locale, modulo)}
          />
          <p className="nota nota-fotos">{i.animadas.rotulo}</p>
        </div>
      </section>

      <section className="seccion" aria-labelledby="sectores">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <p className="ceja">{i.sectoresCeja}</p>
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
          <p className="nota nota-fotos">{i.sectoresFotos}</p>
        </div>
      </section>

      <section className="seccion seccion-alterna" aria-labelledby="sinred">
        <div className="contenedor">
          <div className="dos-col">
            <div>
              <p className="ceja">{i.sinRedCeja}</p>
              <h2 id="sinred">{i.sinRedTitulo}</h2>
              <p className="lead">{i.sinRedTexto}</p>
              <p className="nota">{i.sinRedNota}</p>
            </div>
            <div className="maqueta-columna">
              <MaquetaFichaje t={i.maqueta} />
            </div>
          </div>
          <h3 className="subtitulo-sync">{i.sinRedDemoTitulo}</h3>
          <div className="sync" id="demo-sinred" data-bucle="" data-ciclo-ms="9000">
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
            <p className="ceja">{i.cadenaCeja}</p>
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

      <CasosDePrecio idioma={locale} />

      <section className="seccion" aria-labelledby="precios">
        <div className="contenedor">
          <div className="cabeza-seccion partida">
            <h2 id="precios">{i.configuradorTitulo}</h2>
            <p>{i.configuradorTexto}</p>
          </div>
          <Configurador
            planes={precios.planes.map((p) => ({ id: p.id, nombre: p.nombre, precioTrabajadorMes: p.precioTrabajadorMes, minimoMes: (precios.minimoMes as Record<string, number>)[p.id] ?? 0, incluye: p.incluye, ...("trabajadoresMax" in p ? { trabajadoresMax: p.trabajadoresMax } : {}) }))}
            modulos={m.producto.modulos.map((x) => ({ id: x.id, titulo: x.titulo, plan: x.plan, frase: (i.configurador.frases as Record<string, string>)[x.id] ?? x.titulo, href: ruta(locale, pagina("producto", x.id) ? `producto/${x.id}` : `producto#${x.id}`) }))}
            ajustes={i.ajustes}
            t={i.configurador}
            hrefPrecios={ruta(locale, "precios")}
            hrefAlta={m.comun.empezarHref}
          />
        </div>
      </section>

      <LlamadaDemo idioma={locale} />
    </>
  );
}
