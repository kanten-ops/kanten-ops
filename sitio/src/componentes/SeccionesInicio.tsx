import type { CSSProperties } from "react";
import { Icono } from "./Iconos";

type Inicio = {
  familiaEtiqueta: string; familiaTitulo: string; familiaTexto: string;
  familia: { nombre: string; rol: string; texto: string }[];
  modulosTitulo: string; modulos: string[]; metodosTitulo: string; metodos: string[];
  cadenaEtiqueta: string; cadenaTitulo: string; cadenaTexto: string; cadenaRotulo: string;
  cadenaEventos: { tipo: string; hora: string }[]; cadenaAnterior: string; cadenaPropia: string;
  sinRedEtiqueta: string; sinRedTitulo: string; sinRedTexto: string; sinRedSinSenal: string; sinRedConSenal: string;
  sinRedPendiente: string; sinRedEnviado: string; sinRedRotulo: string;
  cifrasEtiqueta: string; cifrasTitulo: string; cifrasTexto: string; cifras: { valor: number; etiqueta: string }[];
};

// Huellas ficticias y fijas, de seis caracteres, solo para ilustrar el encadenado.
const HUELLAS = ["0000a1", "7f3c9e", "b21d04", "e85a7b", "4c90f2"];

export function Familia({ i }: { i: Inicio }) {
  return (
    <section className="seccion seccion-alterna" aria-labelledby="familia">
      <div className="contenedor">
        <div className="cabeza-seccion">
          <span className="etiqueta">{i.familiaEtiqueta}</span>
          <h2 id="familia">{i.familiaTitulo}</h2>
          <p>{i.familiaTexto}</p>
        </div>
        <div className="rejilla r3">
          {i.familia.map((f, n) => (
            <div className="familia-tarjeta" key={f.nombre} style={{ "--tono": n } as CSSProperties}>
              <span className="familia-rol">{f.rol}</span>
              <h3>{f.nombre}</h3>
              <p>{f.texto}</p>
            </div>
          ))}
        </div>
        <div className="familia-fila">
          <div>
            <h3 className="familia-sub">{i.modulosTitulo}</h3>
            <ul className="chips">
              {i.modulos.map((x) => (
                <li key={x}>
                  <Icono nombre="cruz" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="familia-sub">{i.metodosTitulo}</h3>
            <ul className="chips chips-alt">
              {i.metodos.map((x) => (
                <li key={x}>
                  <Icono nombre="toque" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Cadena({ i }: { i: Inicio }) {
  return (
    <section className="seccion banda" aria-labelledby="cadena">
      <div className="contenedor">
        <div className="cabeza-seccion">
          <span className="etiqueta">{i.cadenaEtiqueta}</span>
          <h2 id="cadena">{i.cadenaTitulo}</h2>
          <p>{i.cadenaTexto}</p>
        </div>
        <div className="cadena-zona">
          <span className="rotulo-maqueta">{i.cadenaRotulo}</span>
          <ol className="cadena" aria-label={i.cadenaTitulo}>
            {i.cadenaEventos.map((e, n) => (
              <li className="bloque" key={e.tipo} style={{ "--n": n } as CSSProperties}>
                <span className="bloque-tipo">{e.tipo}</span>
                <span className="bloque-hora">{e.hora}</span>
                <span className="huella">
                  <small>{i.cadenaAnterior}</small>
                  <code>{HUELLAS[n]}</code>
                </span>
                <span className="huella propia">
                  <small>{i.cadenaPropia}</small>
                  <code>{HUELLAS[n + 1]}</code>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function SinRed({ i }: { i: Inicio }) {
  return (
    <section className="seccion" aria-labelledby="sinred">
      <div className="contenedor dos-col">
        <div>
          <span className="etiqueta">{i.sinRedEtiqueta}</span>
          <h2 id="sinred">{i.sinRedTitulo}</h2>
          <p className="lead">{i.sinRedTexto}</p>
        </div>
        <div className="sinred-zona">
          <span className="rotulo-maqueta claro">{i.sinRedRotulo}</span>
          <div className="sinred-tarjeta">
            <div className="sinred-senal">
              <span className="senal-icono off"><Icono nombre="sinRed" /></span>
              <span className="senal-icono on"><Icono nombre="red" /></span>
              <span className="senal-texto off">{i.sinRedSinSenal}</span>
              <span className="senal-texto on">{i.sinRedConSenal}</span>
            </div>
            <div className="sinred-recibo">
              <span className="recibo-codigo">K7-4Q2</span>
              <span className="recibo-estado">
                <span className="estado pendiente">{i.sinRedPendiente}</span>
                <span className="estado enviado"><Icono nombre="check" />{i.sinRedEnviado}</span>
              </span>
            </div>
            <div className="sinred-barra" aria-hidden="true"><span /></div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Cifras({ i }: { i: Inicio }) {
  return (
    <section className="seccion seccion-alterna" aria-labelledby="cifras">
      <div className="contenedor">
        <div className="cabeza-seccion">
          <span className="etiqueta">{i.cifrasEtiqueta}</span>
          <h2 id="cifras">{i.cifrasTitulo}</h2>
          <p>{i.cifrasTexto}</p>
        </div>
        <div className="cifras">
          {i.cifras.map((c) => (
            <div className="cifra" key={c.etiqueta}>
              <span className="cifra-valor" data-contador={c.valor}>
                {c.valor.toLocaleString("es-ES")}
              </span>
              <span className="cifra-etiqueta">{c.etiqueta}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
