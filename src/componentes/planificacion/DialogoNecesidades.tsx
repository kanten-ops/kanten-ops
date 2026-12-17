"use client";

import { useState, type FormEvent } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { IcoBorrar } from "../Iconos";
import { llamar } from "@/lib/api";
import { useSesionLista } from "@/lib/sesion";
import { diaLargo, diaMes, sumarDias } from "@/lib/tiempo";
import type { Puesto } from "@/lib/tipos";
import type { NecesidadFila } from "@/planificacion/tipos";
import css from "./planificacion.module.css";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Necesidades de personal por franja: cuántas personas hacen falta y cuándo. La rejilla muestra el déficit o el exceso. */
export default function DialogoNecesidades({ sedeId, necesidades, puestos, editable, onCambio, onCerrar }: {
  sedeId: string; necesidades: NecesidadFila[]; puestos: Puesto[]; editable: boolean; onCambio: () => Promise<void>; onCerrar: () => void;
}) {
  const { cliente } = useSesionLista();
  const [tipo, setTipo] = useState<"semana" | "fecha">("semana");
  const [dia, setDia] = useState(0);
  const [fecha, setFecha] = useState(sumarDias(new Date().toISOString().slice(0, 10), 1));
  const [inicio, setInicio] = useState("08:00");
  const [fin, setFin] = useState("14:00");
  const [puesto, setPuesto] = useState("");
  const [personas, setPersonas] = useState("2");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const delSede = necesidades.filter((n) => n.sede_id === sedeId);

  async function anadir(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError("");
    try {
      await llamar(cliente, "guardar_necesidad", {
        p_id: null, p_sede: sedeId, p_dia_semana: tipo === "semana" ? dia : null, p_fecha: tipo === "fecha" ? fecha : null,
        p_inicio: inicio, p_fin: fin, p_puesto: puesto || null, p_personas: Number(personas),
      });
      await onCambio();
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }
  async function borrar(id: string) {
    setOcupado(true);
    try { await llamar(cliente, "borrar_necesidad", { p_id: id }); await onCambio(); } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }

  return (
    <Dialogo titulo="Necesidades de personal" onCerrar={onCerrar} ancho>
      <p className="suave">Indica cuántas personas hacen falta en cada franja. La rejilla compara lo previsto con lo planificado y muestra lo que falta o sobra.</p>
      {delSede.length === 0 ? <div className="vacio">Esta sede no tiene necesidades definidas.</div> : (
        <ul className={css.lista} data-testid="lista-necesidades">
          {delSede.map((n) => (
            <li key={n.id} className={css.item}>
              <strong>{n.fecha ? `${diaLargo(n.fecha)} ${diaMes(n.fecha)}` : `Todos los ${DIAS[n.dia_semana ?? 0]!.toLowerCase()}`}</strong>
              <span>{n.hora_inicio.slice(0, 5)}–{n.hora_fin.slice(0, 5)}</span>
              <span className="insignia info">{n.personas} {n.personas === 1 ? "persona" : "personas"}</span>
              <span className="suave">{puestos.find((p) => p.id === n.puesto_id)?.nombre ?? "Cualquier puesto"}</span>
              <span className="espacio" />
              {editable ? <button className="btn btn-s btn-peligro" onClick={() => void borrar(n.id)} disabled={ocupado} aria-label="Quitar necesidad"><IcoBorrar width={16} height={16} /></button> : null}
            </li>
          ))}
        </ul>
      )}
      {editable ? (
        <form className="pila" onSubmit={anadir}>
          <h3>Añadir una necesidad</h3>
          <div className="cuadricula-2">
            <div className="campo">
              <label htmlFor="nc-tipo">Se repite</label>
              <select id="nc-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
                <option value="semana">Cada semana, un día</option>
                <option value="fecha">Solo en una fecha</option>
              </select>
            </div>
            {tipo === "semana" ? (
              <div className="campo"><label htmlFor="nc-dia">Día de la semana</label>
                <select id="nc-dia" value={dia} onChange={(e) => setDia(Number(e.target.value))}>{DIAS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></div>
            ) : (
              <div className="campo"><label htmlFor="nc-fecha">Fecha</label><input id="nc-fecha" type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} /></div>
            )}
          </div>
          <div className="cuadricula-2">
            <div className="campo"><label htmlFor="nc-ini">Desde</label><input id="nc-ini" type="time" required value={inicio} onChange={(e) => setInicio(e.target.value)} /></div>
            <div className="campo"><label htmlFor="nc-fin">Hasta</label><input id="nc-fin" type="time" required value={fin} onChange={(e) => setFin(e.target.value)} /></div>
          </div>
          <div className="cuadricula-2">
            <div className="campo"><label htmlFor="nc-puesto">Puesto</label>
              <select id="nc-puesto" value={puesto} onChange={(e) => setPuesto(e.target.value)}><option value="">Cualquier puesto</option>{puestos.filter((p) => p.activo).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
            <div className="campo"><label htmlFor="nc-pers">Personas necesarias</label><input id="nc-pers" type="number" min={1} max={100} required value={personas} onChange={(e) => setPersonas(e.target.value)} /></div>
          </div>
          <div><button className="btn btn-primario" type="submit" disabled={ocupado}>Añadir necesidad</button></div>
        </form>
      ) : <Aviso tipo="info">Las define el administrador o el supervisor de la sede.</Aviso>}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button></div>
    </Dialogo>
  );
}
