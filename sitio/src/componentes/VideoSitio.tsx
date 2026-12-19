"use client";
// Vídeo corto de ambiente, sin sonido y en bucle. Con movimiento reducido no arranca solo: se ve el
// fotograma y la persona decide si lo reproduce. Pesa poco (se carga solo el inicio hasta que aparece).
import { useEffect, useRef, useState } from "react";

export default function VideoSitio({ src, poster, descripcion, pie, reproducir, pausar }: { src: string; poster: string; descripcion: string; pie: string; reproducir: string; pausar: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [sonando, setSonando] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const v = ref.current;
    if (!v || mq.matches || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      ([en]) => {
        if (!en) return;
        if (en.isIntersecting) v.play().then(() => setSonando(true), () => setSonando(false));
        else {
          v.pause();
          setSonando(false);
        }
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const alternar = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setSonando(true);
    } else {
      v.pause();
      setSonando(false);
    }
  };

  return (
    <figure className="video-sitio">
      <video ref={ref} muted loop playsInline preload="metadata" poster={poster} aria-label={descripcion}>
        <source src={src} type="video/mp4" />
      </video>
      <button type="button" className="video-boton" onClick={alternar} aria-label={sonando ? pausar : reproducir}>
        {sonando ? "❚❚" : "▶"}
      </button>
      <figcaption className="nota">{pie}</figcaption>
    </figure>
  );
}
