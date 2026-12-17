"use client";

import { useCallback, useMemo, useRef, useState, type FormEvent } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { useCargaDiferida } from "@/lib/efectos";
import { fechaLocal, horaLocal, instanteDe, minutosEntre, sumarDias, formatearDuracion } from "@/lib/tiempo";
import type { Celda, Puesto, Trabajador } from "@/lib/tipos";
import { alertasDistintas } from "@/planificacion/alertas";
import type { AlertaLegal, PlantillaTurno, Proyecto } from "@/planificacion/tipos";
import css from "./planificacion.module.css";

export interface ValoresTurno {
  workerRef: string | null;
  inicio: string;
  fin: string;
  puestoId: string | null;
  descansoMin: number;
  nota: string | null;
  proyectoId: string | null;
  tareas: string[];
}

interface Props {
  tz: string;
  celda: Celda | null;
  /** Valores de partida de un turno nuevo (persona y día de la celda en la que se pulsó). */
  inicial: { workerRef: string | null; fecha: string };
  trabajadores: Trabajador[];
  puestos: Puesto[];
  dias: string[];
  proyectos: Proyecto[];
  plantillas: PlantillaTurno[];
  /** Proyecto y tareas que ya tiene la celda del borrador. */
  extras: { proyectoId: string | null; tareas: string[] };
  /** Avisos de Estatuto y de convenio que traería este turno; son orientativos y no impiden guardar. */
  comprobar?: (v: { workerRef: string; inicio: string; fin: string; descansoMin: number; excluir: string | null }) => Promise<AlertaLegal[]>;
  onGuardar: (v: ValoresTurno) => Promise<void>;
  onBorrar: (() => Promise<void>) | null;
  onCerrar: () => void;
}

const nombreDe = (t: Trabajador) => t.nombre ?? `Persona ${t.worker_ref.slice(0, 4)}`;

