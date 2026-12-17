"use client";

import { useState } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { textoInfraccion } from "@/lib/textos-planificacion";
import type { Rejilla, Trabajador } from "@/lib/tipos";

interface Props {
  rejilla: Rejilla;
  trabajadores: Trabajador[];
  onPublicar: () => Promise<void>;
  onCerrar: () => void;
}

export default function DialogoPublicar({ rejilla, trabajadores, onPublicar, onCerrar }: Props) {
  const [error, setError] = useState("");
  const [publicando, setPublicando] = useState(false);
  const nuevos = rejilla.celdas.filter((c) => c.estado === "nuevo").length;
  const cambiados = rejilla.celdas.filter((c) => c.estado === "modificado").length;
  const sinAsignar = rejilla.celdas.filter((c) => c.worker_ref === null).length;
  const nombre = (ref: string) => trabajadores.find((t) => t.worker_ref === ref)?.nombre ?? `Persona ${ref.slice(0, 4)}`;

  async function publicar() {
    setPublicando(true);
    setError("");
    try {
      await onPublicar();
    } catch (x) {
      setError((x as Error).message);
      setPublicando(false);
    }
  }

  return (
    <Dialogo titulo="Publicar la semana" onCerrar={onCerrar} ancho>
      <p>
        Se publicará la versión {(rejilla.version?.numero ?? 0) + 1} con <strong>{rejilla.celdas.length}</strong> turnos
        ({nuevos} nuevos, {cambiados} cambiados, {rejilla.retirados} retirados). Cada persona verá su turno en su app.
      </p>
      {sinAsignar > 0 ? <Aviso tipo="info">{sinAsignar} {sinAsignar === 1 ? "turno queda" : "turnos quedan"} sin asignar: se publica sin persona y nadie lo ve en su app.</Aviso> : null}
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
        <button className="btn btn-primario" onClick={() => void publicar()} disabled={publicando}>{publicando ? "Publicando…" : "Publicar semana"}</button>
      </div>
    </Dialogo>
  );
}
