"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { IcoAviso, IcoCandado, IcoSalir } from "@/componentes/Iconos";
import MenuConsola from "@/componentes/navegacion/MenuConsola";
import CambiarRol from "@/componentes/altas/CambiarRol";
import TarjetaPlanes from "@/componentes/consola/TarjetaPlanes";
import BandaGracia from "@/componentes/gracia/BandaGracia";
import { llamar } from "@/lib/api";
import { ProveedorDatosConsola, useDatosConsola } from "@/lib/datos-consola";
import { entradasConsola } from "@/lib/navegacion";
import { destinoPorRol, puedeEntrar } from "@/lib/rutas";
import { useSesion, useSesionLista } from "@/lib/sesion";
import { LogoTipo } from "@/componentes/marca/Logo";

const ETIQUETA_ROL = { operario: "Operario", supervisor: "Supervisor", dispatcher: "Dispatcher", admin_tenant: "Administrador", superadmin: "Plataforma", admin_grupo: "Administrador de grupo" } as const;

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

  const entradas = useMemo(() => entradasConsola({ rol: perfil.rol, modulos: perfil.modulos }), [perfil.rol, perfil.modulos]);
  // En pantallas estrechas el menú es un cajón: se abre con el botón de la barra, se cierra con Escape, al navegar o al pulsar fuera.
  const [cajon, setCajon] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const cerrarCajon = useCallback(() => setCajon(false), []);
  useEffect(() => {
    if (!cajon) return;
    const alTeclear = (e: KeyboardEvent) => { if (e.key === "Escape") { setCajon(false); boton.current?.focus(); } };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [cajon]);

  return (
    <div className="consola">
      <header className="consola-barra">
        <button ref={boton} type="button" className="btn btn-s btn-icono boton-menu" aria-label="Menú" aria-expanded={cajon} aria-controls="menu-principal" onClick={() => setCajon(!cajon)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <div className="marca"><LogoTipo /></div>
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
      {cajon ? <div className="consola-fondo" onClick={cerrarCajon} aria-hidden="true" /> : null}
      <nav id="menu-principal" className={`consola-lateral${cajon ? " abierto" : ""}`} aria-label="Principal">
        <MenuConsola entradas={entradas} ruta={ruta} abierto={cajon} onNavegar={cerrarCajon} />
      </nav>
      <main className="consola-principal">{perfil.rol === "admin_tenant" && ruta !== "/consola/gracia" ? <BandaGracia /> : null}{perfil.rol === "admin_tenant" && perfil.mfa && ruta !== "/facturacion" ? <TarjetaPlanes /> : null}{children}</main>
    </div>
  );
}
