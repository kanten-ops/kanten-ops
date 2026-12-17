"use client";

import estilos from "./activos.module.css";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

export interface ManejadorFirma { exportar: () => { png: string } | null; limpiar: () => void; vacia: () => boolean }

/** Firma manuscrita con el dedo, el lápiz o el ratón. Exporta un PNG pequeño (sin fondo) en base64. */
const FirmaTactil = forwardRef<ManejadorFirma, { etiqueta: string; alCambiar?: (hayTrazo: boolean) => void }>(function FirmaTactil({ etiqueta, alCambiar }, ref) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const trazando = useRef(false);
  const hayTrazo = useRef(false);
  const [lleno, setLleno] = useState(false);

  useEffect(() => {
    const c = lienzo.current;
    if (!c) return;
    const k = window.devicePixelRatio > 1 ? 2 : 1;
    c.width = c.clientWidth * k;
    c.height = c.clientHeight * k;
    const ctx = c.getContext("2d");
    if (ctx) { ctx.scale(k, k); ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#111827"; }
  }, []);

  const punto = (e: React.PointerEvent) => {
    const r = lienzo.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function empezar(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    trazando.current = true;
    const { x, y } = punto(e);
    const ctx = lienzo.current!.getContext("2d")!;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();
  }
  function mover(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!trazando.current) return;
    const { x, y } = punto(e);
    const ctx = lienzo.current!.getContext("2d")!;
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hayTrazo.current) { hayTrazo.current = true; setLleno(true); alCambiar?.(true); }
  }
  const acabar = () => { trazando.current = false; };
  const limpiar = () => {
    const c = lienzo.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    hayTrazo.current = false;
    setLleno(false);
    alCambiar?.(false);
  };

  useImperativeHandle(ref, () => ({
    vacia: () => !hayTrazo.current,
    limpiar,
    exportar: () => {
      if (!hayTrazo.current) return null;
      // Se reduce a 480 px de ancho para que el PNG pese pocos kB.
      const c = lienzo.current!;
      const k = Math.min(1, 480 / c.width);
      const o = document.createElement("canvas");
      o.width = Math.round(c.width * k);
      o.height = Math.round(c.height * k);
      o.getContext("2d")!.drawImage(c, 0, 0, o.width, o.height);
      return { png: o.toDataURL("image/png").replace(/^data:image\/png;base64,/, "") };
    },
  }));

  return (
    <div className="firma">
      <div className="fila" style={{ justifyContent: "space-between" }}>
        <span className="etiqueta">{etiqueta}</span>
        <button type="button" className="btn btn-s" onClick={limpiar} disabled={!lleno}>Borrar</button>
      </div>
      <canvas ref={lienzo} className={estilos.lienzo} aria-label={`${etiqueta}: firma con el dedo`} data-testid="lienzo-firma"
        onPointerDown={empezar} onPointerMove={mover} onPointerUp={acabar} onPointerCancel={acabar} style={{ touchAction: "none" }} />
      <p className="suave" style={{ margin: "2px 0 0" }}>{lleno ? "Firma recogida." : "Firma aquí."}</p>
    </div>
  );
});
export default FirmaTactil;
