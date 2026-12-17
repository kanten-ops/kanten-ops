"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { emitirQr } from "@/fichaje/api-fichaje";
import { qrComoSvg } from "@/fichaje/qr-imagen";
import type { QrEmitido } from "@/fichaje/tipos";
import { useSesionLista } from "@/lib/sesion";

// Pantalla de la tableta que muestra el QR de la sede. El servidor lo firma y lo cambia cada pocos
// segundos, o al instante cuando alguien lo escanea (D-FICH-03). Cada código se usa una vez por defecto.
export default function QuioscoQr() {
  const { perfil, cliente } = useSesionLista();
  const [sedeId, setSedeId] = useState(perfil.sedes[0]?.id ?? "");
  const [qr, setQr] = useState<QrEmitido | null>(null);
  const [error, setError] = useState("");
  const [restante, setRestante] = useState(0);
  const sede = perfil.sedes.find((s) => s.id === sedeId);
  const desfase = useRef(0);

  useEffect(() => {
    if (!sedeId) return;
    let vivo = true;
    const pedir = async () => {
      try {
        const r = await emitirQr(cliente, sedeId);
        if (!vivo) return;
        desfase.current = new Date(r.ahora).getTime() - Date.now();
        setQr((a) => (a?.token === r.token ? { ...a, usos: r.usos } : r));
        setError("");
      } catch (e) {
        if (vivo) setError((e as Error).message);
      }
    };
    void pedir();
    const t = window.setInterval(() => void pedir(), 2000);
    return () => { vivo = false; window.clearInterval(t); };
  }, [cliente, sedeId]);

  useEffect(() => {
    const t = window.setInterval(() => qr && setRestante(Math.max(0, (new Date(qr.caduca_en).getTime() - (Date.now() + desfase.current)) / 1000)), 250);
    return () => window.clearInterval(t);
  }, [qr]);

  return (
    <main className="quiosco-cuerpo" style={{ textAlign: "center" }}>
      <header className="fila-envuelta" style={{ justifyContent: "space-between", width: "100%", maxWidth: 720 }}>
        <h1>Ficha escaneando este código</h1>
        <div className="fila">
          {perfil.sedes.length > 1 ? <select aria-label="Sede" value={sedeId} onChange={(e) => setSedeId(e.target.value)} style={{ width: "auto" }}>{perfil.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select> : <span className="insignia neutra">{sede?.nombre}</span>}
          <Link className="btn btn-s" href="/quiosco">PIN</Link>
        </div>
      </header>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {qr ? (
        <div className="pila" style={{ alignItems: "center" }}>
          <div data-testid="qr-sede" data-token={qr.token} style={{ background: "#fff", padding: 12, borderRadius: 16, border: "1.5px solid var(--linea)" }} dangerouslySetInnerHTML={{ __html: qrComoSvg(qr.token, 360) }} />
          <div style={{ width: 360, height: 8, borderRadius: 4, background: "var(--linea)", overflow: "hidden" }} aria-hidden="true">
            <div style={{ width: `${Math.min(100, (restante / qr.rotacion_s) * 100)}%`, height: "100%", background: "var(--acento)", transition: "width 0.25s linear" }} />
          </div>
          <p className="suave" role="status">El código cambia cada {qr.rotacion_s} s{qr.usos_max === 1 ? " y se agota al escanearlo" : ""}. Abre tu app, pulsa «Fichaje» y escanéalo.</p>
        </div>
      ) : !error ? <p role="status" className="suave">Preparando el código…</p> : null}
    </main>
  );
}
