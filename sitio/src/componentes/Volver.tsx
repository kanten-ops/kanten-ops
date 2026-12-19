"use client";
// Botón «Volver» con la página de la que vienes. Sin esto, quien llega a una definición o a otra
// página desde un enlace del asistente o de un texto no tiene cómo regresar a donde estaba, porque las
// migas solo suben por la jerarquía. El rastro vive en memoria (lib/rastro) y no escribe en el navegador.
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { leerPrevia, suscribir, type Previa } from "../lib/rastro";

export default function Volver({ texto }: { texto: string }) {
  const ruta = usePathname();
  const router = useRouter();
  const [previa, setPrevia] = useState<Previa | null>(null);

  useEffect(() => {
    const leer = () => setPrevia(leerPrevia(ruta));
    leer();
    return suscribir(leer);
  }, [ruta]);

  if (!previa) return null;
  return (
    <button
      type="button"
      className="volver"
      onClick={() => {
        if (window.history.length > 1) router.back();
        else router.push(previa.ruta);
      }}
    >
      <span aria-hidden="true">←</span> {texto.replace("{titulo}", previa.titulo)}
    </button>
  );
}
