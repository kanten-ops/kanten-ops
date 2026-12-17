"use client";

import { useCallback, useState } from "react";
import Aviso from "../ui/Aviso";
import { llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaCorto, diaMes, fechaLocal, horaLocal } from "@/lib/tiempo";
import type { Intercambio, ReclamoPendiente } from "@/planificacion/tipos";
import css from "./planificacion.module.css";

/** Reclamos de turnos abiertos y ofertas o intercambios ya aceptados que esperan la decisión de quien planifica. */
export default function PanelPendientes({ sedeId, puedeDecidir, onCambio, version }: { sedeId: string; puedeDecidir: boolean; onCambio: () => Promise<void>; version: number }) {
  const { cliente } = useSesionLista();
  const [reclamos, setReclamos] = useState<ReclamoPendiente[]>([]);
  const [ofertas, setOfertas] = useState<Intercambio[]>([]);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!puedeDecidir) return;
    try {
      const [r, o] = await Promise.all([
        llamar<ReclamoPendiente[]>(cliente, "reclamos_pendientes", { p_sede: sedeId }),
        llamar<Intercambio[]>(cliente, "mis_intercambios"),
      ]);
      setReclamos(r);
      setOfertas(o.filter((x) => x.rol === "gestion" && x.turno.sede_id === sedeId));
      setError("");
    } catch (e) { setError((e as Error).message); }
    // version fuerza la recarga cuando la planificación cambia.
  }, [cliente, sedeId, puedeDecidir, version]);
  useCargaDiferida(cargar);

  async function reclamo(id: string, decision: "aprobado" | "rechazado") {
    setOcupado(id);
    try {
      const r = await llamar<{ estado: string; motivo?: string }>(cliente, "decidir_reclamo", { p_reclamo: id, p_decision: decision });
      if (r.estado === "rechazado") setError(`No se pudo aprobar: ${textoMotivo(r.motivo)}`);
      else { setError(""); setAviso(decision === "aprobado" ? "Turno asignado y publicado en una versión nueva." : "Reclamo rechazado."); }
      await cargar();
      await onCambio();
    } catch (e) { setError((e as Error).message); }
    setOcupado(null);
  }
  async function oferta(id: string, decision: "aprobada" | "rechazada") {
    setOcupado(id);
    try {
      const r = await llamar<{ estado: string; motivo?: string }>(cliente, "decidir_oferta", { p_oferta: id, p_decision: decision });
      if (r.estado === "rechazado") setError(`No se pudo decidir: ${textoMotivo(r.motivo)}`);
      else { setError(""); setAviso(decision === "aprobada" ? "Cambio de turno aprobado y publicado." : "Cambio de turno rechazado."); }
      await cargar();
      await onCambio();
    } catch (e) { setError((e as Error).message); }
    setOcupado(null);
  }

  if (!puedeDecidir || (reclamos.length === 0 && ofertas.length === 0 && !error && !aviso)) return null;
  const cuando = (t: { inicio: string; fin: string; zona_horaria: string }) => `${diaCorto(fechaLocal(t.inicio, t.zona_horaria))} ${diaMes(fechaLocal(t.inicio, t.zona_horaria))} · ${horaLocal(t.inicio, t.zona_horaria)}–${horaLocal(t.fin, t.zona_horaria)}`;
  return (
    <section className="tarjeta pila" aria-label="Pendientes de aprobar" data-testid="panel-pendientes">
      <h2>Pendientes de tu decisión</h2>
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {reclamos.length > 0 ? (
        <>
          <h3>Turnos abiertos reclamados</h3>
          <ul className={css.lista}>
            {reclamos.map((r) => (
              <li key={r.id} className={css.item}>
                <strong>{r.persona}</strong> quiere el turno {cuando(r.turno)}{r.turno.puesto ? ` (${r.turno.puesto})` : ""}
                <span className="espacio" />
                <button className="btn btn-s btn-primario" disabled={ocupado === r.id} onClick={() => void reclamo(r.id, "aprobado")}>Asignar</button>
                <button className="btn btn-s" disabled={ocupado === r.id} onClick={() => void reclamo(r.id, "rechazado")}>Rechazar</button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {ofertas.length > 0 ? (
        <>
          <h3>Cambios de turno aceptados</h3>
          <ul className={css.lista}>
            {ofertas.map((o) => (
              <li key={o.id} className={css.item}>
                <span><strong>{o.ofrece}</strong> {o.tipo === "cesion" ? "cede" : "intercambia"} {cuando(o.turno)} {o.acepta ? <>a <strong>{o.acepta}</strong></> : null}{o.turno_contraparte ? <> por {cuando(o.turno_contraparte)}</> : null}</span>
                <span className="espacio" />
                <button className="btn btn-s btn-primario" disabled={ocupado === o.id} onClick={() => void oferta(o.id, "aprobada")}>Aprobar</button>
                <button className="btn btn-s" disabled={ocupado === o.id} onClick={() => void oferta(o.id, "rechazada")}>Rechazar</button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function textoMotivo(m: string | undefined): string {
  switch (m) {
    case "descanso_insuficiente": return "no respeta el descanso mínimo";
    case "turno_ya_cubierto": return "el turno ya está cubierto";
    case "reclamo_cerrado": return "ya estaba decidido";
    case "turno_cambiado": return "el turno cambió después de la oferta";
    case "autoaprobacion": return "no puede aprobar quien es parte";
    default: return m ?? "sin motivo";
  }
}
