"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import EnlaceApp from "@/componentes/app/EnlaceApp";
import { usePathname, useRouter } from "next/navigation";
import { IcoSinRed } from "@/componentes/Iconos";
import HojaMas from "@/componentes/navegacion/HojaMas";
import { Icono } from "@/componentes/navegacion/iconos";
import AvisoBandeja from "@/componentes/activos/AvisoBandeja";
import BandaGracia from "@/componentes/gracia/BandaGracia";
import { ProveedorBandeja } from "@/componentes/activos/ProveedorBandeja";
import { ProveedorEquipo, useEquipoOpcional } from "@/componentes/equipo/ProveedorEquipo";
import PuertaInformacion from "@/componentes/privacidad/PuertaInformacion";
import { insigniaEquipo } from "@/equipo/logica";
import { ProveedorApp, useApp } from "@/lib/app-trabajador";
import { horaCorta } from "@/lib/formato-sinred";
import { DESTINOS_FIJOS_APP, destinoActivoApp, enMasApp, masApp } from "@/lib/navegacion";
import { hojas } from "@/nomina/api-nomina";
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
  return <ProveedorApp><ProveedorBandeja><ProveedorEquipo><Cascaron>{children}</Cascaron></ProveedorEquipo></ProveedorBandeja></ProveedorApp>;
}

function Cascaron({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { conRed, contadores, mutaciones, actualizadoEn } = useApp();
  const { cliente, perfil } = useSesionLista();
  const pendientesSolicitud = mutaciones.filter((m) => m.estado === "pendiente" || m.estado === "enviando").length;
  const pendientesFichaje = contadores?.pendientes ?? 0;
  // La hoja «Más» pertenece a la pantalla en la que se abrió: al navegar deja de coincidir y se cierra sola.
  const [masRuta, setMasRuta] = useState<string | null>(null);
  const mas = masRuta === ruta;
  const cerrarMas = useCallback(() => setMasRuta(null), []);
  // Al navegar la hoja «Más» se cierra del todo: si no, al volver a la misma pantalla se reabría sola.
  if (masRuta !== null && masRuta !== ruta) setMasRuta(null);
  // Hojas de horas por firmar: se cuentan al entrar y al cambiar de pantalla; sin red se conserva el último número.
  const [porFirmar, setPorFirmar] = useState(0);
  const conHojas = perfil.modulos.includes("firma_hojas");
  useEffect(() => {
    if (!conHojas) return;
    let vivo = true;
    hojas.lista(cliente).then((l) => { if (vivo) setPorFirmar(l.filter((h) => h.estado === "enviada" || h.estado === "vista").length); }).catch(() => undefined);
    return () => { vivo = false; };
  }, [cliente, conHojas, ruta, conRed]);

  const grupos = masApp(perfil.modulos);
  const activo = destinoActivoApp(ruta);
  const enMas = enMasApp(ruta, perfil.modulos);
  const eq = useEquipoOpcional();
  const rs = eq?.activo ? eq.resumen : null;
  const insignias: Record<string, number> = {
    "/app/fichaje": pendientesFichaje, "/app/solicitudes": pendientesSolicitud, "/app/hojas": porFirmar,
    "/app/tareas": rs?.tareas ?? 0, "/app/tablon": rs?.avisos_sin_leer ?? 0, "/app/chat": rs?.chat ?? 0,
  };
  // Todo lo que no cabe en las cuatro pestañas fijas se anuncia en «Más»: las hojas por firmar.
  const delEquipo = rs ? insigniaEquipo(rs) : 0;
  const insigniaMas = porFirmar + delEquipo;
  const nombreMas = `Más${porFirmar ? `, ${porFirmar} hoja${porFirmar === 1 ? "" : "s"} por firmar` : ""}${delEquipo ? `, ${delEquipo} novedades de equipo` : ""}`;
  return (
    <div className="movil">
      {!conRed ? (
        <div className="alerta aviso" role="status" style={{ borderRadius: 0, justifyContent: "center" }} data-testid="aviso-sin-red">
          <IcoSinRed /> <span>Sin conexión. Lo que ficho y lo que pido se guarda en el móvil y se envía al volver.{actualizadoEn ? ` Datos de ${horaCorta(actualizadoEn)}.` : ""}</span>
        </div>
      ) : null}
      <BandaGracia compacta />
      <AvisoBandeja />
      <main className="movil-cuerpo"><PuertaInformacion>{children}</PuertaInformacion></main>
      <nav className="movil-pestanas" aria-label="Principal">
        {DESTINOS_FIJOS_APP.map((d) => (
          <EnlaceApp key={d.href} href={d.href} className="pestana" aria-current={activo === d.href || (d.href === "/app" && ruta === "/app") ? "page" : undefined}>
            <span className="punto" aria-hidden="true" />
            <span className="pestana-icono"><Icono id={d.icono} />{insignias[d.href] ? <span className="insignia-num" aria-hidden="true">{insignias[d.href]}</span> : null}</span>
            {d.texto}
            {insignias[d.href] ? <span className="solo-lector">, {insignias[d.href]} pendientes de envío</span> : null}
          </EnlaceApp>
        ))}
        <button type="button" className="pestana" aria-haspopup="dialog" aria-expanded={mas} aria-current={enMas ? "page" : undefined} aria-label={nombreMas} data-testid="abrir-mas" onClick={() => setMasRuta(ruta)}>
          <span className="punto" aria-hidden="true" />
          <span className="pestana-icono"><Icono id="mas" />{insigniaMas ? <span className="insignia-num" aria-hidden="true">{insigniaMas}</span> : null}</span>
          Más
        </button>
      </nav>
      {mas ? <HojaMas grupos={grupos} ruta={ruta} insignias={insignias} onCerrar={cerrarMas} /> : null}
    </div>
  );
}
