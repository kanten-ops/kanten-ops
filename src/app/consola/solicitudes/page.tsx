"use client";

import { useCallback, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaMes } from "@/lib/tiempo";
import { CATEGORIA_AUSENCIA, ESTADO_AUSENCIA } from "@/lib/textos-planificacion";
import type { Ausencia } from "@/lib/tipos";

export default function SolicitudesConsola() {
  const { cliente, perfil } = useSesionLista();
  const { trabajadores, sedes, puedeGestionar } = useDatosConsola();
  const [filas, setFilas] = useState<Ausencia[] | null>(null);
  const [error, setError] = useState("");
  const [ocupada, setOcupada] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const todas = await leer<Ausencia>(cliente.from("ausencias").select("*").order("creada_en", { ascending: false }));
      setFilas(todas);
      setError("");
    } catch (e) { setError((e as Error).message); }
  }, [cliente]);
  useCargaDiferida(cargar);

  async function decidir(id: string, decision: "aprobada" | "rechazada") {
    setOcupada(id);
    try {
      const r = await llamar<{ estado: string; motivo?: string }>(cliente, "decidir_ausencia", { p_id: id, p_decision: decision });
      if (r.estado === "rechazado") setError(`No se pudo decidir: ${r.motivo ?? "sin motivo"}`);
      else setError("");
      await cargar();
    } catch (e) { setError((e as Error).message); }
    setOcupada(null);
  }

  const nombre = (ref: string) => trabajadores.find((t) => t.worker_ref === ref)?.nombre ?? `Ficha ${ref.slice(0, 6)}`;
  const sedeDe = (id: string | null) => sedes.find((s) => s.id === id)?.nombre ?? "—";
  const pendientes = (filas ?? []).filter((a) => a.clase === "solicitada" && a.estado === null);
  const resto = (filas ?? []).filter((a) => !(a.clase === "solicitada" && a.estado === null));

  return (
    <>
      <div className="cabecera-pagina"><h1>Solicitudes de ausencia</h1></div>
      {perfil.rol === "dispatcher" ? <Aviso tipo="info">El dispatcher no ve las ausencias.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {filas === null ? <p role="status" className="suave">Cargando…</p> : (
        <>
          <h2>Pendientes ({pendientes.length})</h2>
          {pendientes.length === 0 ? <div className="vacio">No hay solicitudes pendientes.</div> : (
            <table className="tabla" data-testid="tabla-pendientes">
              <thead><tr><th>Persona</th><th>Tipo</th><th>Fechas</th><th>Días</th><th>Sede</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>
                {pendientes.map((a) => (
                  <tr key={a.id}>
                    <td><strong>{nombre(a.worker_ref)}</strong></td>
                    <td>{CATEGORIA_AUSENCIA[a.categoria] ?? a.categoria}</td>
                    <td>{diaMes(a.desde)} – {diaMes(a.hasta)}</td>
                    <td>{a.dias}</td>
                    <td>{sedeDe(a.sede_id)}</td>
                    <td>
                      {puedeGestionar ? (
                        <div className="fila">
                          <button className="btn btn-s btn-primario" disabled={ocupada === a.id} onClick={() => void decidir(a.id, "aprobada")}>Aprobar</button>
                          <button className="btn btn-s btn-peligro" disabled={ocupada === a.id} onClick={() => void decidir(a.id, "rechazada")}>Rechazar</button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <h2>Tratadas y registradas</h2>
          {resto.length === 0 ? <div className="vacio">Todavía no hay ninguna.</div> : (
            <table className="tabla">
              <thead><tr><th>Persona</th><th>Tipo</th><th>Fechas</th><th>Estado</th></tr></thead>
              <tbody>
                {resto.map((a) => (
                  <tr key={a.id}>
                    <td>{nombre(a.worker_ref)}</td>
                    <td>{CATEGORIA_AUSENCIA[a.categoria] ?? a.categoria}</td>
                    <td>{diaMes(a.desde)} – {diaMes(a.hasta)}</td>
                    <td><span className={`insignia${a.estado === "rechazada" || a.estado === "cancelada" ? " neutra" : ""}`}>{a.estado ? ESTADO_AUSENCIA[a.estado] : "Pendiente"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </>
  );
}
