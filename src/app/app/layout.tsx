"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { IcoCalendario, IcoChat, IcoFirma, IcoInicio, IcoLibro, IcoReloj, IcoSinRed, IcoSolicitud, IcoUsuario } from "@/componentes/Iconos";
import { ProveedorApp, useApp } from "@/lib/app-trabajador";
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
  { href: "/app/planificacion", texto: "Turnos", Icono: IcoCalendario },
  { href: "/app/fichaje", texto: "Fichaje", Icono: IcoReloj },
  { href: "/app/solicitudes", texto: "Solicitudes", Icono: IcoSolicitud },
  { href: "/app/hojas", texto: "Hojas", Icono: IcoFirma },
  { href: "/app/conocimiento", texto: "Manuales", Icono: IcoLibro },
  { href: "/app/asistente", texto: "Asistente", Icono: IcoChat },
  { href: "/app/cuenta", texto: "Cuenta", Icono: IcoUsuario },
] as const;

function Cascaron({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { conRed, contadores } = useApp();
  const { estado } = useSesion();
  // El asistente es un módulo: sin él contratado, la pestaña no existe.
  const conAsistente = estado.fase === "lista" && estado.perfil.modulos.includes("asistente_ia");
  // Las hojas de horas son un módulo: sin él contratado, la pestaña no existe.
  const conHojas = estado.fase === "lista" && estado.perfil.modulos.includes("firma_hojas");
  const pestanas = PESTANAS.filter((p) => (p.href !== "/app/asistente" || conAsistente) && (p.href !== "/app/hojas" || conHojas));
  return (
    <div className="movil">
      {!conRed ? (
        <div className="alerta aviso" role="status" style={{ borderRadius: 0, justifyContent: "center" }} data-testid="aviso-sin-red">
          <IcoSinRed /> <span>Sin conexión. Lo que ficho se guarda en el móvil y se envía al volver.</span>
        </div>
      ) : null}
      <main className="movil-cuerpo">{children}</main>
      <nav className={`movil-pestanas${pestanas.length > 6 ? " densa" : ""}`} aria-label="Principal" style={{ gridTemplateColumns: `repeat(${pestanas.length}, 1fr)` }}>
        {pestanas.map((p) => (
          <Link key={p.href} href={p.href} className="pestana" aria-current={ruta === p.href || (p.href !== "/app" && ruta.startsWith(`${p.href}/`)) ? "page" : undefined}>
            <span className="punto" aria-hidden="true" />
            <p.Icono />
            {p.texto}
            {p.href === "/app/fichaje" && (contadores?.pendientes ?? 0) > 0 ? <span className="solo-lector">, {contadores?.pendientes} pendientes de envío</span> : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
