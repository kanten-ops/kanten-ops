"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSesion } from "@/lib/sesion";

// Pantallas de tableta de la sede: las abre el supervisor de la sede o el administrador, que dejan la
// sesión iniciada en la tableta. El trabajador no inicia sesión aquí: ficha con su PIN o escanea el QR.
export default function QuioscoLayout({ children }: { children: ReactNode }) {
  const { estado } = useSesion();
  const router = useRouter();
  const permitido = estado.fase === "lista" && (estado.perfil.rol === "supervisor" || estado.perfil.rol === "admin_tenant");
  useEffect(() => {
    if (estado.fase === "sin_sesion" || estado.fase === "sin_configurar" || estado.fase === "segundo_factor") router.replace("/acceso");
    else if (estado.fase === "lista" && !permitido) router.replace("/app");
  }, [estado, permitido, router]);
  if (!permitido) return <main className="acceso"><p role="status" className="suave">{estado.fase === "error" ? estado.mensaje : "Cargando…"}</p></main>;
  return <div className="quiosco">{children}</div>;
}
