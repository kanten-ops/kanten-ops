import type { CSSProperties, ReactNode } from "react";
import Link from "./Enlace";
import { Icono, type NombreIcono } from "./Iconos";

// Ocho momentos de la jornada, cada uno con una animación en bucle. Todo es marcado y CSS: las animaciones solo
// existen con html[data-bucles] y las gobierna el componente Animaciones (arrancan al entrar en pantalla, se repiten
// al acabar su ciclo y se detienen fuera de pantalla, con la pestaña oculta o con «Pausar animaciones»). Cada escena
// es decorativa (aria-hidden) y lleva antes un párrafo sr-only con el texto alternativo equivalente. Sin JavaScript o
// con movimiento reducido se ve el estado final, completo y quieto.
export type TarjetaAnimada = {
  id: string;
  n: string;
  titulo: string;
  texto: string;
  alt?: string;
  modulo: string;
  [clave: string]: unknown;
};
export type TextosAnimadas = { verModulo: string; tarjetas: TarjetaAnimada[] };

// Qué franja cubre cada día en el cuadrante: m mañana, t tarde, n noche, h hueco por cubrir, punto libre.
const PLAN = ["mmmmmm.", "tttt.h.", ".nn.nn."];
// Treinta y seis marcas radiales del anillo de captura, a diez grados una de otra.
const MARCAS = Array.from({ length: 36 }, (_, k) => k);
// Cuatro tramos de proximidad: cada uno lleva icono y palabra, no solo color. Los cortes (en segundos del ciclo) son
// las distancias de 90, 50 y 25 m de un acercamiento lineal de 120 m a 8 m que empieza a los 0,4 s y dura 8,4 s.
const ICONOS_PROX: NombreIcono[] = ["cerrar", "aviso", "ubicacion", "check"];
const CORTES_PROX = [2.65, 5.65, 7.525];
// Trayectoria dibujada hacia la zona de trabajo, en el sistema de coordenadas del lienzo de 200 por 112.
const TRAYECTO = "M20 98C44 100 52 70 72 76C88 80 92 62 100 56";
const v = (o: Record<string, string | number>) => o as unknown as CSSProperties;

type Tono = "neutro" | "ambar" | "rojo" | "verde";
// Tres estados apilados que se relevan en el ciclo: el primero visible al empezar, el segundo entre `a` y `b` segundos y
// el tercero desde `b` hasta el final. Cada uno lleva icono y palabra, no solo color.
function Fases({ items, cortes, tonos, iconos }: { items: string[]; cortes: [number, number]; tonos: Tono[]; iconos?: NombreIcono[] }) {
  const [a, b] = cortes;
  const estilos = [v({ "--w": `${a}s` }), v({ "--t": `${a}s`, "--w": `${b - a}s` }), v({ "--t": `${b}s` })];
  return (
    <span className="tj-fases">
      {items.map((x, k) => (
        <span key={x} className={`tj-fase tj-fase-${k + 1}`} data-t={tonos[k]} style={estilos[k]}>
          {iconos?.[k] ? <Icono nombre={iconos[k]!} aria-hidden="true" /> : null}
          {x}
        </span>
      ))}
    </span>
  );
}

function Cabeza({ t, id }: { t: TarjetaAnimada; id: string }) {
  return (
    <header>
      <span className="tj-n" aria-hidden="true">
        {t.n}
      </span>
      <h3 id={id}>{t.titulo}</h3>
      <p>{t.texto}</p>
    </header>
  );
}

