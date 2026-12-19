"use client";
import Link from "./Enlace";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { estadoServidor, leerEstado, suscribirEstado } from "../lib/animacion-cliente";
import Captura from "./Captura";

export type PasoRecorrido = { id: string; pestana: string; titulo: string; texto: string; imagen: string; alt: string; familia?: string };
export type FamiliaRecorrido = { id: string; titulo: string; plan: string; texto: string };
export type TextosRecorrido = { aria: string; ver: string; pausa: string; seguir: string; pasoDe: string };

const TIEMPO = 4.5; // segundos por pantalla

// Recorrido de pantallas del producto: una barra de pestañas, un contador «01 / 08», el texto y la captura de la
// misma pantalla a la misma altura, y una barra de progreso que dura 4,5 s. La propia animación de la barra manda
// el avance (al terminar pasa a la siguiente), así la barra y el cambio van siempre a la par; se pausa al pasar el
// ratón, al enfocar con el teclado, con su botón de pausa o con el botón global «Pausar animaciones», y se reanuda
// donde estaba. Con movimiento reducido o sin JavaScript no avanza sola hasta que se pulse «Reanudar animaciones»:
// se ve la primera pantalla y se cambia con las pestañas.
export default function Recorrido({ pasos, t, href, familias }: { pasos: PasoRecorrido[]; t: TextosRecorrido; href: string; familias?: FamiliaRecorrido[] }) {
  const [i, setI] = useState(0);
  const [encima, setEncima] = useState(false);
  const [enfocado, setEnfocado] = useState(false);
  const [detenido, setDetenido] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const n = pasos.length;
  const global = useSyncExternalStore(suscribirEstado, leerEstado, estadoServidor);
  const [enPantalla, setEnPantalla] = useState(false);
  const pausado = encima || enfocado || detenido || global === "pausa";
  const auto = enPantalla && (global === "marcha" || global === "pausa");

  useEffect(() => {
    const el = raiz.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => setEnPantalla(!!es[0]?.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // La pestaña activa se mantiene a la vista cuando la barra desplaza de lado (pantallas estrechas).
  useEffect(() => {
    const l = lista.current;
    const tab = document.getElementById(`rec-p-${i}`);
    if (!l || !tab || l.scrollWidth <= l.clientWidth + 1) return;
    l.scrollTo({ left: tab.offsetLeft - (l.clientWidth - tab.offsetWidth) / 2, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [i]);

  const avanzar = useCallback(() => setI((k) => (k + 1) % n), [n]);
  const elegir = useCallback((k: number, foco = false) => {
    setI(k);
    if (foco) document.getElementById(`rec-p-${k}`)?.focus();
  }, []);

  const tecla = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); elegir((i + 1) % n, true); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); elegir((i + n - 1) % n, true); }
    else if (e.key === "Home") { e.preventDefault(); elegir(0, true); }
    else if (e.key === "End") { e.preventDefault(); elegir(n - 1, true); }
  };

  const paso = pasos[i]!;
  const familia = familias?.find((f) => f.id === paso.familia);
  const dos = (k: number) => String(k).padStart(2, "0");
  return (
    <div
      className="recorrido"
      ref={raiz}
      data-pausa={pausado ? "1" : "0"}
      onMouseEnter={() => setEncima(true)}
      onMouseLeave={() => setEncima(false)}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setEnfocado(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEnfocado(false); }}
    >
      <div className="recorrido-cinta">
        <div className="recorrido-pestanas" role="tablist" aria-label={t.aria} onKeyDown={tecla} ref={lista}>
          {pasos.map((p, k) => (
            <button
              key={p.id}
              id={`rec-p-${k}`}
              role="tab"
              type="button"
              aria-selected={k === i}
              aria-controls="rec-panel"
              tabIndex={k === i ? 0 : -1}
              className="recorrido-pestana"
              onClick={() => elegir(k)}
            >
              {p.pestana}
            </button>
          ))}
        </div>
        {auto ? (
          <button type="button" className="recorrido-pausa" aria-pressed={detenido} aria-label={detenido ? t.seguir : t.pausa} title={detenido ? t.seguir : t.pausa} onClick={() => setDetenido((d) => !d)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
              {detenido ? <path d="M8 5.5v13l11-6.5z" fill="currentColor" /> : <path d="M7.5 5h3.2v14H7.5zM13.3 5h3.2v14h-3.2z" fill="currentColor" />}
            </svg>
          </button>
        ) : null}
      </div>
      <span className="recorrido-barra" aria-hidden="true" data-activa={auto ? "1" : "0"}>
        <i key={`${i}-${auto ? 1 : 0}`} style={{ animationDuration: `${TIEMPO}s` }} onAnimationEnd={avanzar} />
      </span>
      <div id="rec-panel" role="tabpanel" aria-labelledby={`rec-p-${i}`} className="recorrido-panel">
        <div className="recorrido-texto">
          <p className="recorrido-meta">
            <b className="recorrido-cuenta">
              <span className="sr-only">{t.pasoDe.replace("{n}", String(i + 1)).replace("{total}", String(n))}</span>
              <span aria-hidden="true">
                {dos(i + 1)} / {dos(n)}
              </span>
            </b>
            {familia ? (
              <span>
                {familia.titulo} · {familia.plan}
              </span>
            ) : null}
          </p>
          <div className="recorrido-textos">
            {pasos.map((p, k) => (
              <div key={p.id} className="recorrido-paso" data-activo={k === i ? "1" : "0"}>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
                <Link className="enlace-flecha" href={`${href}#${p.id}`}>
                  {t.ver}
                </Link>
              </div>
            ))}
          </div>
        </div>
        <div className="recorrido-vista" key={paso.id}>
          <Captura nombre={paso.imagen} alt={paso.alt} tamanos="(min-width: 1100px) 780px, 94vw" />
        </div>
      </div>
    </div>
  );
}
