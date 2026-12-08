"use client";
import { useEffect } from "react";

// Activa el movimiento de la página sin tocar el contenido: revelado al hacer scroll, cabecera que
// cambia al desplazarse y contadores. Todo es opcional. Sin JavaScript, o con movimiento reducido,
// el contenido se ve completo y quieto: los estilos de revelado solo aplican con html[data-mov].
const OBJETIVOS = [
  ".cabeza-seccion",
  ".aviso-estado",
  ".tarjeta",
  ".paso",
  ".perfil",
  ".limites li",
  ".familia-tarjeta",
  ".cifra",
  ".cadena-zona",
  ".sinred-zona",
  ".rejilla > *",
].join(",");

export default function Movimiento() {
  useEffect(() => {
    const raiz = document.documentElement;
    const cabecera = document.querySelector<HTMLElement>(".cabecera");
    const alDesplazar = () => {
      if (cabecera) cabecera.dataset.desplazada = window.scrollY > 8 ? "1" : "0";
    };
    alDesplazar();
    window.addEventListener("scroll", alDesplazar, { passive: true });

    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let io: IntersectionObserver | undefined;
    if (!reducido && "IntersectionObserver" in window) {
      const elementos = Array.from(document.querySelectorAll<HTMLElement>(OBJETIVOS)).filter((e) => !e.closest(".hero"));
      elementos.forEach((e, n) => {
        e.dataset.rev = "";
        // Retardo escalonado entre hermanos, con tope para que nunca se sienta lento.
        const hermanos = e.parentElement ? Array.from(e.parentElement.children).filter((h) => (h as HTMLElement).hasAttribute("data-rev") || h === e) : [e];
        const pos = Math.max(0, hermanos.indexOf(e));
        e.style.setProperty("--rev-retardo", `${Math.min(pos, 6) * 70 + (n % 1)}ms`);
      });
      raiz.dataset.mov = "1";
      io = new IntersectionObserver(
        (entradas) => {
          for (const en of entradas) {
            if (!en.isIntersecting) continue;
            const el = en.target as HTMLElement;
            el.dataset.visible = "1";
            io?.unobserve(el);
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
      );
      elementos.forEach((e) => io?.observe(e));
    }

    // Contadores: parten del valor final en el HTML y solo animan si hay movimiento.
    const contadores = Array.from(document.querySelectorAll<HTMLElement>("[data-contador]"));
    let ioC: IntersectionObserver | undefined;
    if (!reducido && "IntersectionObserver" in window && contadores.length) {
      ioC = new IntersectionObserver(
        (entradas) => {
          for (const en of entradas) {
            if (!en.isIntersecting) continue;
            const el = en.target as HTMLElement;
            ioC?.unobserve(el);
            const fin = Number(el.dataset.contador);
            if (!Number.isFinite(fin) || fin === 0) continue;
            const t0 = performance.now();
            const dur = 1100;
            const paso = (t: number) => {
              const p = Math.min(1, (t - t0) / dur);
              const e = 1 - Math.pow(1 - p, 3);
              el.textContent = Math.round(fin * e).toLocaleString("es-ES");
              if (p < 1) requestAnimationFrame(paso);
            };
            el.textContent = "0";
            requestAnimationFrame(paso);
          }
        },
        { threshold: 0.6 },
      );
      contadores.forEach((c) => ioC?.observe(c));
    }

    return () => {
      window.removeEventListener("scroll", alDesplazar);
      io?.disconnect();
      ioC?.disconnect();
      delete raiz.dataset.mov;
    };
  }, []);
  return null;
}