export default function DialogoTurno({ tz, celda, inicial, trabajadores, puestos, dias, proyectos, plantillas, extras, comprobar, onGuardar, onBorrar, onCerrar }: Props) {
  const [workerRef, setWorkerRef] = useState<string>(celda ? (celda.worker_ref ?? "") : (inicial.workerRef ?? ""));
  const [fecha, setFecha] = useState(celda ? fechaLocal(celda.inicio, tz) : inicial.fecha);
  const [ini, setIni] = useState(celda ? horaLocal(celda.inicio, tz) : "08:00");
  const [fin, setFin] = useState(celda ? horaLocal(celda.fin, tz) : "16:00");
  const [puestoId, setPuestoId] = useState(celda?.puesto_id ?? "");
  const [descanso, setDescanso] = useState(celda ? String(celda.descanso_min) : "0");
  const [descansoTocado, setDescansoTocado] = useState(Boolean(celda));
  const [nota, setNota] = useState(celda?.nota ?? "");
  const [proyectoId, setProyectoId] = useState(extras.proyectoId ?? "");
  const [tareas, setTareas] = useState(extras.tareas.join("\n"));
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  const { inicioISO, finISO } = useMemo(() => {
    try {
      const i = instanteDe(fecha, ini, tz);
      let f = instanteDe(fecha, fin, tz);
      if (Date.parse(f) <= Date.parse(i)) f = instanteDe(sumarDias(fecha, 1), fin, tz);
      return { inicioISO: i, finISO: f };
    } catch {
      return { inicioISO: "", finISO: "" };
    }
  }, [fecha, ini, fin, tz]);
  const duracion = inicioISO && finISO ? minutosEntre(inicioISO, finISO) : 0;
  const cruzaMedianoche = Boolean(finISO) && fechaLocal(finISO, tz) !== fecha;

  const [alertas, setAlertas] = useState<AlertaLegal[]>([]);
  const ultima = useRef(0);
  const descansoNum = Number(descanso);
  const comprobarAhora = useCallback(async () => {
    const n = ++ultima.current;
    if (!comprobar || !workerRef || !inicioISO || duracion <= 0 || duracion > 24 * 60) { setAlertas([]); return; }
    // Se espera a que la persona deje de teclear antes de preguntar al servidor.
    await new Promise((r) => setTimeout(r, 350));
    if (n !== ultima.current) return;
    try {
      const a = await comprobar({ workerRef, inicio: inicioISO, fin: finISO, descansoMin: Number.isInteger(descansoNum) && descansoNum >= 0 ? descansoNum : 0, excluir: celda?.id ?? null });
      if (n === ultima.current) setAlertas(alertasDistintas(a));
    } catch {
      if (n === ultima.current) setAlertas([]);
    }
  }, [comprobar, workerRef, inicioISO, finISO, duracion, descansoNum, celda]);
  useCargaDiferida(comprobarAhora);

  function alElegirPlantilla(id: string) {
    const p = plantillas.find((x) => x.id === id);
    if (!p) return;
    setIni(p.hora_inicio.slice(0, 5));
    setFin(p.hora_fin.slice(0, 5));
    setDescanso(String(p.descanso_min));
    setDescansoTocado(true);
    setPuestoId(p.puesto_id ?? "");
    setProyectoId(p.proyecto_id ?? "");
    setNota(p.nota ?? "");
    setTareas(p.tareas.join("\n"));
  }

  function alElegirPuesto(id: string) {
    setPuestoId(id);
    const p = puestos.find((x) => x.id === id);
    if (p && !descansoTocado) setDescanso(String(p.descanso_min));
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const d = Number(descanso);
    if (!inicioISO || duracion <= 0 || duracion > 24 * 60) return setError("El turno debe durar entre un minuto y 24 horas.");
    if (!Number.isInteger(d) || d < 0 || d >= duracion) return setError("El descanso debe ser un número de minutos menor que la duración del turno.");
    setGuardando(true);
    setError("");
    try {
      await onGuardar({ workerRef: workerRef || null, inicio: inicioISO, fin: finISO, puestoId: puestoId || null, descansoMin: d, nota: nota.trim() || null, proyectoId: proyectoId || null, tareas: tareas.split("\n").map((t) => t.trim()).filter(Boolean) });
    } catch (x) {
      setError((x as Error).message);
      setGuardando(false);
    }
  }

  async function borrar() {
    if (!onBorrar) return;
    setGuardando(true);
    try {
      await onBorrar();
    } catch (x) {
      setError((x as Error).message);
      setGuardando(false);
    }
  }

  return (
    <Dialogo titulo={celda ? "Cambiar turno" : "Nuevo turno"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar}>
        {!celda && plantillas.length > 0 ? (
          <div className="campo">
            <label htmlFor="t-plantilla">Partir de una plantilla de turno</label>
            <select id="t-plantilla" defaultValue="" onChange={(e) => alElegirPlantilla(e.target.value)}>
              <option value="">Sin plantilla</option>
              {plantillas.filter((p) => p.activo).map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.hora_inicio.slice(0, 5)}–{p.hora_fin.slice(0, 5)})</option>)}
            </select>
          </div>
        ) : null}
        <div className="campo">
          <label htmlFor="t-persona">Persona</label>
          <select id="t-persona" value={workerRef} onChange={(e) => setWorkerRef(e.target.value)}>
            <option value="">Sin asignar</option>
            {trabajadores.map((t) => <option key={t.worker_ref} value={t.worker_ref}>{nombreDe(t)}</option>)}
          </select>
        </div>
        <div className="cuadricula-2">
          <div className="campo">
            <label htmlFor="t-fecha">Día</label>
            <input id="t-fecha" type="date" required value={fecha} min={dias[0]} max={dias[dias.length - 1]} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="t-puesto">Puesto</label>
            <select id="t-puesto" value={puestoId} onChange={(e) => alElegirPuesto(e.target.value)}>
              <option value="">Sin puesto</option>
              {puestos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </div>
        </div>
        <div className="cuadricula-2">
          <div className="campo">
            <label htmlFor="t-inicio">Empieza</label>
            <input id="t-inicio" type="time" required value={ini} onChange={(e) => setIni(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="t-fin">Termina</label>
            <input id="t-fin" type="time" required value={fin} onChange={(e) => setFin(e.target.value)} />
          </div>
        </div>
        <div className="cuadricula-2">
          <div className="campo">
            <label htmlFor="t-descanso">Descanso (minutos)</label>
            <input id="t-descanso" type="number" min={0} max={480} step={5} value={descanso} onChange={(e) => { setDescanso(e.target.value); setDescansoTocado(true); }} />
          </div>
          <div className="campo">
            <span className="etiqueta">Duración</span>
            <p style={{ paddingTop: 8 }} data-testid="duracion-turno">
              {duracion > 0 ? formatearDuracion(duracion) : "—"}
              {duracion > 0 && Number(descanso) > 0 && Number(descanso) < duracion ? <span className="suave"> ({formatearDuracion(duracion - Number(descanso))} de trabajo)</span> : null}
            </p>
          </div>
        </div>
        {cruzaMedianoche ? <p className="ayuda">Termina al día siguiente.</p> : null}
        <div className="campo">
          <label htmlFor="t-proyecto">Proyecto o cliente</label>
          <select id="t-proyecto" value={proyectoId} onChange={(e) => setProyectoId(e.target.value)}>
            <option value="">Sin proyecto</option>
            {proyectos.filter((p) => p.activo || p.id === proyectoId).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="t-nota">Nota para quien lo hace</label>
          <textarea id="t-nota" maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="t-tareas">Tareas del turno (una por línea)</label>
          <textarea id="t-tareas" rows={4} value={tareas} onChange={(e) => setTareas(e.target.value)} placeholder={"Revisar instalaciones\nRiego interno\nCierre y registro"} />
          <span className="ayuda">La persona las marca en su app a medida que las hace.</span>
        </div>
        {alertas.length > 0 ? (
          <div className={css.alertas} role="status" data-testid="alertas-turno">
            <strong>Avisos de Estatuto y de convenio</strong>
            <ul className={css.alertasLista}>{alertas.map((a, i) => <li key={`${a.regla}-${i}`}>{a.texto}</li>)}</ul>
            <span className="pequeno suave">Son orientativos: puedes guardar el turno igualmente.</span>
          </div>
        ) : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie">
          {onBorrar ? <button type="button" className="btn btn-peligro" onClick={() => void borrar()} disabled={guardando}>Eliminar turno</button> : null}
          <div className="espacio" />
          <button type="button" className="btn" onClick={onCerrar} disabled={guardando}>Cancelar</button>
          <button type="submit" className="btn btn-primario" disabled={guardando}>{celda ? "Guardar cambios" : "Crear turno"}</button>
        </div>
      </form>
    </Dialogo>
  );
}
