"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { IcoFlechaDer, IcoFlechaIzq } from "@/componentes/Iconos";
import EnlaceApp from "@/componentes/app/EnlaceApp";
import TarjetaTurno from "@/componentes/app/TarjetaTurno";
import Aviso from "@/componentes/ui/Aviso";
import { useApp } from "@/lib/app-trabajador";
import { horaCorta } from "@/lib/formato-sinred";
import { diaLargo, diaMes, fechaLocal, lunesDe, rangoSemana, sumarDias } from "@/lib/tiempo";

export default function PlanificacionApp() {
  const { sede, turnos, errorTurnos, actualizadoEn, desdeCopia, conRed } = useApp();
  const tz = sede?.zona_horaria ?? "Europe/Madrid";
  const hoy = fechaLocal(new Date().toISOString(), tz);
  const [desde, setDesde] = useState(() => lunesDe(hoy));
  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => sumarDias(desde, i)), [desde]);
  const porDia = useMemo(() => dias.map((d) => ({ dia: d, turnos: (turnos ?? []).filter((t) => fechaLocal(t.inicio, tz) === d) })), [dias, turnos, tz]);
  const version = (turnos ?? []).find((t) => dias.includes(fechaLocal(t.inicio, tz)))?.version;

  return (
    <>
      <h1>Mi planificación</h1>
      <div className="fila">
        <button className="btn btn-icono" aria-label="Semana anterior" onClick={() => setDesde(sumarDias(desde, -7))}><IcoFlechaIzq /></button>
        <strong className="espacio" style={{ textAlign: "center" }} data-testid="rango-semana-app">{rangoSemana(desde)}</strong>
        <button className="btn btn-icono" aria-label="Semana siguiente" onClick={() => setDesde(sumarDias(desde, 7))}><IcoFlechaDer /></button>
      </div>
      <nav className="fila-envuelta" aria-label="Más de mi planificación">
        <Link className="btn btn-s" href="/app/turno/abiertos">Turnos abiertos</Link>
        <EnlaceApp className="btn btn-s" href="/app/intercambios">Intercambios</EnlaceApp>
        <Link className="btn btn-s" href="/app/turno/contadores">Mis horas y saldos</Link>
        <Link className="btn btn-s" href="/app/turno/ausencias">Pedir ausencia</Link>
      </nav>
      {actualizadoEn ? <p className={desdeCopia ? "alerta aviso" : "suave pequeno"} data-testid="actualizado-planificacion">{desdeCopia ? `${conRed ? "No se pudo actualizar" : "Sin conexión"}: ves la planificación guardada en el móvil ${horaCorta(actualizadoEn)}.` : `Actualizado ${horaCorta(actualizadoEn)}.`}</p> : null}
      {errorTurnos && !actualizadoEn ? <Aviso tipo="aviso">No se pudo cargar tu planificación: {errorTurnos}</Aviso> : null}
      {turnos === null && !errorTurnos ? <p role="status" className="suave">Cargando…</p> : null}
      {porDia.map(({ dia, turnos: ts }) => (
        <section key={dia} aria-label={`${diaLargo(dia)} ${diaMes(dia)}`}>
          <h2 className={`dia-titulo${dia === hoy ? " hoy" : ""}`}>{diaLargo(dia)} {diaMes(dia)}{dia === hoy ? " · hoy" : ""}</h2>
          {ts.length === 0 ? <p className="suave pequeno" style={{ padding: "4px 0 8px" }}>Libre</p> : <div className="pila">{ts.map((t) => <TarjetaTurno key={t.turno_ref} turno={t} tz={tz} />)}</div>}
        </section>
      ))}
      {version ? <p className="ayuda">Versión publicada {version} del cuadrante.</p> : null}
    </>
  );
}
