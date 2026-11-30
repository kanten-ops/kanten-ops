import Link from "./Enlace";
import type { ReactNode } from "react";
import { Icono } from "./Iconos";
import { Logo } from "./Cabecera";
import { marca, mensajes, ruta } from "../lib/i18n";

export function enlace(idioma: string, href: string) {
  const [camino, ancla] = href.split("#");
  return `${ruta(idioma, camino ?? "")}${ancla ? `#${ancla}` : ""}`;
}

export function CabezaPagina({
  idioma,
  etiqueta,
  titulo,
  intro,
  migas,
  children,
}: {
  idioma: string;
  etiqueta: string;
  titulo: string;
  intro?: string;
  migas: { texto: string; href?: string }[];
  children?: ReactNode;
}) {
  const m = mensajes(idioma);
  return (
    <section className="pagina-cabeza">
      <div className="contenedor">
        <nav className="migas" aria-label={m.comun.migas}>
          <ol>
            <li>
              <Link href={ruta(idioma)}>{m.comun.inicio}</Link>
            </li>
            {migas.map((x) => (
              <li key={x.texto}>{x.href ? <Link href={enlace(idioma, x.href)}>{x.texto}</Link> : <span aria-current="page">{x.texto}</span>}</li>
            ))}
          </ol>
        </nav>
        <span className="etiqueta">{etiqueta}</span>
        <h1>{titulo}</h1>
        {intro ? <p className="lead">{intro}</p> : null}
        {children}
      </div>
    </section>
  );
}

export function LlamadaPiloto({ idioma, titulo, texto, cta }: { idioma: string; titulo?: string; texto?: string; cta?: string }) {
  const m = mensajes(idioma);
  return (
    <section className="seccion">
      <div className="contenedor">
        <div className="llamada">
          <div>
            <h2>{titulo ?? m.inicio.pilotoTitulo}</h2>
            <p>{texto ?? m.inicio.pilotoTexto}</p>
          </div>
          <div>
            <Link className="btn btn-primario" href={ruta(idioma, "pilotos")}>
              {cta ?? m.comun.cta}
              <Icono nombre="flecha" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function BarraEstado({ idioma }: { idioma: string }) {
  const m = mensajes(idioma);
  return (
    <div className="barra-estado" role="note">
      <div className="contenedor">
        <span>{m.comun.estadoCorto}</span>
        <Link href={ruta(idioma, "pilotos")}>{m.comun.estadoEnlace}</Link>
      </div>
    </div>
  );
}

export function Pie({ idioma }: { idioma: string }) {
  const m = mensajes(idioma);
  return (
    <footer className="pie">
      <div className="contenedor">
        <div className="pie-rejilla">
          <div className="pie-marca">
            <Logo idioma={idioma} marca={marca} etiquetaProvisional={m.comun.nombreProvisional} inicio={m.comun.inicio} />
            <p style={{ marginTop: 16, maxWidth: 320 }}>{m.pie.resumen}</p>
          </div>
          {m.pie.columnas.map((col) => (
            <div key={col.titulo}>
              <h2>{col.titulo}</h2>
              <ul>
                {col.enlaces.map((e) => (
                  <li key={e.href}>
                    <Link href={enlace(idioma, e.href)}>{e.texto}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="pie-legal">
          <p>{m.pie.aviso}</p>
          <p>{m.pie.revision}</p>
        </div>
      </div>
    </footer>
  );
}
