"use client";

// Zona de la plataforma: la persona que administra OpskrOn, con segundo factor. No pertenece a ninguna
// empresa; aquí solo hay lo que hace en nombre de las empresas a las que da servicio.
import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { destinoPorRol, puedeEntrar } from "@/lib/rutas";
import { useSesion } from "@/lib/sesion";

export default function PlataformaLayout({ children }: { children: ReactNode }) {
  const { estado, cerrarSesion } = useSesion();
  const router = useRouter();
  useEffect(() => {
    if (estado.fase === "sin_sesion" || estado.fase === "sin_configurar" || estado.fase === "segundo_factor") router.replace("/acceso");
    else if (estado.fase === "lista" && !puedeEntrar("plataforma", estado.perfil.rol, false)) router.replace(destinoPorRol(estado.perfil.rol));
  }, [estado, router]);
  if (estado.fase !== "lista" || !puedeEntrar("plataforma", estado.perfil.rol, false)) {
    return <main className="acceso"><p role="status" className="suave">{estado.fase === "error" ? estado.mensaje : "Cargando…"}</p></main>;
  }
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "16px" }}>
      <header className="fila-envuelta" style={{ marginBottom: 16 }}>
        <strong>OpskrOn · Plataforma</strong>
        <nav aria-label="Plataforma" className="fila-envuelta" style={{ whiteSpace: "nowrap", gap: 16 }}>
          <Link className="enlace-texto" href="/plataforma/importar">Importar personas</Link>
          <Link className="enlace-texto" href="/plataforma/gratis">Plan Gratis</Link>
        </nav>
        <div className="espacio" />
        <button className="btn btn-s" onClick={() => void cerrarSesion()}>Cerrar sesión</button>
      </header>
      <main id="contenido" className="pila">{children}</main>
    </div>
  );
}
