"use client";

// Botón del asistente. Es lo único que viaja con cada página (unos centenares de bytes): el panel y sus
// datos se descargan al abrirlo, o al pasar el ratón o el foco por el botón.
import dynamic from "next/dynamic";
import { useRef, useState } from "react";

const Panel = dynamic(() => import("./Asistente"), { ssr: false });
const precargar = () => void import("./Asistente");

export default function AsistenteCarga({ idioma, etiqueta, aria }: { idioma: string; etiqueta: string; aria: string }) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const cerrar = () => {
    setAbierto(false);
    requestAnimationFrame(() => boton.current?.focus());
  };
  return (
    <>
      {abierto ? <Panel idioma={idioma} onCerrar={cerrar} /> : null}
      <button ref={boton} type="button" className="asistente-boton" hidden={abierto} aria-haspopup="dialog" aria-expanded={abierto} aria-label={aria} onClick={() => setAbierto(true)} onPointerEnter={precargar} onFocus={precargar}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /></svg>
        <span>{etiqueta}</span>
      </button>
    </>
  );
}
