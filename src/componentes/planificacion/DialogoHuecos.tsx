"use client";

import { useCallback, useMemo, useState } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaCorto, diaMes, fechaLocal, formatearDuracion, horaLocal } from "@/lib/tiempo";
import type { Puesto } from "@/lib/tipos";
import { huecosPorCubrir, sugerirReemplazos, type Candidato } from "@/planificacion/reemplazos";
import type { DatosSolver } from "@/planificacion/solver";
import css from "./planificacion.module.css";

/**
 * Huecos por cubrir: turnos sin persona y turnos cuya persona está ausente, con los candidatos ordenados. Cada candidato
 * muestra qué cambia al darle el turno, con las mismas restricciones que la propuesta automática. Asignar solo escribe
 * en el borrador; nada se publica.
 */
export default function DialogoHuecos({ cuadranteId, puestos, onHecho, onCerrar }: {
  cuadranteId: string; puestos: Puesto[]; onHecho: (texto: string) => Promise<void>; onCerrar: () => void;
}) {
  const { cliente } = useSesionLista();
  const [datos, setDatos] = useState<DatosSolver | null>(null);
  const [error, setError] = useState("");
  const [elegido, setElegido] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try { setDatos(await llamar<DatosSolver>(cliente, "datos_solver", { p_cuadrante: cuadranteId })); } catch (x) { setError((x as Error).message); }
  }, [cliente, cuadranteId]);
  useCargaDiferida(cargar);

  const tz = datos?.cuadrante.zona_horaria ?? "Europe/Madrid";
  const huecos = useMemo(() => (datos ? huecosPorCubrir(datos) : []), [datos]);
  const sugerencia = useMemo(() => (datos && elegido ? sugerirReemplazos(datos, elegido, { max: 6 }) : null), [datos, elegido]);
  const puesto = (id: string | null) => puestos.find((p) => p.id === id)?.nombre ?? "Sin puesto";

  async function asignar(c: Candidato) {
    const t = sugerencia?.turno;
    if (!t) return;
    setOcupado(true); setError("");
    try {
      await llamar(cliente, "editar_turno", { p_celda: t.id, p_worker_ref: c.worker_ref, p_inicio: t.inicio, p_fin: t.fin, p_puesto: t.puesto_id, p_descanso_min: t.descanso_min, p_nota: t.nota ?? null });
      await onHecho(`Turno asignado a ${c.nombre ?? "la persona elegida"} en el borrador. Falta publicar la semana.`);
      setElegido(null);
      await cargar();
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }

  return (
    <Dialogo titulo="Huecos por cubrir" onCerrar={onCerrar} ancho>
      <p className="suave">Turnos sin persona o con la persona ausente. Elige uno para ver quién puede cubrirlo y qué se resiente si lo hace.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {!datos && !error ? <p role="status" className="suave">Cargando…</p> : null}
      {datos && huecos.length === 0 ? <div className="vacio" data-testid="sin-huecos">No hay huecos: todos los turnos de la semana tienen a una persona disponible.</div> : null}
      {huecos.length > 0 ? (
        <ul className={css.lista} data-testid="lista-huecos">
          {huecos.map((h) => (
            <li key={h.celda_id} className={css.item}>
              <strong>{diaCorto(fechaLocal(h.inicio, tz))} {diaMes(fechaLocal(h.inicio, tz))}</strong>
              <span>{horaLocal(h.inicio, tz)}–{horaLocal(h.fin, tz)}</span>
              <span className="suave">{puesto(h.puesto_id)}</span>
              <span className={`insignia ${h.motivo === "ausencia" ? "aviso" : "neutra"}`}>{h.motivo === "ausencia" ? `Ausente: ${h.nombre ?? "persona"}` : "Sin asignar"}</span>
              <div className="espacio" />
              <button type="button" className={`btn btn-s${elegido === h.celda_id ? " btn-primario" : ""}`} aria-pressed={elegido === h.celda_id} onClick={() => setElegido(elegido === h.celda_id ? null : h.celda_id)}>Ver candidatos</button>
            </li>
          ))}
        </ul>
      ) : null}
      {sugerencia ? (
        <div className="pila" data-testid="candidatos">
          <h3>Candidatos</h3>
          {sugerencia.candidatos.length === 0 ? <div className="vacio">No hay nadie más en la sede.</div> : null}
          {sugerencia.candidatos.map((c, i) => (
            <div key={c.worker_ref} className={`${css.candidato}${c.apto ? "" : ` ${css.candidatoNo}`}`} data-testid="candidato" data-apto={c.apto ? "si" : "no"}>
              <div className={css.candidatoCab}>
                <strong>{c.nombre ?? `Persona ${c.worker_ref.slice(0, 4)}`}</strong>
                {c.apto ? (i === 0 ? <span className="insignia">Mejor opción</span> : <span className="insignia info">Puede cubrirlo</span>) : <span className="insignia error">No puede</span>}
                <span className="pequeno suave">{formatearDuracion(c.minutos_antes)} → {formatearDuracion(c.minutos_despues)} esta semana{c.objetivo_semana_min ? ` (objetivo ${formatearDuracion(c.objetivo_semana_min)})` : ""}</span>
                <div className="espacio" />
                {c.apto ? <button type="button" className="btn btn-s btn-primario" disabled={ocupado} onClick={() => void asignar(c)}>Asignar</button> : null}
              </div>
              {c.razones.length > 0 ? (
                <ul className={css.razones}>
                  {c.razones.map((r, j) => <li key={j} className={r.tipo === "bloquea" ? css.razonBloquea : r.tipo === "aviso" ? css.razonAviso : css.razonVentaja}>{r.texto}</li>)}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      <div className="modal-pie"><div className="espacio" /><button type="button" className="btn" onClick={onCerrar}>Cerrar</button></div>
    </Dialogo>
  );
}