export default function TarjetasAnimadas({ t, hrefModulo }: { t: TextosAnimadas; hrefModulo: (modulo: string) => string }) {
  const por = (id: string) => t.tarjetas.find((x) => x.id === id) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const fichaje = por("fichaje");
  const zona = por("zona");
  const cuadrante = por("cuadrante");
  const rondas = por("rondas");
  const horas = por("horas");
  const activos = por("activos");
  const partes = por("partes");
  const gracia = por("gracia");
  const ver = (c: Record<string, any>) => ( // eslint-disable-line @typescript-eslint/no-explicit-any
    <Link className="enlace-flecha" href={hrefModulo(c.modulo)}>
      {t.verModulo}
    </Link>
  );
  const tonosSecuencia: Tono[] = ["neutro", "ambar", "verde"];
  const toques = (...ts: number[]): ReactNode => ts.map((x) => <i key={x} className="tj-toque" style={v({ "--t": `${x}s` })} />);

  return (
    <div className="tj-bloques">
      <div className="tj-rejilla" id="demo-modulos" data-bucle="" data-ciclo-ms="10500">
        <article className="tj" aria-labelledby="tj-fichaje">
          <Cabeza t={fichaje as TarjetaAnimada} id="tj-fichaje" />
          <p className="sr-only">{fichaje.alt}</p>
          <div className="tj-escena" aria-hidden="true">
            <p className="tj-etiqueta">
              <Icono nombre="toque" />
              {fichaje.camara}
            </p>
            <div className="tj-camara">
              <span className="tj-aro">
                {MARCAS.map((k) => (
                  <i key={k} className="tj-marca" style={v({ "--a": k * 10, "--k": k })} />
                ))}
              </span>
              <span className="tj-disco">
                <svg className="tj-cara" viewBox="0 0 100 100" width="106" height="106">
                  <path className="tj-cara-hombros" d="M12 104c2-20 17-29 38-29s36 9 38 29z" />
                  <path className="tj-cara-cabeza" d="M50 17c-14 0-22 11-22 26 0 16 9 30 22 30s22-14 22-30c0-15-8-26-22-26z" />
                  <path className="tj-cara-pelo" d="M28 41c0-16 9-26 22-26s22 10 22 26c-5-8-10-12-17-13-8 2-18 5-27 13z" />
                  <path className="tj-cara-rasgo" d="M37 45q4-3 8 0M55 45q4-3 8 0M50 47v9q-3 3-5 2M42 63q8 6 16 0" />
                </svg>
                <i className="tj-relleno" />
                <svg className="tj-visto" viewBox="0 0 24 24" width="52" height="52">
                  <path d="M5 12.5l4.2 4.2L19 7" />
                </svg>
                <i className="tj-destello" />
              </span>
              <i className="tj-esq" data-c="tl" />
              <i className="tj-esq" data-c="tr" />
              <i className="tj-esq" data-c="bl" />
              <i className="tj-esq" data-c="br" />
            </div>
            <p className="tj-estado">
              <Icono nombre="check" />
              {fichaje.estado}
            </p>
            <p className="tj-recibo">
              <span>{fichaje.recibo}</span>
              <code className="mono">{fichaje.codigo}</code>
            </p>
            <p className="tj-pie">{fichaje.pie}</p>
          </div>
          {ver(fichaje)}
        </article>

        <article className="tj" aria-labelledby="tj-zona">
          <Cabeza t={zona as TarjetaAnimada} id="tj-zona" />
          <p className="sr-only">{zona.alt}</p>
          <div className="tj-escena" aria-hidden="true">
            <p className="tj-etiqueta">
              <Icono nombre="ubicacion" />
              {zona.lectura}
            </p>
            <div className="tj-mapa">
              <div className="tj-lienzo">
                <svg viewBox="0 0 200 112" width="200" height="112">
                  <circle className="tj-zona-aro" cx="100" cy="56" r="30" />
                  <path className="tj-via-borde" pathLength="100" d={TRAYECTO} />
                  <path className="tj-via" pathLength="100" d={TRAYECTO} />
                </svg>
                <span className="tj-punto" />
              </div>
            </div>
            <span className="tj-prox-pastilla">
              <i className="tj-prox-muestra" />
              <span className="tj-tramos">
                {zona.tramos.map((x: { texto: string }, k: number) => (
                  <span
                    key={x.texto}
                    className={`tj-tramo tj-tramo-${k + 1}`}
                    style={v({ "--t": `${CORTES_PROX[k - 1] ?? 0}s`, "--w": `${Math.max(0, (CORTES_PROX[k] ?? 0) - (CORTES_PROX[k - 1] ?? 0))}s` })}
                  >
                    <Icono nombre={ICONOS_PROX[k]!} />
                    {x.texto}
                  </span>
                ))}
              </span>
            </span>
            <p className="tj-medida">
              <span>{zona.distancia}</span>
              <b className="tj-dist" />
            </p>
            <span className="tj-pista tj-pista-prox">
              <i />
            </span>
            <p className="tj-pie">{zona.pie}</p>
          </div>
          {ver(zona)}
        </article>

        <article className="tj" aria-labelledby="tj-cuadrante">
          <Cabeza t={cuadrante as TarjetaAnimada} id="tj-cuadrante" />
          <p className="sr-only">{`${cuadrante.titulo}: ${cuadrante.publicado}`}</p>
          <div className="tj-escena" aria-hidden="true">
            <div className="tj-cuadro">
              <span />
              {cuadrante.dias.map((d: string) => (
                <b key={d}>{d}</b>
              ))}
              {cuadrante.franjas.map((fr: string, f: number) => (
                <span key={fr} className="tj-fila" style={{ display: "contents" }}>
                  <em>{fr}</em>
                  {PLAN[f]!.split("").map((c, d) => (
                    <i key={d} className="tj-celda" data-t={c} style={v({ "--k": f * 2 + d })}>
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
                <Icono nombre="check" />
                {cuadrante.publicado}
              </b>
            </p>
          </div>
          {ver(cuadrante)}
        </article>

        <article className="tj" aria-labelledby="tj-rondas">
          <Cabeza t={rondas as TarjetaAnimada} id="tj-rondas" />
          <p className="sr-only">{rondas.alt}</p>
          <div className="tj-escena" aria-hidden="true">
            <div className="tj-ronda">
              <span className="tj-ronda-linea">
                <i />
              </span>
              {rondas.puntos.map((p: { lugar: string }, k: number) => (
                <b key={p.lugar} className="tj-rp" style={v({ "--p": k * 33.333, "--t": `${[0.5, 2.3, 4.1, 5.9][k]}s` })} />
              ))}
              <span className="tj-ronda-movil">
                <Icono nombre="movil" />
                {toques(0.5, 2.3, 4.1, 5.9)}
              </span>
            </div>
            <ul className="tj-filas tj-ronda-filas">
              {rondas.puntos.map((p: { lugar: string; hora: string }, k: number) => (
                <li key={p.lugar} style={v({ "--t": `${[0.5, 2.3, 4.1, 5.9][k]}s` })}>
                  <span className="tj-quien">
                    <b>{p.lugar}</b>
                    {p.hora}
                  </span>
                  <span className="tj-pastilla">{rondas.hecho}</span>
                </li>
              ))}
            </ul>
            <p className="tj-estado tj-estado-fin" style={v({ "--t": "6.6s" })}>
              <Icono nombre="check" />
              {rondas.cuenta}
            </p>
          </div>
          {ver(rondas)}
        </article>
      </div>

      <div className="tj-rejilla tj-rejilla-ancha" id="demo-horas" data-bucle="" data-ciclo-ms="15500">
        <article className="tj tj-ancha" aria-labelledby="tj-horas">
          <Cabeza t={horas as TarjetaAnimada} id="tj-horas" />
          <p className="sr-only">{horas.alt}</p>
          <div className="tj-escena tj-horas" aria-hidden="true">
            <div className="tj-horas-vistas">
              <section className="tj-vista">
                <h4>{horas.vistaOperador}</h4>
                <p className="tj-hora-reloj">
                  <span>{horas.reloj}</span>
                  <b className="tj-reloj" />
                </p>
                <div className="tj-anillo">
                  <svg viewBox="0 0 120 120" width="116" height="116">
                    <circle className="tj-anillo-fondo" cx="60" cy="60" r="50" pathLength="100" />
                    <circle className="tj-anillo-relleno" cx="60" cy="60" r="50" pathLength="100" />
                  </svg>
                  <span className="tj-anillo-texto">
                    <span>{horas.jornada}</span>
                    <b className="tj-e" />
                    <small>{horas.de}</small>
                  </span>
                </div>
                <ol className="tj-ticks">
                  {Array.from({ length: 8 }, (_, k) => (
                    <li key={k} style={v({ "--t": `${(k + 1) * 1 + 0.3}s` })} />
                  ))}
                </ol>
              </section>
              <section className="tj-vista">
                <h4>{horas.vistaEmpresa}</h4>
                <p className="tj-hora-reloj">
                  <span>{horas.reloj}</span>
                  <b className="tj-reloj" />
                </p>
                <ul className="tj-filas">
                  {horas.filas.map((f: { quien: string; dato: string; estado: string }, k: number) => (
                    <li key={f.quien}>
                      <span className="tj-quien">
                        <b>{f.quien}</b>
                        {f.dato}
                      </span>
                      <span className="tj-hrs tj-e-fila" />
                      {k === 0 ? (
                        <span className="tj-pastilla tj-p-hora">{f.estado}</span>
                      ) : (
                        <span className="tj-pastilla tj-p-hora tj-doble" style={v({ "--t": k === 1 ? "9.5s" : "11.1s" })}>
                          <span className="pend">{horas.pendiente}</span>
                          <span className="ok">{f.estado}</span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="tj-totales">
                  <span>
                    {horas.total} <b className="tj-tot" />
                  </span>
                  <span>
                    {horas.pendientes} <b className="tj-pen" />
                  </span>
                </p>
              </section>
            </div>
          </div>
          {ver(horas)}
        </article>
      </div>

      <div className="tj-rejilla tj-rejilla-tres" id="demo-modulos-2" data-bucle="" data-ciclo-ms="10500">
        <article className="tj" aria-labelledby="tj-activos">
          <Cabeza t={activos as TarjetaAnimada} id="tj-activos" />
          <p className="sr-only">{activos.alt}</p>
          <div className="tj-escena" aria-hidden="true">
            <div className="tj-act">
              <span className="tj-act-zona">{activos.almacen}</span>
              <span className="tj-act-zona">{activos.puesto}</span>
              <span className="tj-pieza">
                <Icono nombre="paquete" />
                <b>{activos.pieza}</b>
                {toques(2.5, 5.1)}
              </span>
            </div>
            <Fases items={activos.estados.map((x: { texto: string }) => x.texto)} cortes={[2.2, 4.9]} tonos={tonosSecuencia} />
            <ul className="tj-registro">
              {activos.registro.map((x: string, k: number) => (
                <li key={x} style={v({ "--t": `${[2.6, 5.2][k]}s` })}>
                  <Icono nombre="check" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
          {ver(activos)}
        </article>

        <article className="tj" aria-labelledby="tj-partes">
          <Cabeza t={partes as TarjetaAnimada} id="tj-partes" />
          <p className="sr-only">{partes.alt}</p>
          <div className="tj-escena" aria-hidden="true">
            <div className="tj-parte">
              <ul className="tj-parte-lineas">
                {partes.lineas.map((x: string, k: number) => (
                  <li key={x} style={v({ "--t": `${0.4 + k * 0.6}s` })}>
                    <Icono nombre="check" />
                    {x}
                  </li>
                ))}
              </ul>
              <div className="tj-firma">
                <span>{partes.firma}</span>
                <svg viewBox="0 0 100 36" width="100" height="36">
                  <path pathLength="100" d="M4 26C10 6 18 4 19 18s6 16 12 4 8-18 14-6 8 12 14 0 10-14 18-4" />
                </svg>
              </div>
            </div>
            <Fases items={partes.estados.map((x: { texto: string }) => x.texto)} cortes={[3.6, 5.2]} tonos={tonosSecuencia} />
            <p className="tj-recibo tj-recibo-fin" style={v({ "--t": "5.4s" })}>
              <span>{partes.recibo}</span>
              <code className="mono">{partes.codigo}</code>
            </p>
          </div>
          {ver(partes)}
        </article>

        <article className="tj" aria-labelledby="tj-gracia">
          <Cabeza t={gracia as TarjetaAnimada} id="tj-gracia" />
          <p className="sr-only">{gracia.alt}</p>
          <div className="tj-escena" aria-hidden="true">
            <p className="tj-gracia-num">
              <span>{gracia.restan}</span>
              <b className="tj-cuenta" />
            </p>
            <span className="tj-pista tj-pista-gracia">
              <i />
            </span>
            <Fases items={gracia.estados.map((x: { texto: string }) => x.texto)} cortes={[4.4, 6]} tonos={tonosSecuencia} />
            <ul className="tj-hitos">
              <li style={v({ "--t": "4.5s" })}>
                <Icono nombre="check" />
                {gracia.aviso}
              </li>
              <li style={v({ "--t": "6.1s" })}>
                <Icono nombre="check" />
                {gracia.acta}
              </li>
            </ul>
            <p className="tj-pie">{gracia.pie}</p>
          </div>
          {ver(gracia)}
        </article>
      </div>
    </div>
  );
}
