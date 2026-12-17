"use client";

import { useState, type FormEvent } from "react";
import Aviso from "../ui/Aviso";
import Dialogo from "../ui/Dialogo";
import { llamar } from "@/lib/api";
import { useSesionLista } from "@/lib/sesion";
import { diaMes } from "@/lib/tiempo";
import type { Trabajador } from "@/lib/tipos";
import type { PlantillaSemana, ResultadoSembrado } from "@/planificacion/tipos";
import { textoMotivoSembrado } from "./DialogoCopiarSemana";
import css from "./planificacion.module.css";

/** Aplica una plantilla de semana al borrador (a unas personas o como turnos sin asignar) o guarda la semana como plantilla. */
export default function DialogoPlantillas({ sedeId, desde, cuadranteId, plantillas, trabajadores, onHecho, onCerrar }: {
  sedeId: string; desde: string; cuadranteId: string | null; plantillas: PlantillaSemana[]; trabajadores: Trabajador[];
  onHecho: (texto: string) => Promise<void>; onCerrar: () => void;
}) {
  const { cliente } = useSesionLista();
  const activas = plantillas.filter((p) => p.activo);
  const [plantilla, setPlantilla] = useState(activas[0]?.id ?? "");
  const [personas, setPersonas] = useState<string[]>([]);
  const [modo, setModo] = useState<"anadir" | "reemplazar">("anadir");
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState("");
  const [res, setRes] = useState<ResultadoSembrado | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const nom = (ref: string | null) => (ref ? trabajadores.find((t) => t.worker_ref === ref)?.nombre ?? `Persona ${ref.slice(0, 4)}` : "Turno abierto");

  async function aplicar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError("");
    try {
      const r = await llamar<ResultadoSembrado>(cliente, "aplicar_plantilla_semana", { p_sede: sedeId, p_lunes: desde, p_plantilla: plantilla, p_personas: personas, p_modo: modo });
      setRes(r);
      await onHecho(`Plantilla aplicada: ${r.creados} turnos creados${r.omitidos.length ? `, ${r.omitidos.length} omitidos` : ""}.`);
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }

  async function guardar() {
    if (!cuadranteId || !nombre.trim()) return;
    setOcupado(true);
    setError("");
    try {
      await llamar(cliente, "guardar_semana_como_plantilla", { p_cuadrante: cuadranteId, p_nombre: nombre.trim() });
      setNombre("");
      await onHecho(`Plantilla «${nombre.trim()}» guardada con los turnos de esta semana.`);
      onCerrar();
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }

  return (
    <Dialogo titulo="Plantillas de semana" onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={aplicar}>
        <h3>Aplicar una plantilla a esta semana</h3>
        {activas.length === 0 ? <Aviso tipo="info">Todavía no hay plantillas de semana. Guarda esta semana como plantilla o créalas en «Plantillas y rotaciones».</Aviso> : (
          <>
            <div className="campo">
              <label htmlFor="pl-plantilla">Plantilla</label>
              <select id="pl-plantilla" value={plantilla} onChange={(e) => setPlantilla(e.target.value)}>
                {activas.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.n_turnos} turnos)</option>)}
              </select>
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
              <legend className="etiqueta">Para quién (sin marcar a nadie se crean turnos sin asignar)</legend>
              <div className={css.seleccion}>
                {trabajadores.filter((t) => t.estado !== "baja").map((t) => (
                  <label key={t.worker_ref}><input type="checkbox" checked={personas.includes(t.worker_ref)} onChange={() => setPersonas((p) => p.includes(t.worker_ref) ? p.filter((x) => x !== t.worker_ref) : [...p, t.worker_ref])} /> {t.nombre ?? `Persona ${t.worker_ref.slice(0, 4)}`}</label>
                ))}
              </div>
            </fieldset>
            <div className="campo">
              <label htmlFor="pl-modo">Si esas personas ya tienen turnos</label>
              <select id="pl-modo" value={modo} onChange={(e) => setModo(e.target.value as typeof modo)}>
                <option value="anadir">Añadir sin repetir lo que ya existe</option>
                <option value="reemplazar">Reemplazar sus turnos del borrador</option>
              </select>
            </div>
            <div><button type="submit" className="btn btn-primario" disabled={ocupado || !plantilla}>Aplicar plantilla</button></div>
          </>
        )}
        {res ? (
          <div className="pila-s" data-testid="resultado-plantilla">
            <Aviso tipo="ok" rol="status">{res.creados} turnos creados.</Aviso>
            {res.omitidos.length > 0 ? <ul style={{ margin: 0, paddingLeft: 18 }}>{res.omitidos.slice(0, 10).map((o, i) => <li key={i}>{nom(o.worker_ref)}, {diaMes(o.dia)}: {textoMotivoSembrado(o.motivo)}</li>)}</ul> : null}
          </div>
        ) : null}
      </form>
      <hr style={{ border: 0, borderTop: "1.5px solid var(--linea)", width: "100%" }} />
      <div className="pila-s">
        <h3>Guardar esta semana como plantilla</h3>
        <p className="ayuda">Los turnos iguales de varias personas se funden en uno con varias plazas. Las personas no se guardan.</p>
        <div className="fila-envuelta">
          <div className="campo" style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="pl-nombre">Nombre de la plantilla</label>
            <input id="pl-nombre" value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} placeholder="Semana de verano" />
          </div>
          <button className="btn" type="button" onClick={() => void guardar()} disabled={ocupado || !cuadranteId || !nombre.trim()}>Guardar plantilla</button>
        </div>
        {!cuadranteId ? <p className="ayuda">Esta semana todavía no tiene turnos.</p> : null}
      </div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button></div>
    </Dialogo>
  );
}
