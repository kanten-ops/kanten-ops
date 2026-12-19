"use client";

import Link from "./Enlace";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icono, type NombreIcono } from "./Iconos";
import { LogoTipo } from "./Logotipo";

type Item = { titulo: string; desc: string; href: string };
type Grupo = { id: string; titulo: string; items: Item[]; iconos: NombreIcono[]; columnas?: boolean };

export type DatosCabecera = {
  idioma: string;
  marca: { nombre: string; sufijo: string };
  textos: { abrirMenu: string; cerrarMenu: string; menuPrincipal: string; cta: string; empezarHref: string; inicio: string; acceder: string; accederHref: string; probar: string; probarHref: string; hablar: string; hablarHref: string; accesoAntes: string; accesoEnlace: string; accesoHref: string };
  grupos: Grupo[];
  precios: { titulo: string; href: string };
};

function enlace(idioma: string, href: string) {
  const [camino, ancla] = href.split("#");
  return `/${idioma}/${camino ? `${camino}/` : ""}${ancla ? `#${ancla}` : ""}`;
}

export function Logo({ idioma, marca, inicio }: { idioma: string; marca: DatosCabecera["marca"]; inicio: string }) {
  return (
    <Link href={`/${idioma}/`} className="logo" aria-label={`${marca.nombre} ${marca.sufijo}, ${inicio}`}>
      <LogoTipo titulo={`${marca.nombre} ${marca.sufijo}`.trim()} />
    </Link>
  );
}

export default function Cabecera({ datos }: { datos: DatosCabecera }) {
  const { idioma, textos, grupos, precios, marca } = datos;
  const pathname = usePathname();
  const [abierto, setAbierto] = useState<string | null>(null);
  const [movil, setMovil] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const cierre = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Con ratón el desplegable se abre al pasar por encima y se cierra al salir de la cabecera con una espera corta.
  // Con pantalla táctil o teclado manda el botón.
  const cancelarCierre = () => {
    if (cierre.current) clearTimeout(cierre.current);
    cierre.current = null;
  };
  const alEntrar = (id: string) => {
    if (typeof window === "undefined" || !window.matchMedia("(hover: hover)").matches) return;
    cancelarCierre();
    setAbierto(id);
  };
  const alSalir = () => {
    if (typeof window === "undefined" || !window.matchMedia("(hover: hover)").matches) return;
    cancelarCierre();
    cierre.current = setTimeout(() => setAbierto(null), 160);
  };

  // Cierra los desplegables al elegir un enlace, con Escape o con un clic fuera.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (abierto) {
          document.getElementById(`boton-${abierto}`)?.focus();
          setAbierto(null);
        }
        setMovil(false);
      }
    };
    const clic = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setAbierto(null);
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("click", clic);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("click", clic);
    };
  }, [abierto]);

  const actual = (href: string) => pathname === enlace(idioma, href).split("#")[0];

  return (
    <header className="cabecera" data-abierto={abierto || movil ? "1" : "0"} onMouseLeave={alSalir} onMouseEnter={cancelarCierre}>
      <div className="contenedor cabecera-fila">
        <Logo idioma={idioma} marca={marca} inicio={textos.inicio} />

        <nav className="nav-escritorio" aria-label={textos.menuPrincipal} ref={navRef}>
          {grupos.map((g) => (
            <div
              className="nav-item"
              key={g.id}
              onMouseEnter={() => alEntrar(g.id)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAbierto((a) => (a === g.id ? null : a));
              }}
            >
              <button
                id={`boton-${g.id}`}
                type="button"
                className="nav-boton"
                aria-expanded={abierto === g.id}
                aria-controls={`panel-${g.id}`}
                onClick={() => setAbierto((a) => (a === g.id ? null : g.id))}
              >
                {g.titulo}
                <Icono nombre="chevron" />
              </button>
              <div id={`panel-${g.id}`} className="desplegable" hidden={abierto !== g.id}>
                <p className="desp-titulo" aria-hidden="true">
                  {g.titulo}
                </p>
                <div className="desp-rejilla">
                {g.items.map((it, i) => (
                  <Link key={it.href} href={enlace(idioma, it.href)} onClick={() => setAbierto(null)} aria-current={actual(it.href) && !it.href.includes("#") ? "page" : undefined}>
                    <span className="icono-caja">
                      <Icono nombre={g.iconos[i] ?? "flecha"} />
                    </span>
                    <span>
                      <strong>{it.titulo}</strong>
                      <span className="desc">{it.desc}</span>
                    </span>
                  </Link>
                ))}
                </div>
              </div>
            </div>
          ))}
          <Link className="nav-enlace" href={enlace(idioma, precios.href)} aria-current={actual(precios.href) ? "page" : undefined}>
            {precios.titulo}
          </Link>
        </nav>

        <div className="cabecera-acciones">
          <a className="nav-enlace acceso" href={textos.accederHref}>
            {textos.acceder}
          </a>
          <Link className="nav-enlace hablar" href={textos.hablarHref}>
            {textos.hablar}
          </Link>
          <a className="btn btn-secundario cta-segundo" href={textos.empezarHref}>
            {textos.cta}
          </a>
          <Link className="btn btn-primario" href={textos.probarHref}>
            {textos.probar}
          </Link>
          <button
            type="button"
            className="boton-menu"
            aria-expanded={movil}
            aria-controls="menu-movil"
            aria-label={movil ? textos.cerrarMenu : textos.abrirMenu}
            onClick={() => setMovil((m) => !m)}
          >
            <Icono nombre={movil ? "cerrar" : "menu"} />
          </button>
        </div>
      </div>

      <nav id="menu-movil" className="menu-movil" aria-label={textos.menuPrincipal} hidden={!movil}>
        <div className="contenedor">
          {grupos.map((g) => (
            <details key={g.id}>
              <summary>
                {g.titulo}
                <Icono nombre="chevron" />
              </summary>
              <ul>
                {g.items.map((it) => (
                  <li key={it.href}>
                    <Link href={enlace(idioma, it.href)} onClick={() => setMovil(false)}>
                      {it.titulo}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          ))}
          <Link className="enlace-simple" href={enlace(idioma, precios.href)} onClick={() => setMovil(false)}>
            {precios.titulo}
          </Link>
          <a className="enlace-simple" href={textos.accederHref}>
            {textos.acceder}
          </a>
          <Link className="btn btn-primario" href={textos.probarHref} onClick={() => setMovil(false)}>
            {textos.probar}
          </Link>
          <a className="btn btn-secundario" href={textos.empezarHref} onClick={() => setMovil(false)}>
            {textos.cta}
          </a>
          <Link className="enlace-simple enlace-discreto" href={textos.hablarHref} onClick={() => setMovil(false)}>
            {textos.hablar}
          </Link>
          <p className="acceso-nota">
            {textos.accesoAntes}{" "}
            <Link href={textos.accesoHref} onClick={() => setMovil(false)}>
              {textos.accesoEnlace}
            </Link>
            .
          </p>
        </div>
      </nav>
    </header>
  );
}
