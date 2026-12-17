"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { destinoPorRol } from "@/lib/rutas";
import { useSesion } from "@/lib/sesion";
import { GuionRescateRuta, tomarDestinoGuardado } from "@/componentes/RescateRuta";

// La entrada no tiene contenido propio: lleva a cada persona a su pantalla según el rol que el
// servidor confirma (api.mi_perfil), o al acceso si no hay sesión.
export default function Entrada() {
  const { estado } = useSesion();
  const router = useRouter();
  useEffect(() => {
    if (estado.fase === "sin_sesion" || estado.fase === "sin_configurar" || estado.fase === "segundo_factor") router.replace("/acceso");
    else if (estado.fase === "lista") router.replace(tomarDestinoGuardado() ?? destinoPorRol(estado.perfil.rol));
  }, [estado, router]);
  return <main className="acceso"><GuionRescateRuta /><p role="status" className="suave">Cargando…</p></main>;
}
