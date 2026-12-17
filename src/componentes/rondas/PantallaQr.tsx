"use client";

// Pantalla de QR dinámico para colocar en el punto (una tableta o un monitor): el código cambia cada pocos minutos, de modo que una
// foto del QR no sirve después. Se abre con la sesión de un supervisor o administrador y se refresca sola.
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { svgQr } from "@/activos/qr";

interface Dinamico { codigo: string; nombre: string; qr: string; ventana_s: number; valido_hasta: string }

function Pantalla() {
  const id = useSearchParams().get("id") ?? "";
  const { cliente, perfil } = useSesionLista();
  const [d, setD] = useState<Dinamico | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ahora, setAhora] = useState(0);
  const caducaRef = useRef(0);
  const cargar = useCallback(async () => {
    if (!id) return;
    try { const x = await llamar<Dinamico>(cliente, "ron_qr_dinamico", { p_punto: id }); caducaRef.current = new Date(x.valido_hasta).getTime(); setD(x); setError(null); } catch (e) { setError((e as Error).message); }
  }, [cliente, id]);
  useCargaDiferida(cargar);
  useEffect(() => {
    const t = setInterval(() => { setAhora(Date.now()); if (caducaRef.current > 0 && Date.now() >= caducaRef.current - 3000) void cargar(); }, 1000);
    return () => clearInterval(t);
  }, [cargar]);
  const caduca = d ? new Date(d.valido_hasta).getTime() : 0;
  if (!perfil.modulos.includes("rondas")) return <Aviso tipo="info">El módulo de rondas no está contratado.</Aviso>;
  const restan = d ? Math.max(0, Math.round((caduca - ahora) / 1000)) : 0;
  return (
    <div className="pila" style={{ alignItems: "center", textAlign: "center" }} data-testid="pantalla-qr">
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!d ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <h1 style={{ margin: 0 }}>{d.nombre}</h1>
          <div className="suave">{d.codigo} · QR dinámico</div>
          <div role="img" aria-label="QR dinámico del punto" dangerouslySetInnerHTML={{ __html: svgQr(d.qr, 320) }} data-qr={d.qr} data-testid="qr-dinamico" />
          <div className="suave">Cambia en {restan} s. Escanéalo con la aplicación de rondas.</div>
        </>
      )}
    </div>
  );
}

export default function PantallaQr() {
  return <Suspense fallback={<p role="status" className="suave">Cargando…</p>}><Pantalla /></Suspense>;
}
