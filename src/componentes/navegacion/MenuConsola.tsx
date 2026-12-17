"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { abiertoPorDefecto, agrupar, atajoDe, buscar, entradaActiva, type EntradaMenu } from "@/lib/navegacion";
import { Icono } from "./iconos";

const leerAbiertos = (clave: string): string[] => {
  try { const v = JSON.parse(localStorage.getItem(clave) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
};

/**
 * Menú lateral de la consola: entradas agrupadas por secciones plegables (la de la página actual siempre abierta),
 * buscador y atajos. En pantallas estrechas el contenedor lo convierte en un cajón; aquí solo importa que, estando
 * cerrado, no reciba foco. Las secciones plegadas siguen en el documento pero ocultas (atributo hidden).
 */
export default function MenuConsola({ entradas, ruta, abierto, onNavegar }: { entradas: EntradaMenu[]; ruta: string; abierto: boolean; onNavegar: () => void }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [manuales, setManuales] = useState<string[]>([]);
  const buscador = useRef<HTMLInputElement>(null);
  const grupos = useMemo(() => agrupar(entradas), [entradas]);
  // Cada modo recuerda lo suyo: en el entero, los grupos plegados; en el plegado, los desplegados.
  const clave = abiertoPorDefecto(entradas) ? "kanten.menu.plegados" : "kanten.menu.desplegados";
  const activa = entradaActiva(ruta, entradas);
  const resultados = useMemo(() => (texto.trim() ? buscar(entradas, texto) : null), [entradas, texto]);

  // Lo que la persona dejó abierto se recuerda; leerlo es un añadido, no una condición.
  useEffect(() => { const t = setTimeout(() => setManuales(leerAbiertos(clave)), 0); return () => clearTimeout(t); }, [clave]);
  const alternar = (g: string) => {
    const nuevo = manuales.includes(g) ? manuales.filter((x) => x !== g) : [...manuales, g];
    setManuales(nuevo);
    try { localStorage.setItem(clave, JSON.stringify(nuevo)); } catch { /* sin almacenamiento: se olvida al recargar */ }
  };
  // Con pocas entradas todo está abierto y la persona pliega lo que no usa; con muchas, solo la sección activa y lo que ella abrió.
  const todoAbierto = abiertoPorDefecto(entradas);
  const estaAbierto = (g: string) => activa?.grupo === g || (todoAbierto ? !manuales.includes(g) : manuales.includes(g));

  // Atajos: «/» enfoca el buscador; «g» y una letra llevan a la entrada.
  useEffect(() => {
    let armado = 0;
    const alTeclear = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
      if (e.key === "/") { e.preventDefault(); buscador.current?.focus(); return; }
      if (armado && Date.now() - armado < 1500) {
        armado = 0;
        const dest = atajoDe(entradas, e.key);
        if (dest) { e.preventDefault(); router.push(dest.href); onNavegar(); }
        return;
      }
      if (e.key.toLowerCase() === "g") armado = Date.now();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [entradas, router, onNavegar]);

  // Al abrir el cajón el foco pasa al buscador.
  useEffect(() => { if (abierto && window.matchMedia("(max-width: 860px)").matches) buscador.current?.focus(); }, [abierto]);

  const enlace = (e: EntradaMenu) => (
    <Link key={e.href} href={e.href} className="enlace-lateral" aria-current={activa?.href === e.href ? "page" : undefined} onClick={() => { setTexto(""); onNavegar(); }}>
      <Icono id={e.icono} /> <span className="enlace-texto">{e.texto}</span>
      {e.atajo ? <kbd className="atajo" aria-hidden="true">g {e.atajo}</kbd> : null}
    </Link>
  );

  function alBuscar(ev: KeyboardEvent<HTMLInputElement>) {
    if (ev.key === "Enter" && resultados && resultados[0]) { ev.preventDefault(); router.push(resultados[0].href); setTexto(""); onNavegar(); }
    if (ev.key === "Escape" && texto) { ev.stopPropagation(); setTexto(""); }
  }

  return (
    <>
      <div className="menu-buscar" role="search">
        <label htmlFor="buscar-menu" className="solo-lector">Buscar en el menú</label>
        <input id="buscar-menu" ref={buscador} type="search" value={texto} placeholder="Buscar… ( / )" autoComplete="off" onChange={(e) => setTexto(e.target.value)} onKeyDown={alBuscar} aria-describedby="ayuda-atajos-menu" />
        <span id="ayuda-atajos-menu" className="solo-lector">La barra inclinada enfoca la búsqueda. Pulsa g y una letra para ir a una sección; la letra se ve junto a cada entrada.</span>
      </div>
      {resultados ? (
        <div className="menu-resultados" role="status" aria-live="polite">
          {resultados.length === 0 ? <p className="suave pequeno" style={{ padding: "6px 12px" }}>Sin resultados para «{texto}».</p> : (
            <>
              <p className="solo-lector">{resultados.length} resultado{resultados.length === 1 ? "" : "s"}</p>
              {resultados.map(enlace)}
            </>
          )}
        </div>
      ) : null}
      <div hidden={Boolean(resultados)}>
        {grupos.map((g) => {
          const abierto = estaAbierto(g.grupo);
          const id = `menu-${g.grupo.normalize("NFD").replace(/[^a-zA-Z]+/g, "-").toLowerCase()}`;
          return (
            <section key={g.grupo} className="menu-grupo" data-grupo={g.grupo}>
              <h2 className="menu-grupo-titulo">
                <button type="button" className="menu-grupo-boton" aria-expanded={abierto} aria-controls={id} onClick={() => { if (activa?.grupo !== g.grupo) alternar(g.grupo); }}>
                  <span>{g.grupo}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={abierto ? "gira" : undefined}><path d="m9 6 6 6-6 6" /></svg>
                </button>
              </h2>
              <div id={id} className="menu-grupo-lista" hidden={!abierto}>{g.entradas.map(enlace)}</div>
            </section>
          );
        })}
      </div>
    </>
  );
}
