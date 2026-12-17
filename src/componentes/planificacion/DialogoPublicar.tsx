"use client";

import { useMemo, useState } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { textoInfraccion } from "@/lib/textos-planificacion";
import { diaCorto, diaMes, fechaLocal } from "@/lib/tiempo";
import type { Rejilla, Trabajador } from "@/lib/tipos";
import css from "./planificacion.module.css";

interface Props {
  rejilla: Rejilla;
  trabajadores: Trabajador[];
  dias: string[];
  /** null publica toda la semana; una lista, solo esos días. */
  onPublicar: (dias: string[] | null) => Promise<void>;
  onCerrar: () => void;
}

/** Publicar la semana entera o solo unos días. Lo que queda fuera conserva lo ya publicado. */
export default function DialogoPublicar({ rejilla, trabajadores, dias, onPublicar, onCerrar }: Props) {
  const [error, setError] = useState("");
  const [publicando, setPublicando] = useState(false);
  const tz = rejilla.sede.zona_horaria;
  const [marcados, setMarcados] = useState<string[]>(dias);
  const nuevos = rejilla.celdas.filter((c) => c.estado === "nuevo").length;
  const cambiados = rejilla.celdas.filter((c) => c.estado === "modificado").length;
  const sinAsignar = rejilla.celdas.filter((c) => c.worker_ref === null).length;
  const nombre = (ref: string) => trabajadores.find((t) => t.worker_ref === ref)?.nombre ?? `Persona ${ref.slice(0, 4)}`;
  const pendientesPorDia = useMemo(() => {
    const m: Record<string, number> = Object.fromEntries(dias.map((d) => [d, 0]));
    for (const c of rejilla.celdas) if (c.estado !== "publicado") { const d = fechaLocal(c.inicio, tz); if (d in m) m[d] = (m[d] ?? 0) + 1; }
    return m;
  }, [rejilla.celdas, dias, tz]);
  const todos = marcados.length === dias.length;

  function alternar(d: string) {
    setMarcados((m) => (m.includes(d) ? m.filter((x) => x !== d) : [...m, d]));
  }

  async function publicar() {
    setPublicando(true);
    setError("");
    try {
      await onPublicar(todos ? null : marcados);
    } catch (x) {
      setError((x as Error).message);
      setPublicando(false);
    }
  }

  return (
    <Dialogo titulo="Publicar la semana" onCerrar={onCerrar} ancho>
      <p>
        Se publicará la versión {(rejilla.version?.numero ?? 0) + 1} con <strong>{rejilla.celdas.length}</strong> turnos en el borrador
        ({nuevos} nuevos, {cambiados} cambiados, {rejilla.retirados} retirados). Cada persona verá su turno en su app.
      </p>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
        <legend className="etiqueta">Días que se publican</legend>
        <div className={css.dias} data-testid="dias-publicar">
          {dias.map((d) => (
            <label key={d} className={`${css.dia}${marcados.includes(d) ? ` ${css.diaMarcado}` : ""}`}>
              <input type="checkbox" checked={marcados.includes(d)} onChange={() => alternar(d)} />
              <span>{diaCorto(d)} {diaMes(d)}</span>
              {(pendientesPorDia[d] ?? 0) > 0 ? <span className="insignia aviso">{pendientesPorDia[d]} sin publicar</span> : null}
            </label>
          ))}
        </div>
        <span className="ayuda">{todos ? "Se publica toda la semana." : marcados.length === 0 ? "Marca al menos un día." : "Publicación parcial: los demás días siguen como estaban publicados (o sin publicar)."}</span>
      </fieldset>
      {sinAsignar > 0 ? <Aviso tipo="info">{sinAsignar} {sinAsignar === 1 ? "turno queda" : "turnos quedan"} sin asignar: se publica sin persona y los trabajadores de la sede lo ven en «Turnos abiertos» para reclamarlo.</Aviso> : null}
      {rejilla.avisos.length > 0 ? (
        <div className="pila-s" data-testid="avisos-publicar">
          <h3>Avisos de descanso</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {rejilla.avisos.flatMap((a) => a.infracciones.map((i, n) => (
              <li key={`${a.worker_ref}-${n}`}><strong>{nombre(a.worker_ref)}:</strong> {textoInfraccion(i, rejilla.sede.zona_horaria)}</li>
            )))}
          </ul>
          <p className="ayuda">Los avisos son orientativos y no impiden publicar. No certifican el cumplimiento del convenio.</p>
        </div>
      ) : <Aviso tipo="ok">Sin avisos de descanso en el borrador.</Aviso>}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie">
        <button className="btn" onClick={onCerrar} disabled={publicando}>Cancelar</button>
        <button className="btn btn-primario" onClick={() => void publicar()} disabled={publicando || marcados.length === 0}>
          {publicando ? "Publicando…" : todos ? "Publicar semana" : `Publicar ${marcados.length} ${marcados.length === 1 ? "día" : "días"}`}
        </button>
      </div>
    </Dialogo>
  );
}
