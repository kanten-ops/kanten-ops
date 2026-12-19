"use client";

// Carga el configurador cuando la sección se acerca a la pantalla: el código no pesa en la primera carga
// de la página y no hace falta para leerla. Hasta entonces se reserva el alto para que nada salte.
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ComponentProps } from "react";

const Configurador = dynamic(() => import("./Configurador"), { ssr: false });

export default function ConfiguradorCarga(props: ComponentProps<typeof Configurador>) {
  const raiz = useRef<HTMLDivElement>(null);
  const [ver, setVer] = useState(false);
  useEffect(() => {
    const el = raiz.current;
    if (!el || !("IntersectionObserver" in window)) { setVer(true); return; }
    const io = new IntersectionObserver((es) => { if (es[0]?.isIntersecting) { setVer(true); io.disconnect(); } }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={raiz} className="conf-hueco">
      {ver ? <Configurador {...props} /> : null}
      <noscript>
        <a className="btn btn-secundario" href={props.hrefPrecios}>
          {props.t.verPrecios}
        </a>
      </noscript>
    </div>
  );
}
