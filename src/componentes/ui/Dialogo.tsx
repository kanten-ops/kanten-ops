"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/** Diálogo modal accesible: foco dentro, Escape cierra y devuelve el foco a quien lo abrió. */
export default function Dialogo({ titulo, onCerrar, children, ancho = false }: { titulo: string; onCerrar: () => void; children: ReactNode; ancho?: boolean }) {
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    const primero = caja.current?.querySelector<HTMLElement>("input, select, textarea, button");
    primero?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
      if (e.key === "Tab" && caja.current) {
        const f = [...caja.current.querySelectorAll<HTMLElement>("input, select, textarea, button, [href]")].filter((x) => !x.hasAttribute("disabled"));
        if (f.length === 0) return;
        const a = f[0]!;
        const z = f[f.length - 1]!;
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      previo?.focus?.();
    };
  }, [onCerrar]);
  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className={`modal${ancho ? " ancho" : ""}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={caja}>
        <h2 id={id}>{titulo}</h2>
        {children}
      </div>
    </div>
  );
}
