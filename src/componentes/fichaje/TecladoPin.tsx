"use client";

import { useState } from "react";

/** Teclado numérico para el PIN de tableta. Muestra puntos, nunca las cifras. */
export default function TecladoPin({ longitud, onCompleto, deshabilitado, etiqueta = "PIN" }: { longitud: number; onCompleto: (pin: string) => void; deshabilitado?: boolean; etiqueta?: string }) {
  const [pin, setPin] = useState("");
  function pulsar(d: string) {
    if (deshabilitado || pin.length >= longitud) return;
    const n = pin + d;
    setPin(n);
    if (n.length === longitud) { onCompleto(n); setTimeout(() => setPin(""), 150); }
  }
  return (
    <div className="pila" style={{ maxWidth: 320, margin: "0 auto" }}>
      <div role="status" aria-label={`${etiqueta}: ${pin.length} de ${longitud} cifras`} className="fila" style={{ justifyContent: "center", gap: 12, minHeight: 28 }} data-testid="puntos-pin">
        {Array.from({ length: longitud }, (_, i) => <span key={i} style={{ width: 16, height: 16, borderRadius: 8, border: "2px solid var(--acento)", background: i < pin.length ? "var(--acento)" : "transparent" }} />)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} className="btn" style={{ minHeight: 64, fontSize: 24 }} onClick={() => pulsar(d)} disabled={deshabilitado} data-testid={`tecla-${d}`}>{d}</button>
        ))}
        <button className="btn" style={{ minHeight: 64 }} onClick={() => setPin("")} disabled={deshabilitado} aria-label="Borrar todo">Borrar</button>
        <button className="btn" style={{ minHeight: 64, fontSize: 24 }} onClick={() => pulsar("0")} disabled={deshabilitado} data-testid="tecla-0">0</button>
        <button className="btn" style={{ minHeight: 64 }} onClick={() => setPin(pin.slice(0, -1))} disabled={deshabilitado} aria-label="Quitar la última cifra">⌫</button>
      </div>
    </div>
  );
}
