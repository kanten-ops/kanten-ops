"use client";

import { useEffect, useId, useRef } from "react";
import EnlaceApp from "@/componentes/app/EnlaceApp";
import { estaActivoApp, type DestinoApp } from "@/lib/navegacion";
import { Icono } from "./iconos";

/**
 * Hoja inferior del destino «Más» de la app: el resto de módulos agrupados y con iconos. Es un diálogo modal: el foco
 * entra y queda dentro, Escape o pulsar fuera lo cierran y el foco vuelve al botón que lo abrió.
 */
export default function HojaMas({ grupos, ruta, insignias, onCerrar }: {
  grupos: { grupo: string; destinos: DestinoApp[] }[]; ruta: string; insignias: Record<string, number>; onCerrar: () => void;
}) {
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    caja.current?.querySelector<HTMLElement>("a, button")?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onCerrar(); return; }
      if (e.key !== "Tab" || !caja.current) return;
      const f = [...caja.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      if (f.length === 0) return;
      const a = f[0]!;
      const z = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener("keydown", alTeclear);
    return () => { document.removeEventListener("keydown", alTeclear); previo?.focus?.(); };
  }, [onCerrar]);
  return (
    <div className="hoja-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="hoja-mas" role="dialog" aria-modal="true" aria-labelledby={id} ref={caja} data-testid="hoja-mas">
        <div className="hoja-asa" aria-hidden="true" />
        <div className="fila">
          <h2 id={id} style={{ margin: 0 }}>Más</h2>
          <div className="espacio" />
          <button type="button" className="btn btn-s" onClick={onCerrar}>Cerrar</button>
        </div>
        {grupos.map((g) => (
          <section key={g.grupo} aria-label={g.grupo}>
            <h3 className="hoja-grupo">{g.grupo}</h3>
            <ul className="hoja-lista">
              {g.destinos.map((d) => (
                <li key={d.href}>
                  <EnlaceApp href={d.href} className="hoja-enlace" aria-current={estaActivoApp(ruta, d.href) ? "page" : undefined}>
                    <Icono id={d.icono} width={22} height={22} />
                    <span>{d.texto}</span>
                    {insignias[d.href] ? <span className="insignia-num" data-testid={`insignia-${d.texto.toLowerCase()}`}>{insignias[d.href]}<span className="solo-lector"> pendientes</span></span> : null}
                  </EnlaceApp>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
