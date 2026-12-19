import type { CSSProperties } from "react";
import Link from "./Enlace";
import Repetir from "./Repetir";
import { Icono } from "./Iconos";

// Cuatro momentos de la jornada con una animación cada uno. Todo es marcado y CSS: las animaciones solo existen
// con html[data-mov] y arrancan cuando Movimiento pone data-visible en la rejilla (data-una-vez). Sin
// JavaScript o con movimiento reducido se ve el estado final, completo y quieto.
export type TarjetaAnimada = {
  id: string;
  n: string;
  titulo: string;
  texto: string;
  modulo: string;
  estado?: string;
  recibo?: string;
  codigo?: string;
  filas?: { quien: string; dato: string; estado: string }[];
  aprobadas?: string;
  estados?: { id: string; texto: string }[];
  pie?: string;
  dias?: string[];
  franjas?: string[];
  hueco?: string;
  publicado?: string;
};
export type TextosAnimadas = { repetir: string; verModulo: string; tarjetas: TarjetaAnimada[] };

// Qué franja cubre cada día: m mañana, t tarde, n noche, h hueco por cubrir, punto libre.
const PLAN = ["mmmmmm.", "tttt.h.", ".nn.nn."];

export default function TarjetasAnimadas({ t, hrefModulo }: { t: TextosAnimadas; hrefModulo: (modulo: string) => string }) {
  const [fichaje, horas, zona, cuadrante] = t.tarjetas as [TarjetaAnimada, TarjetaAnimada, TarjetaAnimada, TarjetaAnimada];
  return (
    <div>
      <div className="tj-herramientas">
        <Repetir objetivo="demo-modulos" texto={t.repetir} />
      </div>
      <div className="tj-rejilla" id="demo-modulos" data-una-vez="">
        <article className="tj" aria-labelledby="tj-fichaje">
          <header>
            <span className="tj-n" aria-hidden="true">{fichaje.n}</span>
            <h3 id="tj-fichaje">{fichaje.titulo}</h3>
            <p>{fichaje.texto}</p>
          </header>
          <div className="tj-escena">
            <div className="tj-aro" aria-hidden="true">
              <span className="tj-aro-gira" />
              <span className="tj-aro-centro">
                <Icono nombre="check" />
                <i className="tj-haz" />
              </span>
            </div>
            <p className="tj-estado">
              <Icono nombre="check" aria-hidden="true" />
              {fichaje.estado}
            </p>
            <p className="tj-recibo">
              <span>{fichaje.recibo}</span>
              <code className="mono">{fichaje.codigo}</code>
            </p>
          </div>
          <Link className="enlace-flecha" href={hrefModulo(fichaje.modulo)}>
            {t.verModulo}
          </Link>
        </article>

        <article className="tj" aria-labelledby="tj-horas">
          <header>
            <span className="tj-n" aria-hidden="true">{horas.n}</span>
            <h3 id="tj-horas">{horas.titulo}</h3>
            <p>{horas.texto}</p>
          </header>
          <div className="tj-escena">
            <ul className="tj-filas">
              {horas.filas!.map((f, k) => (
                <li key={f.quien} style={{ "--n": k } as CSSProperties}>
                  <span className="tj-quien">
                    <b>{f.quien}</b>
                    {f.dato}
                  </span>
                  {k === 2 ? (
                    <span className="tj-pastilla tj-doble">
                      <span className="pend" aria-hidden="true">Por decidir</span>
                      <span className="ok">{f.estado}</span>
                    </span>
                  ) : (
                    <span className="tj-pastilla">{f.estado}</span>
                  )}
                </li>
              ))}
            </ul>
            <p className="tj-progreso">
              <span>{horas.aprobadas}</span>
              <span className="tj-pista" aria-hidden="true">
                <i />
              </span>
            </p>
          </div>
          <Link className="enlace-flecha" href={hrefModulo(horas.modulo)}>
            {t.verModulo}
          </Link>
        </article>

        <article className="tj" aria-labelledby="tj-zona">
          <header>
            <span className="tj-n" aria-hidden="true">{zona.n}</span>
            <h3 id="tj-zona">{zona.titulo}</h3>
            <p>{zona.texto}</p>
          </header>
          <div className="tj-escena">
            <div className="tj-mapa" aria-hidden="true">
              <span className="tj-zona">
                <i className="tj-pulso" />
                <i className="tj-pulso tj-pulso-2" />
                <i className="tj-pin" />
              </span>
            </div>
            <ul className="tj-estados" aria-label={zona.pie}>
              {zona.estados!.map((e) => (
                <li key={e.id} data-activo={e.id === "dentro" ? "1" : "0"}>
                  {e.texto}
                </li>
              ))}
            </ul>
            <p className="tj-pie">{zona.pie}</p>
          </div>
          <Link className="enlace-flecha" href={hrefModulo(zona.modulo)}>
            {t.verModulo}
          </Link>
        </article>

        <article className="tj" aria-labelledby="tj-cuadrante">
          <header>
            <span className="tj-n" aria-hidden="true">{cuadrante.n}</span>
            <h3 id="tj-cuadrante">{cuadrante.titulo}</h3>
            <p>{cuadrante.texto}</p>
          </header>
          <div className="tj-escena">
            <div className="tj-cuadro" role="img" aria-label={`${cuadrante.titulo}: ${cuadrante.publicado}`}>
              <span />
              {cuadrante.dias!.map((d) => (
                <b key={d}>{d}</b>
              ))}
              {cuadrante.franjas!.map((fr, f) => (
                <span key={fr} className="tj-fila" style={{ display: "contents" }}>
                  <em>{fr}</em>
                  {PLAN[f]!.split("").map((c, d) => (
                    <i key={d} className="tj-celda" data-t={c} style={{ "--k": f * 2 + d } as CSSProperties}>
                      {c === "h" ? "!" : ""}
                    </i>
                  ))}
                </span>
              ))}
            </div>
            <p className="tj-leyenda">
              <span className="tj-hueco-marca" aria-hidden="true" />
              {cuadrante.hueco}
              <b>
                <Icono nombre="check" aria-hidden="true" />
                {cuadrante.publicado}
              </b>
            </p>
          </div>
          <Link className="enlace-flecha" href={hrefModulo(cuadrante.modulo)}>
            {t.verModulo}
          </Link>
        </article>
      </div>
    </div>
  );
}
