"use client";
import Link from "./Enlace";
import { useCallback, useEffect, useRef, useState } from "react";
import Captura from "./Captura";

export type PasoRecorrido = { id: string; pestana: string; titulo: string; texto: string; imagen: string; alt: string; familia?: string };
export type FamiliaRecorrido = { id: string; titulo: string; plan: string; texto: string };
export type TextosRecorrido = { aria: string; ver: string; pausa: string; seguir: string };

// Recorrido de pantallas del producto: pestañas con teclado (flechas, inicio y fin) y avance
// automático cada 6 s mientras la sección está a la vista. Se detiene al usar el ratón, el foco o una
// pestaña, y no arranca con movimiento reducido. Sin JavaScript se ve la primera pantalla y los enlaces.
export default function Recorrido({ pasos, t, href, familias }: { pasos: PasoRecorrido[]; t: TextosRecorrido; href: string; familias?: FamiliaRecorrido[] }) {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const [pausado, setPausado] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const visible = useRef(false);

  useEffect(() => {
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = raiz.current;
    if (reducido || !el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => {
      visible.current = !!es[0]?.isIntersecting;
      setAuto(visible.current);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!auto || pausado) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % pasos.length), 6000);
    return () => window.clearInterval(id);
  }, [auto, pausado, pasos.length]);

  const elegir = useCallback((n: number, foco = false) => {
    setI(n);
    setPausado(true);
    if (foco) document.getElementById(`rec-p-${n}`)?.focus();
  }, []);

  const tecla = (e: React.KeyboardEvent) => {
    const n = pasos.length;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); elegir((i + 1) % n, true); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); elegir((i + n - 1) % n, true); }
    else if (e.key === "Home") { e.preventDefault(); elegir(0, true); }
    else if (e.key === "End") { e.preventDefault(); elegir(n - 1, true); }
  };

  const paso = pasos[i]!;
  return (
    <div className="recorrido" ref={raiz} onMouseEnter={() => setPausado(true)} onFocus={() => setPausado(true)}>
      <div className="recorrido-pestanas" role="tablist" aria-label={t.aria} onKeyDown={tecla}>
        {(familias && familias.length ? familias : [{ id: "todo", titulo: "", plan: "", texto: "" }]).map((f) => (
          <div key={f.id} role="presentation" className="recorrido-familia">
            {f.titulo ? (
              <p className="recorrido-familia-cabeza" role="presentation">
                <strong>{f.titulo}</strong> <span>{f.plan}</span>
              </p>
            ) : null}
            {f.texto ? <p className="recorrido-familia-texto" role="presentation">{f.texto}</p> : null}
            <div role="presentation" className="recorrido-grupo">
              {pasos.map((p, n) =>
                !f.titulo || p.familia === f.id ? (
                  <button
                    key={p.id}
                    id={`rec-p-${n}`}
                    role="tab"
                    type="button"
                    aria-selected={n === i}
                    aria-controls="rec-panel"
                    tabIndex={n === i ? 0 : -1}
                    className="recorrido-pestana"
                    onClick={() => elegir(n)}
                  >
                    {p.pestana}
                  </button>
                ) : null,
              )}
            </div>
          </div>
        ))}
        {auto ? (
          <button type="button" className="boton-texto recorrido-pausa" onClick={() => setPausado((p) => !p)}>
            {pausado ? t.seguir : t.pausa}
          </button>
        ) : null}
      </div>
      <div id="rec-panel" role="tabpanel" aria-labelledby={`rec-p-${i}`} className="recorrido-panel" key={paso.id}>
        <div className="recorrido-texto">
          <h3>{paso.titulo}</h3>
          <p>{paso.texto}</p>
          <Link className="enlace-flecha" href={`${href}#${paso.id}`}>
            {t.ver}
          </Link>
          <span className="recorrido-barra" aria-hidden="true" data-activa={auto && !pausado ? "1" : "0"} key={`${i}-${auto && !pausado}`} />
        </div>
        <Captura nombre={paso.imagen} alt={paso.alt} tamanos="(min-width: 1100px) 760px, 94vw" />
      </div>
    </div>
  );
}
