"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { pideVistaCompleta, rutaEnMarcoMovil } from "../lib/marco-movil";
import { esContenedor } from "../plataforma/contenedor";

/**
 * Cuando la app se abre en un navegador de escritorio (pantalla ancha y puntero fino), las pantallas de la app del trabajador
 * se muestran dentro de un teléfono de 390 por 844 px centrado en la página. Quien decide si se ve el marco es el CSS
 * (src/app/globals.css): aquí solo se marca qué rutas lo llevan. En un móvil real, en el APK y con `?vista=completa` los tres
 * contenedores no hacen nada (`display: contents`) y la página se ve como siempre.
 */
export default function MarcoMovil({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const pantalla = useRef<HTMLDivElement>(null);
  const dentro = !esContenedor() && rutaEnMarcoMovil(ruta);

  useEffect(() => {
    // El parámetro se respeta durante toda la visita aunque la navegación interna ya no lo lleve; recargar sin él devuelve el marco.
    if (pideVistaCompleta(window.location.search)) document.documentElement.setAttribute("data-vista-completa", "");
    // La pantalla del marco es la que se desplaza, no la página: al cambiar de pantalla vuelve arriba como haría el navegador.
    pantalla.current?.scrollTo?.(0, 0);
  }, [ruta]);

  return (
    <div className="marco-movil" data-marco={dentro ? "si" : "no"}>
      <div className="marco-movil-telefono">
        <div className="marco-movil-pantalla" ref={pantalla}>{children}</div>
      </div>
    </div>
  );
}
