"use client";

import { useEffect, useRef, useState } from "react";
import { abrirCamara, capturar, cerrarCamara, conectarCamara, type FotoCapturada } from "@/fichaje/captura";

/** Cámara con un botón: toma la foto de evidencia en el instante de fichar. */
export default function CamaraFoto({ titulo, frontal = true, onFoto, onCancelar, onError }: {
  titulo: string; frontal?: boolean; onFoto: (f: FotoCapturada) => void; onCancelar: () => void; onError: (m: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const flujo = useRef<MediaStream | null>(null);
  const [lista, setLista] = useState(false);
  useEffect(() => {
    let vivo = true;
    abrirCamara(frontal)
      .then(async (f) => {
        if (!vivo) { cerrarCamara(f); return; }
        flujo.current = f;
        await conectarCamara(video.current!, f);
        if (vivo) setLista(true);
      })
      .catch(() => onError("No se pudo abrir la cámara. Permite su uso para fichar."));
    return () => { vivo = false; cerrarCamara(flujo.current); };
  }, [frontal, onError]);
  async function tomar() {
    const f = await capturar(video.current!);
    cerrarCamara(flujo.current);
    onFoto(f);
  }
  return (
    <section className="tarjeta pila" aria-label={titulo} data-testid="camara-foto">
      <h2>{titulo}</h2>
      <p className="suave pequeno">La foto se guarda como evidencia de este fichaje y la ve tu supervisor. No se compara con ninguna otra imagen.</p>
      <video ref={video} style={{ width: "100%", borderRadius: 12, background: "#111", aspectRatio: "4 / 3", objectFit: "cover" }} aria-label="Vista de la cámara" />
      <div className="fila">
        <button className="btn btn-primario" onClick={() => void tomar()} disabled={!lista} data-testid="hacer-foto">Hacer foto</button>
        <button className="btn" onClick={onCancelar}>Cancelar</button>
      </div>
    </section>
  );
}
