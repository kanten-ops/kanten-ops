"use client";

// Protege las pantallas de facturación: solo el administrador de la empresa, con segundo factor.
// Usa el proveedor de sesión de la aplicación (src/lib/sesion.tsx); si ese contrato cambia, este
// archivo es el único que hay que adaptar.
import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Aviso from "@/componentes/ui/Aviso";
import { useSesion } from "@/lib/sesion";
import { T } from "./textos";

export default function FacturacionLayout({ children }: { children: ReactNode }) {
  const { estado } = useSesion();
  const router = useRouter();
  useEffect(() => {
    if (estado.fase === "sin_sesion" || estado.fase === "sin_configurar" || estado.fase === "segundo_factor") router.replace("/acceso");
  }, [estado, router]);

  if (estado.fase === "error") return <main className="acceso"><Aviso tipo="error">{estado.mensaje}</Aviso></main>;
  if (estado.fase !== "lista") return <main className="acceso"><p role="status" className="suave">{T.cargando}</p></main>;
  if (estado.perfil.rol !== "admin_tenant") {
    return (
      <main className="acceso">
        <div className="acceso-caja pila">
          <Aviso tipo="aviso">{T.soloAdmin}</Aviso>
          <Link className="btn" href="/consola/planificacion">{T.irConsola}</Link>
        </div>
      </main>
    );
  }
  return (
    <main style={{ maxWidth: 880, margin: "0 auto", padding: "24px 16px" }} className="pila">
      <header className="cabecera-pagina">
        <h1>{T.titulo}</h1>
        <span className="espacio" />
        <Link className="btn btn-s" href="/consola/planificacion">{T.irConsola}</Link>
      </header>
      {children}
    </main>
  );
}
