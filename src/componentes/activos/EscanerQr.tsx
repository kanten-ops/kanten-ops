"use client";

import { useEffect, useRef, useState } from "react";
import { codigoDeQr } from "@/activos/qr";

interface DetectorQr { detect(f: CanvasImageSource): Promise<{ rawValue: string }[]> }
declare global { interface Window { BarcodeDetector?: new (o: { formats: string[] }) => DetectorQr } }

/**
 * Lector de la etiqueta QR con la cámara trasera. Usa el detector del navegador (Chrome y Android) y, si no
 * existe (iPhone), jsQR sobre fotogramas del vídeo. Todo ocurre en el teléfono. Siempre hay entrada manual
 * del código impreso en la etiqueta, por si la cámara no está permitida o la etiqueta está dañada.
 */
export default function EscanerQr({ alLeer, alCancelar }: { alLeer: (codigo: string) => void; alCancelar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  // El lector no debe reiniciarse (ni volver a pedir la cámara) cada vez que el padre se pinta de nuevo.
  const alLeerRef = useRef(alLeer);
  useEffect(() => { alLeerRef.current = alLeer; });

  useEffect(() => {
    let vivo = true;
    let flujo: MediaStream | null = null;
    let reloj = 0;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Este navegador no da acceso a la cámara.");
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (!vivo || !video.current) return;
        video.current.srcObject = flujo;
        await video.current.play();
        const detector = window.BarcodeDetector ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;
        const jsqr = detector ? null : (await import("jsqr")).default;
        const lienzo = document.createElement("canvas");
        const ctx = lienzo.getContext("2d", { willReadFrequently: true });
        reloj = window.setInterval(async () => {
          const v = video.current;
          if (!v || v.readyState < 2 || !vivo) return;
          let texto: string | null = null;
          if (detector) {
            texto = (await detector.detect(v).catch(() => []))[0]?.rawValue ?? null;
          } else if (jsqr && ctx) {
            lienzo.width = v.videoWidth; lienzo.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            texto = jsqr(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height)?.data ?? null;
          }
          const codigo = texto ? codigoDeQr(texto) : null;
          if (codigo && vivo) { vivo = false; alLeerRef.current(codigo); }
        }, 250);
      } catch (e) {
        if (vivo) setError((e as Error).name === "NotAllowedError" ? "La cámara no está permitida. Teclea el código de la etiqueta." : "No se pudo abrir la cámara. Teclea el código de la etiqueta.");
      }
    })();
    return () => { vivo = false; window.clearInterval(reloj); flujo?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div className="pila" data-testid="escaner">
      {error ? <p role="alert" className="suave" data-testid="error-camara">{error}</p> : <video ref={video} playsInline muted style={{ width: "100%", borderRadius: 12, background: "#000", aspectRatio: "4 / 3", objectFit: "cover" }} />}
      <form className="fila" onSubmit={(e) => { e.preventDefault(); const c = codigoDeQr(manual); if (c) alLeer(c); else setError("Ese código no tiene el formato AC-000000."); }}>
        <div className="campo" style={{ flex: 1 }}>
          <label htmlFor="codigo-manual">Código de la etiqueta</label>
          <input id="codigo-manual" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="AC-000123" autoCapitalize="characters" autoComplete="off" />
        </div>
        <button className="btn btn-primario" type="submit" style={{ alignSelf: "flex-end" }}>Abrir</button>
      </form>
      <button type="button" className="btn" onClick={alCancelar}>Cerrar</button>
    </div>
  );
}
