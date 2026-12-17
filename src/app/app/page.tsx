"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { IcoOk, IcoAviso } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import TarjetaTurno from "@/componentes/app/TarjetaTurno";
import { llamar } from "@/lib/api";
import { useApp } from "@/lib/app-trabajador";
import { useSesionLista } from "@/lib/sesion";
import { diaLargo, diaMes, fechaLocal, horaLocal } from "@/lib/tiempo";

export default function Inicio() {
  const { cliente, perfil } = useSesionLista();
  const { ficha, sede, turnos, errorTurnos, dentro, contadores, recibos, conRed } = useApp();
  const tz = sede?.zona_horaria ?? "Europe/Madrid";
  const [saldo, setSaldo] = useState<number | null>(null);

  useEffect(() => {
    if (!ficha) return;
    llamar<number>(cliente, "saldo_ausencia", { p_worker_ref: ficha.worker_ref, p_categoria: "vacaciones" }).then(setSaldo).catch(() => setSaldo(null));
  }, [cliente, ficha]);

  const hoy = fechaLocal(new Date().toISOString(), tz);
  const deHoy = useMemo(() => (turnos ?? []).filter((t) => fechaLocal(t.inicio, tz) === hoy), [turnos, tz, hoy]);
  const proximos = useMemo(() => (turnos ?? []).filter((t) => fechaLocal(t.inicio, tz) > hoy).slice(0, 3), [turnos, tz, hoy]);
  const entradaReciente = recibos.find((r) => r.event_type === "entrada" && r.estado !== "rechazado");
  const pendientes = contadores?.pendientes ?? 0;

  return (
    <>
      <div>
        <h1 data-testid="saludo">Hola, {ficha?.nombre?.split(" ")[0] ?? "bienvenida"}</h1>
        <p className="suave">{sede?.nombre ?? "—"} · {perfil.tenant.nombre}</p>
      </div>

      {dentro ? (
        <div className="alerta ok" data-testid="estado-dentro"><IcoOk /><div><strong>Estás dentro{entradaReciente ? ` desde las ${horaLocal(new Date(entradaReciente.guardado_en).toISOString(), tz)}` : ""}</strong></div></div>
      ) : null}

      <section aria-labelledby="h-hoy" className="pila">
        <h2 id="h-hoy">Hoy · {diaLargo(hoy)} {diaMes(hoy)}</h2>
        {turnos === null && !errorTurnos ? <p className="suave" role="status">Cargando…</p> : null}
        {errorTurnos ? <Aviso tipo="aviso">No se pudo actualizar tu planificación ({errorTurnos}). {conRed ? "" : "Sin conexión."}</Aviso> : null}
        {turnos !== null && deHoy.length === 0 ? <div className="vacio" data-testid="sin-turno-hoy">Hoy no tienes turno planificado.</div> : null}
        {deHoy.map((t) => <TarjetaTurno key={t.turno_ref} turno={t} tz={tz} />)}
        <Link href="/app/fichaje" className="btn btn-primario" style={{ minHeight: 56, fontSize: 17 }}>{dentro ? "Fichar la salida" : "Fichar la entrada"}</Link>
      </section>

      {pendientes > 0 ? (
        <div className="alerta aviso" data-testid="pendientes-envio"><IcoAviso /><div><strong>{pendientes} {pendientes === 1 ? "fichaje pendiente" : "fichajes pendientes"} de envío</strong><br /><span className="pequeno">Se envían solos cuando hay conexión.</span></div></div>
      ) : (
        <div className="alerta" data-testid="todo-enviado"><IcoOk /><div>Todo enviado</div></div>
      )}

      <section className="tarjeta" aria-labelledby="h-saldo">
        <h2 id="h-saldo">Vacaciones</h2>
        <p style={{ fontSize: 26, fontWeight: 800 }} data-testid="saldo-vacaciones">{saldo === null ? "—" : `${saldo} días`}</p>
        <p className="suave pequeno">Saldo disponible según los apuntes de tu empresa.</p>
      </section>

      {proximos.length > 0 ? (
        <section aria-labelledby="h-prox" className="pila">
          <h2 id="h-prox">Próximos turnos</h2>
          {proximos.map((t) => <TarjetaTurno key={t.turno_ref} turno={t} tz={tz} conDia />)}
          <Link href="/app/planificacion" className="btn">Ver toda mi planificación</Link>
        </section>
      ) : null}
    </>
  );
}
