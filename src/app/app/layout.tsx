"use client";

import { useEffect, type ReactNode } from "react";
import EnlaceApp from "@/componentes/app/EnlaceApp";
import { usePathname, useRouter } from "next/navigation";
import { IcoCalendario, IcoInicio, IcoReloj, IcoSinRed, IcoSolicitud, IcoUsuario } from "@/componentes/Iconos";
import { ProveedorApp, useApp } from "@/lib/app-trabajador";
import { horaCorta } from "@/lib/formato-sinred";
import { destinoPorRol, puedeEntrar } from "@/lib/rutas";
import { useSesion } from "@/lib/sesion";

export default function AppLayout({ children }: { children: ReactNode }) {
  const { estado } = useSesion();
  const router = useRouter();
  useEffect(() => {
    if (estado.fase === "sin_sesion" || estado.fase === "sin_configurar" || estado.fase === "segundo_factor") router.replace("/acceso");
    else if (estado.fase === "lista" && !puedeEntrar("app", estado.perfil.rol, estado.perfil.trabajadores.length > 0)) router.replace(destinoPorRol(estado.perfil.rol));
  }, [estado, router]);
  if (estado.fase !== "lista" || !puedeEntrar("app", estado.perfil.rol, estado.perfil.trabajadores.length > 0)) {
    return <div className="movil"><main className="movil-cuerpo"><p role="status" className="suave">{estado.fase === "error" ? estado.mensaje : "Cargando…"}</p></main></div>;
  }
  return <ProveedorApp><Cascaron>{children}</Cascaron></ProveedorApp>;
}

const PESTANAS = [
  { href: "/app", texto: "Inicio", Icono: IcoInicio },
  { href: "/app/planificacion", texto: "Planificación", Icono: IcoCalendario },
  { href: "/app/fichaje", texto: "Fichaje", Icono: IcoReloj },
  { href: "/app/solicitudes", texto: "Solicitudes", Icono: IcoSolicitud },
  { href: "/app/cuenta", texto: "Cuenta", Icono: IcoUsuario },
] as const;

function Cascaron({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { conRed, contadores, mutaciones, actualizadoEn } = useApp();
  const pendientesSolicitud = mutaciones.filter((m) => m.estado === "pendiente" || m.estado === "enviando").length;
  return (
    <div className="movil">
      {!conRed ? (
        <div className="alerta aviso" role="status" style={{ borderRadius: 0, justifyContent: "center" }} data-testid="aviso-sin-red">
          <IcoSinRed /> <span>Sin conexión. Lo que ficho y lo que pido se guarda en el móvil y se envía al volver.{actualizadoEn ? ` Datos de ${horaCorta(actualizadoEn)}.` : ""}</span>
        </div>
      ) : null}
      <main className="movil-cuerpo">{children}</main>
      <nav className="movil-pestanas" aria-label="Principal">
        {PESTANAS.map((p) => (
          <EnlaceApp key={p.href} href={p.href} className="pestana" aria-current={ruta === p.href ? "page" : undefined}>
            <span className="punto" aria-hidden="true" />
            <p.Icono />
            {p.texto}
            {p.href === "/app/fichaje" && (contadores?.pendientes ?? 0) > 0 ? <span className="solo-lector">, {contadores?.pendientes} pendientes de envío</span> : null}
            {p.href === "/app/solicitudes" && pendientesSolicitud > 0 ? <span className="solo-lector">, {pendientesSolicitud} pendientes de envío</span> : null}
          </EnlaceApp>
        ))}
      </nav>
    </div>
  );
}
