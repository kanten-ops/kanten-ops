"use client";

import { useMemo } from "react";
import EnlaceApp from "@/componentes/app/EnlaceApp";
import { IcoOk, IcoAviso } from "@/componentes/Iconos";
import Aviso from "@/componentes/ui/Aviso";
import AvisosPausas from "@/componentes/pausas/AvisosPausas";
import TarjetaTurno from "@/componentes/app/TarjetaTurno";
import { TareasHoy } from "@/componentes/equipo/AppTareas";
import TarjetaRondasHoy from "@/componentes/rondas/TarjetaRondasHoy";
import { useApp } from "@/lib/app-trabajador";
import { useSesionLista } from "@/lib/sesion";
import { horaCorta } from "@/lib/formato-sinred";
import { diaLargo, diaMes, fechaLocal, horaLocal } from "@/lib/tiempo";

export default function Inicio() {
  const { perfil } = useSesionLista();
  const { ficha, sede, turnos, errorTurnos, dentro, pausas, contadores, recibos, conRed, saldos, actualizadoEn, desdeCopia, mutaciones } = useApp();
  const tz = sede?.zona_horaria ?? "Europe/Madrid";
  const saldo = saldos?.find((x) => x.categoria === "vacaciones")?.saldo ?? null;

  const hoy = fechaLocal(new Date().toISOString(), tz);
  const deHoy = useMemo(() => (turnos ?? []).filter((t) => fechaLocal(t.inicio, tz) === hoy), [turnos, tz, hoy]);
  const proximos = useMemo(() => (turnos ?? []).filter((t) => fechaLocal(t.inicio, tz) > hoy).slice(0, 3), [turnos, tz, hoy]);
  const entradaReciente = recibos.find((r) => r.event_type === "entrada" && r.estado !== "rechazado");
  const pendientes = contadores?.pendientes ?? 0;
  const solicitudesPendientes = mutaciones.filter((m) => m.estado === "pendiente" || m.estado === "enviando").length;
  const solicitudesRechazadas = mutaciones.filter((m) => m.estado === "rechazada").length;

  return (
    <>
      <div>
        <h1 data-testid="saludo">Hola, {ficha?.nombre?.split(" ")[0] ?? "bienvenida"}</h1>
        <p className="suave">{sede?.nombre ?? "—"} · {perfil.tenant.nombre}</p>
        {actualizadoEn ? <p className="suave pequeno" data-testid="actualizado-en">{desdeCopia ? "Datos guardados en el móvil" : "Actualizado"} {horaCorta(actualizadoEn)}</p> : null}
      </div>

      {dentro ? (
        pausas.activo && pausas.estado.enPausa
          ? <div className="alerta aviso" data-testid="estado-en-pausa"><IcoAviso /><div><strong>Estás en pausa</strong><br /><span className="pequeno">Reanuda desde Fichaje cuando vuelvas.</span></div></div>
          : <div className="alerta ok" data-testid="estado-dentro"><IcoOk /><div><strong>Estás dentro{entradaReciente ? ` desde las ${horaLocal(new Date(entradaReciente.guardado_en).toISOString(), tz)}` : ""}</strong></div></div>
      ) : null}
      {pausas.activo ? <AvisosPausas avisos={pausas.avisos} tz={tz} conRed={conRed} alCambiar={pausas.recargarAvisos} /> : null}

      <section aria-labelledby="h-hoy" className="pila">
        <h2 id="h-hoy">Hoy · {diaLargo(hoy)} {diaMes(hoy)}</h2>
        {turnos === null && !errorTurnos ? <p className="suave" role="status">Cargando…</p> : null}
        {errorTurnos ? <Aviso tipo="aviso">No se pudo actualizar tu planificación ({errorTurnos}). {conRed ? "" : "Sin conexión."}</Aviso> : null}
        {turnos !== null && deHoy.length === 0 ? <div className="vacio" data-testid="sin-turno-hoy">Hoy no tienes turno planificado.</div> : null}
        {deHoy.map((t) => <TarjetaTurno key={t.turno_ref} turno={t} tz={tz} />)}
        <EnlaceApp href="/app/fichaje" className="btn btn-primario" style={{ minHeight: 56, fontSize: 17 }}>{dentro ? "Fichar la salida" : "Fichar la entrada"}</EnlaceApp>
      </section>

      <TareasHoy />
      <TarjetaRondasHoy />

      {pendientes > 0 ? (
        <div className="alerta aviso" data-testid="pendientes-envio"><IcoAviso /><div><strong>{pendientes} {pendientes === 1 ? "fichaje pendiente" : "fichajes pendientes"} de envío</strong><br /><span className="pequeno">Se envían solos cuando hay conexión.</span></div></div>
      ) : (
        <div className="alerta" data-testid="todo-enviado"><IcoOk /><div>Todo enviado</div></div>
      )}

      {solicitudesPendientes > 0 ? (
        <div className="alerta aviso" data-testid="solicitudes-pendientes-envio"><IcoAviso /><div><strong>{solicitudesPendientes} {solicitudesPendientes === 1 ? "solicitud pendiente" : "solicitudes pendientes"} de envío</strong><br /><span className="pequeno">Se envían solas cuando hay conexión.</span></div></div>
      ) : null}
      {solicitudesRechazadas > 0 ? (
        <div className="alerta error" role="alert"><IcoAviso /><div><strong>{solicitudesRechazadas} {solicitudesRechazadas === 1 ? "solicitud no se envió" : "solicitudes no se enviaron"}</strong><br /><EnlaceApp href="/app/solicitudes">Ver por qué</EnlaceApp></div></div>
      ) : null}

      <section className="tarjeta" aria-labelledby="h-saldo">
        <h2 id="h-saldo">Vacaciones</h2>
        <p style={{ fontSize: 26, fontWeight: 800 }} data-testid="saldo-vacaciones">{saldo === null ? "—" : `${saldo} días`}</p>
        <p className="suave pequeno">Saldo disponible según los apuntes de tu empresa.</p>
      </section>

      {proximos.length > 0 ? (
        <section aria-labelledby="h-prox" className="pila">
          <h2 id="h-prox">Próximos turnos</h2>
          {proximos.map((t) => <TarjetaTurno key={t.turno_ref} turno={t} tz={tz} conDia />)}
          <EnlaceApp href="/app/planificacion" className="btn">Ver toda mi planificación</EnlaceApp>
        </section>
      ) : null}
    </>
  );
}
