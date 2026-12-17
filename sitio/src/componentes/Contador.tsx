"use client";
import { useEffect, useRef, useState } from "react";

// Cifra que sube hasta su valor real al entrar en pantalla. Solo se usa con cifras ciertas. Sin
// JavaScript, o con movimiento reducido, muestra el valor final desde el principio.
export default function Contador({ valor, decimales = 0 }: { valor: number; decimales?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const formato = new Intl.NumberFormat("es-ES", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  const [actual, setActual] = useState(valor);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    let raf = 0;
    const io = new IntersectionObserver((es) => {
      if (!es[0]?.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const paso = (t: number) => {
        const k = Math.min(1, (t - t0) / 900);
        setActual(valor * (1 - Math.pow(1 - k, 3)));
        if (k < 1) raf = requestAnimationFrame(paso);
      };
      setActual(0);
      raf = requestAnimationFrame(paso);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [valor]);
  return (
    <span ref={ref}>
      <span className="sr-only">{formato.format(valor)}</span>
      <span aria-hidden="true">{formato.format(actual)}</span>
    </span>
  );
}
