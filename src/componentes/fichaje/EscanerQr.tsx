"use client";

// Lector de QR con la cámara del móvil: html5-qrcode (Apache-2.0, Minhaz). Lee una vez y se detiene.
import { useEffect, useRef } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

export default function EscanerQr({ onLeido, onError }: { onLeido: (texto: string) => void; onError: (mensaje: string) => void }) {
  const leido = useRef(false);
  const cbLeido = useRef(onLeido);
  const cbError = useRef(onError);
  useEffect(() => { cbLeido.current = onLeido; cbError.current = onError; });
  useEffect(() => {
    const lector = new Html5Qrcode("escaner-qr", { verbose: false, formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], useBarCodeDetectorIfSupported: false });
    let iniciado = false;
    let cerrado = false;
    lector
      .start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 240, height: 240 } }, (texto) => {
        if (leido.current) return;
        leido.current = true;
        cbLeido.current(texto);
      }, () => {})
      .then(() => { iniciado = true; if (cerrado) void lector.stop().catch(() => {}); })
      .catch((e: unknown) => cbError.current(/permission|denied|NotAllowed/i.test(String(e)) ? "Permite el uso de la cámara para escanear el código." : "No se pudo abrir la cámara."));
    return () => {
      cerrado = true;
      if (iniciado) void lector.stop().then(() => lector.clear()).catch(() => {});
    };
  }, []);
  return <div id="escaner-qr" data-testid="escaner-qr" style={{ width: "100%", minHeight: 260, borderRadius: 12, overflow: "hidden", background: "#111" }} />;
}
