"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { IcoCalendario, IcoCandado, IcoAviso, IcoEquipo, IcoPersonas, IcoPuesto, IcoSalir, IcoSede, IcoSolicitud } from "@/componentes/Iconos";
import { llamar } from "@/lib/api";
import { ProveedorDatosConsola, useDatosConsola } from "@/lib/datos-consola";
import { destinoPorRol, puedeEntrar } from "@/lib/rutas";
import { useSesion, useSesionLista } from "@/lib/sesion";

const ETIQUETA_ROL = { operario: "Operario", supervisor: "Supervisor", dispatcher: "Dispatcher", admin_tenant: "Administrador", superadmin: "Plataforma" } as const;

export default function ConsolaLayout({ children }: { children: ReactNode }) {
  const { estado } = useSesion();
  const router = useRouter();
  useEffect(() => {
    if (estado.fase === "sin_sesion" || estado.fase === "sin_configurar" || estado.fase === "segundo_factor") router.replace("/acceso");
    else if (estado.fase === "lista" && !puedeEntrar("consola", estado.perfil.rol, estado.perfil.trabajadores.length > 0)) router.replace(destinoPorRol(estado.perfil.rol));
  }, [estado, router]);
  if (estado.fase !== "lista" || !puedeEntrar("consola", estado.perfil.rol, estado.perfil.trabajadores.length > 0)) {
    return <main className="acceso"><p role="status" className="suave">{estado.fase === "error" ? estado.mensaje : "Cargando…"}</p></main>;
  }
  return (
    <ProveedorDatosConsola>
      <Cascaron>{children}</Cascaron>
    </ProveedorDatosConsola>
  );
}

const ENLACES = [
  { href: "/consola/planificacion", texto: "Planificación", Icono: IcoCalendario },
  { href: "/consola/solicitudes", texto: "Solicitudes", Icono: IcoSolicitud },
] as const;
// Módulos opcionales: se muestran solo si la empresa los tiene contratados.
const MODULOS = [
  { href: "/consola/visitas", texto: "Visitas", Icono: IcoCalendario, modulo: "visitas" },
  { href: "/consola/clientes", texto: "Clientes e inmuebles", Icono: IcoPersonas, modulo: "visitas" },
  { href: "/consola/activos", texto: "Activos y almacén", Icono: IcoPuesto, modulo: "activos" },
] as const;
const GESTION = [
  { href: "/consola/sedes", texto: "Sedes y zonas", Icono: IcoSede },
  { href: "/consola/personas", texto: "Personas", Icono: IcoPersonas },
  { href: "/consola/equipos", texto: "Equipos", Icono: IcoEquipo },
  { href: "/consola/puestos", texto: "Puestos", Icono: IcoPuesto },
] as const;

function Cascaron({ children }: { children: ReactNode }) {
  const { perfil, cliente, cerrarSesion } = useSesionLista();
  const { sedes, sedeId, fijarSede } = useDatosConsola();
  const ruta = usePathname();
  const [libro, setLibro] = useState<"cargando" | "ok" | "fallo" | "no">(perfil.rol === "admin_tenant" && perfil.mfa ? "cargando" : "no");

  useEffect(() => {
    if (libro !== "cargando") return;
    let vivo = true;
    llamar<{ ok: boolean }>(cliente, "verificar_mi_cadena").then((r) => vivo && setLibro(r.ok ? "ok" : "fallo")).catch(() => vivo && setLibro("no"));
    return () => { vivo = false; };
  }, [cliente, libro]);

  const enlace = (e: { href: string; texto: string; Icono: typeof IcoSede }) => (
    <Link key={e.href} href={e.href} className="enlace-lateral" aria-current={ruta === e.href || ruta.startsWith(`${e.href}/`) ? "page" : undefined}>
      <e.Icono /> {e.texto}
    </Link>
  );

  return (
    <div className="consola">
      <header className="consola-barra">
        <div className="marca"><span className="marca-logo" aria-hidden="true">K</span><span>Kanten Ops</span></div>
        <span className="suave" data-testid="nombre-empresa">{perfil.tenant.nombre}</span>
        <div className="espacio" />
        {sedes.length > 1 ? (
          <div className="fila">
            <label htmlFor="sede-activa" className="etiqueta">Sede</label>
            <select id="sede-activa" value={sedeId ?? ""} onChange={(e) => fijarSede(e.target.value)} style={{ width: "auto" }}>
              {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </div>
        ) : null}
        {libro === "ok" ? <span className="insignia" title="La cadena del libro de eventos se ha comprobado entera"><IcoCandado width={14} height={14} /> Libro íntegro</span> : null}
        {libro === "fallo" ? <span className="insignia error"><IcoAviso width={14} height={14} /> Libro con discrepancias</span> : null}
        <span className="insignia neutra" data-testid="rol-actual">{ETIQUETA_ROL[perfil.rol]}</span>
        {perfil.trabajadores.length > 0 ? <Link className="btn btn-s" href="/app">Mi app</Link> : null}
        <button className="btn btn-s" onClick={() => void cerrarSesion()}><IcoSalir width={16} height={16} /> Salir</button>
      </header>
      <nav className="consola-lateral" aria-label="Principal">
        {ENLACES.map(enlace)}
        {MODULOS.filter((m) => perfil.modulos.includes(m.modulo)).map(enlace)}
        <div className="grupo">Gestión</div>
        {GESTION.map(enlace)}
      </nav>
      <main className="consola-principal">{children}</main>
    </div>
  );
}
