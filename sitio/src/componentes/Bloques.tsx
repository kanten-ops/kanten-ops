import Link from "./Enlace";
import type { ReactNode } from "react";
import { Icono } from "./Iconos";
import { Logo } from "./Cabecera";
import { marca, mensajes, ruta } from "../lib/i18n";
import { titular } from "../lib/entidad";
import { JsonLd, migasLd } from "./DatosEstructurados";
import Volver from "./Volver";
import NotaAcceso from "./NotaAcceso";
import BloqueContacto from "./BloqueContacto";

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
      <JsonLd datos={migasLd(idioma, m.comun.inicio, migas.map((x) => ({ texto: x.texto, ruta: x.href ? enlace(idioma, x.href) : undefined })))} />
      <div className="contenedor">
        <div className="migas-fila">
          <Volver texto={m.comun.volverA} />
        </div>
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

export function LlamadaDemo({ idioma, titulo, texto, probar, probarTexto }: { idioma: string; titulo?: string; texto?: string; probar?: string; probarTexto?: string }) {
  const m = mensajes(idioma);
  return (
    <section className="seccion">
      <div className="contenedor">
        <div className="llamada">
          <div>
            <h2>{titulo ?? m.inicio.ctaTitulo}</h2>
            <p>{texto ?? m.inicio.ctaTexto}</p>
          </div>
          <div className="llamada-acciones">
            <Link className="btn btn-primario" href={probar ?? ruta(idioma, m.comun.probarHref)}>
              {probarTexto ?? m.comun.ctaProbar}
              <Icono nombre="flecha" />
            </Link>
            <a className="btn btn-secundario" href={m.comun.empezarHref}>
              {m.comun.cta}
            </a>
            <Link className="enlace-discreto" href={ruta(idioma, "demo")}>
              {m.comun.ctaDemo}
            </Link>
            <NotaAcceso idioma={idioma} />
          </div>
        </div>
        <BloqueContacto idioma={idioma} variante="linea" />
      </div>
    </section>
  );
}

export function Pie({ idioma }: { idioma: string }) {
  const m = mensajes(idioma);
  return (
    <footer className="pie">
      <div className="contenedor">
        <div className="pie-rejilla">
          <div className="pie-marca">
            <Logo idioma={idioma} marca={marca} inicio={m.comun.inicio} />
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
          <BloqueContacto idioma={idioma} variante="pie" />
        </div>
        <div className="pie-legal">
          <p>{m.pie.aviso}</p>
          <p>
            {m.pie.copia.replace("{titular}", titular)}. {m.pie.revision}
          </p>
        </div>
      </div>
    </footer>
  );
}
