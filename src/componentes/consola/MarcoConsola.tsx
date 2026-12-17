"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { IcoCalendario, IcoCandado, IcoAviso, IcoChat, IcoCorreo, IcoEquipo, IcoFirma, IcoLibro, IcoMas, IcoNomina, IcoNota, IcoPersonas, IcoPuesto, IcoReloj, IcoSalir, IcoSede, IcoSolicitud, IcoTarjeta } from "@/componentes/Iconos";
import CambiarRol from "@/componentes/altas/CambiarRol";
import { llamar } from "@/lib/api";
import { ProveedorDatosConsola, useDatosConsola } from "@/lib/datos-consola";
import { destinoPorRol, puedeEntrar } from "@/lib/rutas";
import { useSesion, useSesionLista } from "@/lib/sesion";

const ETIQUETA_ROL = { operario: "Operario", supervisor: "Supervisor", dispatcher: "Dispatcher", admin_tenant: "Administrador", superadmin: "Plataforma" } as const;

export default function MarcoConsola({ children }: { children: ReactNode }) {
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

type Enlace = { href: string; texto: string; Icono: typeof IcoSede };
const ENLACES: Enlace[] = [
  { href: "/consola/planificacion", texto: "Planificación", Icono: IcoCalendario },
  { href: "/consola/solicitudes", texto: "Solicitudes", Icono: IcoSolicitud },
  { href: "/consola/fichaje", texto: "Métodos de fichaje", Icono: IcoReloj },
  { href: "/consola/plantillas", texto: "Plantillas y rotaciones", Icono: IcoNota },
  { href: "/consola/contadores", texto: "Contadores de horas", Icono: IcoReloj },
  { href: "/consola/ausencias", texto: "Ausencias y saldos", Icono: IcoPersonas },
  { href: "/consola/informes", texto: "Informe y cierre", Icono: IcoCandado },
  { href: "/consola/conocimiento", texto: "Conocimiento", Icono: IcoLibro },
];
// Solo con el módulo contratado: sin él, la entrada no existe en el menú (la base también lo rechaza).
const ASISTENTE: Enlace[] = [
  { href: "/consola/asistente", texto: "Asistente", Icono: IcoChat },
  { href: "/consola/asistente/correo", texto: "Correo de avisos", Icono: IcoCorreo },
];
// Visitas y almacén: solo con el módulo contratado.
const MODULOS = [
  { href: "/consola/visitas", texto: "Visitas", Icono: IcoCalendario, modulo: "visitas" },
  { href: "/consola/clientes", texto: "Clientes e inmuebles", Icono: IcoPersonas, modulo: "visitas" },
  { href: "/consola/activos", texto: "Activos y almacén", Icono: IcoPuesto, modulo: "activos" },
] as const;
// Nómina y hojas de horas: solo con el módulo contratado y para quien administra o supervisa.
const NOMINA: (Enlace & { modulo: string })[] = [
  { href: "/consola/nomina", texto: "Nómina", Icono: IcoNomina, modulo: "cierre_nomina" },
  { href: "/consola/nomina/finiquitos", texto: "Finiquitos", Icono: IcoNomina, modulo: "cierre_nomina" },
  { href: "/consola/hojas", texto: "Hojas de horas", Icono: IcoFirma, modulo: "firma_hojas" },
  { href: "/consola/documentos", texto: "Documentos", Icono: IcoLibro, modulo: "documentos_empleado" },
];
const FACTURACION: Enlace = { href: "/facturacion", texto: "Facturación", Icono: IcoTarjeta };
const GESTION = [
  { href: "/consola/sedes", texto: "Sedes y zonas", Icono: IcoSede },
  { href: "/consola/personas", texto: "Personas", Icono: IcoPersonas },
  { href: "/consola/equipos", texto: "Equipos", Icono: IcoEquipo },
  { href: "/consola/puestos", texto: "Puestos", Icono: IcoPuesto },
  { href: "/consola/altas", texto: "Altas", Icono: IcoMas },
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

  const enlace = (e: Enlace) => (
    <Link key={e.href} href={e.href} className="enlace-lateral" aria-current={ruta === e.href || (e.href === "/consola/altas" && ruta.startsWith("/consola/altas")) || (e.href === "/facturacion" && ruta.startsWith("/facturacion/")) || (e.href === "/consola/nomina" && ruta.startsWith("/consola/nomina/") && !ruta.startsWith("/consola/nomina/finiquitos")) ? "page" : undefined}>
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
        <CambiarRol id="cambiar-rol-consola" />
        {perfil.trabajadores.length > 0 ? <Link className="btn btn-s" href="/app">Mi app</Link> : null}
        <button className="btn btn-s" onClick={() => void cerrarSesion()}><IcoSalir width={16} height={16} /> Salir</button>
      </header>
      <nav className="consola-lateral" aria-label="Principal">
        {ENLACES.map(enlace)}
        {MODULOS.filter((m) => perfil.modulos.includes(m.modulo)).map(enlace)}
        {(perfil.rol === "admin_tenant" || perfil.rol === "supervisor") ? NOMINA.filter((e) => perfil.modulos.includes(e.modulo)).map(enlace) : null}
        {perfil.modulos.includes("asistente_ia") ? ASISTENTE.filter((e) => e.href !== "/consola/asistente/correo" || perfil.rol === "admin_tenant").map(enlace) : null}
        <div className="grupo">Gestión</div>
        {GESTION.map(enlace)}
        {perfil.rol === "admin_tenant" ? enlace(FACTURACION) : null}
      </nav>
      <main className="consola-principal">{children}</main>
    </div>
  );
}
