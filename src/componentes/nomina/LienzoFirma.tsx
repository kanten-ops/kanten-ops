"use client";

// Lienzo de firma manuscrita con signature_pad (MIT, szimek/signature_pad). Se ajusta al ancho de la
// pantalla y a la densidad de píxeles y conserva el trazo si se gira el móvil.
import SignaturePad from "signature_pad";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export interface ControlFirma {
  vacio: () => boolean;
  png: () => string;
  limpiar: () => void;
}

export default function LienzoFirma({ control, onCambio, alto = 180 }: { control: Ref<ControlFirma>; onCambio?: (vacio: boolean) => void; alto?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<SignaturePad | null>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const p = new SignaturePad(el, { penColor: "#1d1d1b", minWidth: 0.8, maxWidth: 2.6, backgroundColor: "rgba(255,255,255,0)" });
    pad.current = p;
    const ajustar = () => {
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      const datos = p.toData();
      el.width = el.offsetWidth * ratio;
      el.height = el.offsetHeight * ratio;
      el.getContext("2d")?.scale(ratio, ratio);
      p.clear();
      if (datos.length > 0) p.fromData(datos);
      onCambio?.(p.isEmpty());
    };
    ajustar();
    const alTrazar = () => onCambio?.(p.isEmpty());
    p.addEventListener("endStroke", alTrazar);
    window.addEventListener("resize", ajustar);
    return () => {
      window.removeEventListener("resize", ajustar);
      p.removeEventListener("endStroke", alTrazar);
      p.off();
    };
  }, [onCambio]);

  useImperativeHandle(control, () => ({
    vacio: () => pad.current?.isEmpty() ?? true,
    png: () => (pad.current?.toDataURL("image/png") ?? "").replace(/^data:image\/png;base64,/, ""),
    limpiar: () => { pad.current?.clear(); onCambio?.(true); },
  }), [onCambio]);

  return (
    <canvas ref={canvas} data-testid="lienzo-firma" role="img" aria-label="Zona para firmar con el dedo o el ratón"
      style={{ width: "100%", height: alto, border: "2px dashed var(--tinta-3)", borderRadius: 12, background: "#fff", touchAction: "none", display: "block", scrollMarginBottom: 96 }} />
  );
}
