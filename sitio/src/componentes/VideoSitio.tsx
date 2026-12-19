"use client";
// Vídeo corto de ambiente, sin sonido y en bucle. Arranca cuando está en pantalla y las animaciones están en marcha;
// se detiene al salir de pantalla y con el botón global «Pausar animaciones». Con movimiento reducido no arranca
// solo: se ve el fotograma y la persona decide si lo reproduce. Pesa poco (se carga solo el inicio hasta que aparece).
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { estadoServidor, leerEstado, suscribirEstado } from "../lib/animacion-cliente";

export default function VideoSitio({ src, poster, descripcion, pie, reproducir, pausar }: { src: string; poster: string; descripcion: string; pie: string; reproducir: string; pausar: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [sonando, setSonando] = useState(false);
  const [enPantalla, setEnPantalla] = useState(false);
  const global = useSyncExternalStore(suscribirEstado, leerEstado, estadoServidor);

  useEffect(() => {
    const v = ref.current;
    if (!v || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([en]) => setEnPantalla(!!en?.isIntersecting), { threshold: 0.35 });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  // Reproduce solo con animaciones en marcha y a la vista; en cualquier otro caso se detiene.
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (enPantalla && global === "marcha") v.play().then(() => setSonando(true), () => setSonando(false));
    else {
      v.pause();
      setSonando(false);
    }
  }, [enPantalla, global]);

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
