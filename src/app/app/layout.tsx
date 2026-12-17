"use client";

import { useEffect, type ReactNode } from "react";
import EnlaceApp from "@/componentes/app/EnlaceApp";
import { usePathname, useRouter } from "next/navigation";
import { IcoCalendario, IcoChat, IcoFirma, IcoInicio, IcoLibro, IcoPuesto, IcoReloj, IcoSede, IcoSinRed, IcoSolicitud, IcoUsuario } from "@/componentes/Iconos";
import AvisoBandeja from "@/componentes/activos/AvisoBandeja";
import { ProveedorBandeja } from "@/componentes/activos/ProveedorBandeja";
import { ProveedorApp, useApp } from "@/lib/app-trabajador";
import { horaCorta } from "@/lib/formato-sinred";
import { destinoPorRol, puedeEntrar } from "@/lib/rutas";
import { useSesion, useSesionLista } from "@/lib/sesion";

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
  return <ProveedorApp><ProveedorBandeja><Cascaron>{children}</Cascaron></ProveedorBandeja></ProveedorApp>;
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
// Módulos opcionales: aparecen solo si la empresa los tiene contratados.
const PESTANAS_MODULO = [
  { href: "/app/visitas", texto: "Visitas", Icono: IcoSede, modulo: "visitas" },
  { href: "/app/activos", texto: "Almacén", Icono: IcoPuesto, modulo: "activos" },
  { href: "/app/documentos", texto: "Documentos", Icono: IcoLibro, modulo: "documentos_empleado" },
] as const;

function Cascaron({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { conRed, contadores, mutaciones, actualizadoEn } = useApp();
  const pendientesSolicitud = mutaciones.filter((m) => m.estado === "pendiente" || m.estado === "enviando").length;
  const { perfil } = useSesionLista();
  // El asistente es un módulo: sin él contratado, la pestaña no existe.
  // Asistente y hojas de horas son módulos: sin ellos contratados, la pestaña no existe.
  const base = PESTANAS.filter((p) => (p.href !== "/app/asistente" || perfil.modulos.includes("asistente_ia")) && (p.href !== "/app/hojas" || perfil.modulos.includes("firma_hojas")));
  // Visitas y Almacén también son módulos: van antes de «Cuenta», que queda siempre la última.
  const pestanas = [
    ...base.filter((p) => p.href !== "/app/cuenta"),
    ...PESTANAS_MODULO.filter((m) => perfil.modulos.includes(m.modulo)),
    ...base.filter((p) => p.href === "/app/cuenta"),
  ];
  return (
    <div className="movil">
      {!conRed ? (
        <div className="alerta aviso" role="status" style={{ borderRadius: 0, justifyContent: "center" }} data-testid="aviso-sin-red">
          <IcoSinRed /> <span>Sin conexión. Lo que ficho y lo que pido se guarda en el móvil y se envía al volver.{actualizadoEn ? ` Datos de ${horaCorta(actualizadoEn)}.` : ""}</span>
        </div>
      ) : null}
      <AvisoBandeja />
      <main className="movil-cuerpo">{children}</main>
      <nav className={`movil-pestanas${pestanas.length > 6 ? " densa" : ""}`} aria-label="Principal" style={{ gridTemplateColumns: `repeat(${pestanas.length}, 1fr)` }}>
        {pestanas.map((p) => (
          <EnlaceApp key={p.href} href={p.href} className="pestana" aria-current={ruta === p.href || (p.href !== "/app" && ruta.startsWith(`${p.href}/`)) ? "page" : undefined}>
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
