"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import Aviso from "@/componentes/ui/Aviso";
import { llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaCorto, diaMes, fechaLocal, formatearDuracion, horaLocal, minutosEntre } from "@/lib/tiempo";
import type { TurnoAbierto } from "@/planificacion/tipos";

export default function TurnosAbiertos() {
  const { cliente } = useSesionLista();
  const [filas, setFilas] = useState<TurnoAbierto[] | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try { setFilas(await llamar<TurnoAbierto[]>(cliente, "turnos_abiertos", {})); setError(""); } catch (e) { setError((e as Error).message); setFilas([]); }
  }, [cliente]);
  useCargaDiferida(cargar);

  async function pedir(t: TurnoAbierto) {
    setOcupado(t.turno_ref); setError(""); setAviso("");
    try {
      const r = await llamar<{ estado: string; motivo?: string; avisos?: unknown[] }>(cliente, "reclamar_turno", { p_turno_ref: t.turno_ref });
      if (r.estado === "rechazado") setError(r.motivo === "periodo_cerrado" ? "Ese periodo ya está cerrado." : `No se pudo pedir (${r.motivo ?? "sin motivo"}).`);
      else setAviso("Turno pedido. Un responsable lo revisará y te avisará.");
      await cargar();
    } catch (e) { setError((e as Error).message); }
    setOcupado(null);
  }
  async function retirar(t: TurnoAbierto) {
    if (!t.mi_reclamo_id) return;
    setOcupado(t.turno_ref);
    try { await llamar(cliente, "retirar_reclamo", { p_reclamo: t.mi_reclamo_id }); setAviso("Petición retirada."); await cargar(); } catch (e) { setError((e as Error).message); }
    setOcupado(null);
  }

  return (
    <>
      <p><Link href="/app/planificacion">‹ Mi planificación</Link></p>
      <h1>Turnos abiertos</h1>
      <p className="suave">Turnos sin persona asignada que puedes pedir. Un responsable decide quién se lo queda.</p>
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {filas === null ? <p role="status" className="suave">Cargando…</p> : filas.length === 0 ? <div className="vacio">No hay turnos abiertos ahora mismo.</div> : (
        <div className="pila" data-testid="lista-abiertos">
          {filas.map((t) => {
            const tz = t.zona_horaria;
            const dia = fechaLocal(t.inicio, tz);
            const choca = t.descanso_ok === false || (t.infracciones?.length ?? 0) > 0;
            return (
              <article key={t.turno_ref} className="tarjeta turno-tarjeta" data-testid="turno-abierto">
                <span className="franja" style={{ background: t.color ?? "var(--tinta-3)" }} aria-hidden="true" />
                <div className="pila-s" style={{ flex: 1 }}>
                  <strong style={{ fontSize: 18, fontVariantNumeric: "tabular-nums" }}>{diaCorto(dia)} {diaMes(dia)} · {horaLocal(t.inicio, tz)} – {horaLocal(t.fin, tz)}</strong>
                  <p className="suave">{t.puesto ?? "Sin puesto"}{t.proyecto ? ` · ${t.proyecto}` : ""} · {formatearDuracion(minutosEntre(t.inicio, t.fin) - t.descanso_min)}</p>
                  {choca ? <span className="insignia aviso">Cuidado: no respetaría tu descanso entre jornadas</span> : null}
                  {t.mi_reclamo ? <span className="insignia">{{ aprobado: "Te lo han dado", rechazado: "No te lo han dado", retirado: "Petición retirada", cubierto: "Lo ha cubierto otra persona", pendiente: "Pedido, a la espera" }[t.mi_reclamo] ?? t.mi_reclamo}</span> : null}
                  {t.mi_reclamo === "pendiente" ? <button className="btn" style={{ minHeight: 48 }} disabled={ocupado === t.turno_ref} onClick={() => void retirar(t)}>Retirar mi petición</button>
                    : !t.mi_reclamo || t.mi_reclamo === "retirado" ? <button className="btn btn-primario" style={{ minHeight: 48 }} disabled={ocupado === t.turno_ref} onClick={() => void pedir(t)}>Pedir este turno</button> : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
