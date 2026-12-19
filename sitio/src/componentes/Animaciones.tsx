"use client";
// Control de todas las animaciones del sitio. Hace cuatro cosas, todas con código propio y sin guardar nada:
//   1. escribe el estado global en <html data-anim="marcha|pausa|quieta"> y lo avisa a los demás componentes;
//   2. mantiene cada demostración en bucle ([data-bucle]): al entrar en pantalla arranca, al acabar su ciclo se
//      desvanece y empieza otra vez, y fuera de pantalla, con la pestaña oculta o en pausa se detiene del todo
//      (CSS en pausa y ningún temporizador vivo);
//   3. respeta prefers-reduced-motion: sin avance automático hasta que la persona pulse «Reanudar animaciones»;
//   4. pinta el botón visible «Pausar animaciones» / «Reanudar animaciones», que afecta a todas.
// Sin JavaScript no hay atributos y cada demostración se ve en su estado final, completo y quieto.
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { alternar, armadas, crearReloj, debeCorrer, duracionCiclo, estadoInicial, etapasCiclo, etiquetaBoton, type EstadoAnimacion } from "../lib/animacion";
import { EVENTO_ANIMACION } from "../lib/animacion-cliente";

type Escena = { el: HTMLElement; reloj: ReturnType<typeof crearReloj>; enPantalla: boolean };
const HAY_ANIMACION = "[data-bucle], .recorrido, .video-sitio, .pr";
const reloj = {
  poner: (fn: () => void, ms: number) => window.setTimeout(fn, ms),
  quitar: (id: unknown) => window.clearTimeout(id as number),
  ahora: () => performance.now(),
};

export default function Animaciones({ textos }: { textos: { pausar: string; reanudar: string } }) {
  const ruta = usePathname();
  const [estado, setEstado] = useState<EstadoAnimacion | null>(null);
  const [hay, setHay] = useState(false);
  const actual = useRef<EstadoAnimacion>("marcha");
  const escenas = useRef<Escena[]>([]);
  const pestana = useRef(true);

  const recalcular = (s: Escena) => {
    if (debeCorrer(actual.current, s.enPantalla, pestana.current)) {
      s.el.removeAttribute("data-fuera");
      if (!s.el.hasAttribute("data-visible")) {
        s.el.dataset.visible = "1";
        s.el.dataset.ciclo = "0";
        s.reloj.iniciar();
      } else s.reloj.reanudar();
    } else {
      s.el.dataset.fuera = "1";
      s.reloj.pausar();
    }
  };

  const aplicar = (nuevo: EstadoAnimacion) => {
    actual.current = nuevo;
    const raiz = document.documentElement;
    raiz.dataset.anim = nuevo;
    if (armadas(nuevo)) raiz.dataset.bucles = "1";
    else delete raiz.dataset.bucles;
    setEstado(nuevo);
    for (const s of escenas.current) {
      if (nuevo === "quieta") {
        s.reloj.detener();
        for (const a of ["data-visible", "data-ciclo", "data-reinicio", "data-fuera"]) s.el.removeAttribute(a);
      } else recalcular(s);
    }
    document.dispatchEvent(new CustomEvent(EVENTO_ANIMACION, { detail: nuevo }));
  };

  // Estado global: se decide una sola vez al montar y sigue el ajuste del sistema si cambia.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    aplicar(estadoInicial(mq.matches));
    const alCambiar = () => aplicar(estadoInicial(mq.matches));
    mq.addEventListener("change", alCambiar);
    const alVer = () => {
      pestana.current = !document.hidden;
      if (document.hidden) document.documentElement.dataset.oculta = "1";
      else delete document.documentElement.dataset.oculta;
      escenas.current.forEach(recalcular);
    };
    alVer();
    document.addEventListener("visibilitychange", alVer);
    return () => {
      mq.removeEventListener("change", alCambiar);
      document.removeEventListener("visibilitychange", alVer);
      const raiz = document.documentElement;
      delete raiz.dataset.anim;
      delete raiz.dataset.bucles;
      delete raiz.dataset.oculta;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Demostraciones de la página actual: se registran al entrar y se sueltan al salir.
  useEffect(() => {
    const lista = Array.from(document.querySelectorAll<HTMLElement>("[data-bucle]")).map<Escena>((el) => {
      const s: Escena = {
        el,
        enPantalla: false,
        reloj: crearReloj(
          () =>
            etapasCiclo(
              duracionCiclo(el.dataset.cicloMs),
              () => el.setAttribute("data-reinicio", "1"),
              () => {
                el.removeAttribute("data-visible");
                void el.offsetWidth; // fuerza el recálculo para que los fotogramas empiecen de nuevo
                el.dataset.visible = "1";
                el.removeAttribute("data-reinicio");
                el.dataset.ciclo = String(Number(el.dataset.ciclo ?? "0") + 1);
              },
            ),
          reloj,
        ),
      };
      return s;
    });
    escenas.current = lista;
    setHay(!!document.querySelector(HAY_ANIMACION));
    let io: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entradas) => {
          for (const en of entradas) {
            const s = lista.find((x) => x.el === en.target);
            if (!s) continue;
            s.enPantalla = en.isIntersecting;
            recalcular(s);
          }
        },
        { threshold: 0.15 },
      );
      lista.forEach((s) => io?.observe(s.el));
    }
    return () => {
      io?.disconnect();
      lista.forEach((s) => s.reloj.detener());
      escenas.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruta]);

  const e = estado ?? "marcha";
  return (
    <button type="button" className="anim-control" hidden={!hay || estado === null} data-estado={e} onClick={() => aplicar(alternar(actual.current))}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        {e === "marcha" ? <path d="M7.5 5h3.2v14H7.5zM13.3 5h3.2v14h-3.2z" fill="currentColor" /> : <path d="M8 5.5v13l11-6.5z" fill="currentColor" />}
      </svg>
      <span>{etiquetaBoton(e, textos)}</span>
    </button>
  );
}
