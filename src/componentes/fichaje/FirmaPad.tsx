"use client";

// Firma manuscrita en un lienzo con signature_pad (MIT, Szymon Nowak). Devuelve un PNG pequeño y su huella.
import { useEffect, useRef, useState } from "react";
import SignaturePad from "signature_pad";
import { sha256Hex } from "@/fichaje/evidencia";

export interface FirmaCapturada { base64: string; sha256: string; bytes: number }

export default function FirmaPad({ titulo, onFirma, onCancelar, onOmitir }: { titulo: string; onFirma: (f: FirmaCapturada) => void; onCancelar: () => void; onOmitir?: () => void }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const pad = useRef<SignaturePad | null>(null);
  const [vacia, setVacia] = useState(true);
  useEffect(() => {
    const c = lienzo.current!;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    c.getContext("2d")!.scale(ratio, ratio);
    const p = new SignaturePad(c, { penColor: "#0f2a2e", minWidth: 1, maxWidth: 3 });
    p.addEventListener("endStroke", () => setVacia(p.isEmpty()));
    pad.current = p;
    return () => p.off();
  }, []);
  async function confirmar() {
    const p = pad.current;
    if (!p || p.isEmpty()) return;
    // PNG a 400 px de ancho como máximo: unos pocos KB.
    const origen = lienzo.current!;
    const ancho = Math.min(400, origen.width);
    const alto = Math.round((origen.height * ancho) / origen.width);
    const c = document.createElement("canvas");
    c.width = ancho; c.height = alto;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(origen, 0, 0, ancho, alto);
    const blob: Blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo crear la firma"))), "image/png"));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    onFirma({ base64: btoa(s), sha256: await sha256Hex(bytes), bytes: bytes.length });
  }
  return (
    <section className="tarjeta pila" aria-label={titulo} data-testid="firma-pad">
      <h2>{titulo}</h2>
      <p className="suave pequeno">Firma con el dedo. La firma se guarda con su huella ligada a este fichaje.</p>
      <canvas ref={lienzo} data-testid="lienzo-firma" style={{ width: "100%", height: 180, border: "1.5px dashed var(--linea)", borderRadius: 12, background: "#fff", touchAction: "none" }} aria-label="Zona para firmar" />
      <div className="fila-envuelta">
        <button className="btn btn-primario" onClick={() => void confirmar()} disabled={vacia} data-testid="confirmar-firma">Confirmar firma</button>
        <button className="btn" onClick={() => { pad.current?.clear(); setVacia(true); }}>Borrar</button>
        {onOmitir ? <button className="btn" onClick={onOmitir} data-testid="sin-firma">Fichar sin firma</button> : null}
        <button className="btn" onClick={onCancelar}>Cancelar</button>
      </div>
    </section>
  );
}
