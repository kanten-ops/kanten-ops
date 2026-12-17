"use client";

import { useState, type FormEvent } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { llamar } from "@/lib/api";
import { useSesionLista } from "@/lib/sesion";
import { diaMes, rangoSemana, sumarDias } from "@/lib/tiempo";
import type { Trabajador } from "@/lib/tipos";
import type { ResultadoSembrado } from "@/planificacion/tipos";

const MOTIVO: Record<string, string> = {
  ausente_turno_abierto: "estaba ausente: su turno queda sin asignar",
  ya_tiene_turno: "ya tenía un turno en ese horario",
  ya_existe_turno_abierto: "ya existía un turno abierto igual",
};

export const textoMotivoSembrado = (m: string) => MOTIVO[m] ?? (m === "ausente" ? "está ausente ese día" : m);

/** Copia lo planificado en otra semana a la que se está viendo, con sus tareas, proyecto y notas. */
export default function DialogoCopiarSemana({ sedeId, desde, trabajadores, onHecho, onCerrar }: {
  sedeId: string; desde: string; trabajadores: Trabajador[]; onHecho: (texto: string) => Promise<void>; onCerrar: () => void;
}) {
  const { cliente } = useSesionLista();
  const [origen, setOrigen] = useState(sumarDias(desde, -7));
  const [modo, setModo] = useState<"anadir" | "reemplazar">("anadir");
  const [omitirAusentes, setOmitirAusentes] = useState(true);
  const [conAbiertos, setConAbiertos] = useState(true);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [res, setRes] = useState<ResultadoSembrado | null>(null);
  const nombre = (ref: string | null) => (ref ? trabajadores.find((t) => t.worker_ref === ref)?.nombre ?? `Persona ${ref.slice(0, 4)}` : "Turno abierto");

  async function copiar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const r = await llamar<ResultadoSembrado>(cliente, "copiar_semana", {
        p_sede: sedeId, p_origen: origen, p_destino: desde, p_modo: modo, p_omitir_ausentes: omitirAusentes, p_con_abiertos: conAbiertos,
      });
      setRes(r);
      await onHecho(`Semana copiada: ${r.creados} turnos creados${r.omitidos.length ? `, ${r.omitidos.length} omitidos` : ""}.`);
    } catch (x) {
      setError((x as Error).message);
    }
    setEnviando(false);
  }

  return (
    <Dialogo titulo="Copiar una semana" onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={copiar}>
        <p>Se copia al borrador de <strong>{rangoSemana(desde)}</strong>. Nada se publica hasta que lo decidas.</p>
        <div className="campo">
          <label htmlFor="cs-origen">Semana de origen (lunes)</label>
          <input id="cs-origen" type="date" required value={origen} onChange={(e) => setOrigen(e.target.value)} />
          <span className="ayuda">{origen ? rangoSemana(origen) : ""}</span>
        </div>
        <div className="campo">
          <label htmlFor="cs-modo">Si ya hay turnos en la semana de destino</label>
          <select id="cs-modo" value={modo} onChange={(e) => setModo(e.target.value as typeof modo)}>
            <option value="anadir">Añadir y no repetir los que ya existen</option>
            <option value="reemplazar">Reemplazar: vaciar el borrador de la semana primero</option>
          </select>
        </div>
        <label className="fila"><input type="checkbox" checked={omitirAusentes} onChange={(e) => setOmitirAusentes(e.target.checked)} /> Si alguien está ausente, dejar su turno sin asignar</label>
        <label className="fila"><input type="checkbox" checked={conAbiertos} onChange={(e) => setConAbiertos(e.target.checked)} /> Copiar también los turnos sin asignar</label>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        {res ? (
          <div className="pila-s" data-testid="resultado-copia">
            <Aviso tipo="ok" rol="status">{res.creados} turnos creados{res.convertidos_en_abiertos ? `, ${res.convertidos_en_abiertos} sin asignar por ausencia` : ""}.</Aviso>
            {res.omitidos.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {res.omitidos.slice(0, 12).map((o, i) => <li key={i}>{nombre(o.worker_ref)}, {diaMes(o.dia)}: {textoMotivoSembrado(o.motivo)}</li>)}
              </ul>
            ) : null}
          </div>
        ) : null}
        <div className="modal-pie">
          <button type="button" className="btn" onClick={onCerrar}>{res ? "Cerrar" : "Cancelar"}</button>
          {!res ? <button type="submit" className="btn btn-primario" disabled={enviando}>{enviando ? "Copiando…" : "Copiar semana"}</button> : null}
        </div>
      </form>
    </Dialogo>
  );
}
