"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { registrarPagina } from "../lib/rastro";

// Activa el movimiento de la página sin tocar el contenido. Hace tres cosas, todas opcionales:
//   1. marca la cabecera cuando la página se ha desplazado;
//   2. un único revelado (aparecer con una subida corta) para las cabezas de sección y las imágenes;
//   3. arranca, al entrar en pantalla, las demostraciones de una sola pasada ([data-una-vez]).
// Sin JavaScript, o con movimiento reducido, el contenido se ve completo y quieto: los estados
// ocultos y las animaciones solo existen con html[data-mov].
const REVELADOS = ".hito-cabeza, .cabeza-seccion, .captura, .titulo-suelto, .det-sec h2, .det-pasos li, .det-comp, .det-rol, .det-fila, .det-guia, .det-hechos li";
const UNA_VEZ = "[data-una-vez]";

export default function Movimiento() {
  const ruta = usePathname();
  // Rastro de navegación en memoria para el botón «Volver».
  useEffect(() => {
    registrarPagina(ruta, document.title.split(" · ")[0] ?? document.title);
  }, [ruta]);

  useEffect(() => {
    const raiz = document.documentElement;
    const cabecera = document.querySelector<HTMLElement>(".cabecera");
    const alDesplazar = () => {
      if (cabecera) cabecera.dataset.desplazada = window.scrollY > 8 ? "1" : "0";
    };
    alDesplazar();
    window.addEventListener("scroll", alDesplazar, { passive: true });

    // Las capturas de escritorio se desplazan de lado en pantallas estrechas: si el marco desplaza, se
    // puede enfocar con el teclado y se nombra como grupo.
    const marcarDesplazables = () => {
      document.querySelectorAll<HTMLElement>(".captura-escritorio picture").forEach((p) => {
        const desplaza = p.scrollWidth > p.clientWidth + 1;
        if (desplaza) {
          p.tabIndex = 0;
        } else {
          p.removeAttribute("tabindex");
        }
      });
    };
    marcarDesplazables();
    window.addEventListener("resize", marcarDesplazables);

    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let io: IntersectionObserver | undefined;
    if (!reducido && "IntersectionObserver" in window) {
      const revelados = Array.from(document.querySelectorAll<HTMLElement>(REVELADOS)).filter((e) => !e.closest(".hero"));
      revelados.forEach((e) => {
        e.dataset.rev = "";
      });
      const demos = Array.from(document.querySelectorAll<HTMLElement>(UNA_VEZ));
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
        { rootMargin: "0px 0px -10% 0px", threshold: 0.2 },
      );
      [...revelados, ...demos].forEach((e) => io?.observe(e));
    }

    return () => {
      window.removeEventListener("scroll", alDesplazar);
      window.removeEventListener("resize", marcarDesplazables);
      io?.disconnect();
      delete raiz.dataset.mov;
    };
  }, [ruta]);
  return null;
}
