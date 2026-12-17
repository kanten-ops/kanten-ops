"use client";

// Calendario de rondas: programaciones (cada N minutos o a horas fijas, días de la semana, a una persona, un puesto o el turno)
// y las rondas generadas. Se puede crear una ronda puntual, reasignar, dar prórroga o cancelar.
import { useCallback, useMemo, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { IcoMas } from "@/componentes/Iconos";
import { leer, llamar } from "@/lib/api";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { uuidV4 } from "@/cola/identificadores";
import { fechaCorta, hora } from "@/activos/formato";
import { CLASE_ESTADO, DIAS_SEMANA, ROTULO_ESTADO } from "@/rondas/textos";
import type { EstadoRonda, Programacion, Ruta } from "@/rondas/tipos";
import { MarcoRondas, usePermisosRondas } from "./comun";

interface RondaFila { id: string; sede_id: string; ruta_id: string; programacion_id: string | null; nombre: string; inicio_previsto: string; fin_previsto: string; prorroga_min: number; worker_ref: string | null;
  sin_asignar: boolean; estado: EstadoRonda; iniciada_en: string | null; cerrada_en: string | null; puntos_total: number; puntos_leidos: number }

const hoy = () => new Date().toISOString().slice(0, 10);
const mas = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

export default function ConsolaCalendario() {
  const { cliente } = useSesionLista();
  const p = usePermisosRondas();
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [progs, setProgs] = useState<Programacion[]>([]);
  const [rondas, setRondas] = useState<RondaFila[] | null>(null);
  const [desde, setDesde] = useState(mas(-1));
  const [hasta, setHasta] = useState(mas(3));
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [dlg, setDlg] = useState<null | "programacion" | "puntual" | { gestionar: RondaFila }>(null);

  const recargar = useCallback(async () => {
    if (!p.sedeId) return;
    try {
      const [r, pr, ro] = await Promise.all([
        leer<Ruta>(cliente.from("ron_rutas").select("*").eq("sede_id", p.sedeId).order("nombre")),
        leer<Programacion>(cliente.from("ron_programaciones").select("*").eq("sede_id", p.sedeId).order("nombre")),
        leer<RondaFila>(cliente.from("ron_rondas").select("*").eq("sede_id", p.sedeId).gte("inicio_previsto", `${desde}T00:00:00`).lt("inicio_previsto", `${hasta}T23:59:59`).order("inicio_previsto").limit(500)),
      ]);
      setRutas(r); setProgs(pr); setRondas(ro); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, [cliente, p.sedeId, desde, hasta]);
  useCargaDiferida(recargar);

  const nombreRuta = (id: string) => rutas.find((r) => r.id === id)?.nombre ?? "—";
  const nombreTrab = (ref: string | null) => p.trabajadores.find((t) => t.worker_ref === ref)?.nombre ?? (ref ? "Asignada" : "");
  const porDia = useMemo(() => {
    const m = new Map<string, RondaFila[]>();
    for (const r of rondas ?? []) { const d = r.inicio_previsto.slice(0, 10); m.set(d, [...(m.get(d) ?? []), r]); }
    return [...m.entries()];
  }, [rondas]);

  async function generar() {
    try { const n = await llamar<number>(cliente, "ron_generar", { p_hasta: mas(14) }); setAviso(`Se crearon ${n} rondas nuevas hasta ${fechaCorta(mas(14))}.`); await recargar(); } catch (e) { setError((e as Error).message); }
  }
  async function alternar(x: Programacion) {
    try { await llamar(cliente, "ron_guardar_programacion", { p_id: x.id, p_ruta: x.ruta_id, p_nombre: x.nombre, p_modo: x.modo, p_cada_min: x.cada_min, p_hora_inicio: x.hora_inicio, p_hora_fin: x.hora_fin,
      p_horas: x.horas, p_dias: x.dias, p_duracion_min: x.duracion_min, p_tol_inicio: x.tolerancia_inicio_min, p_tol_fin: x.tolerancia_fin_min, p_asignacion: x.asignacion, p_worker: x.worker_ref, p_puesto: x.puesto_id,
      p_desde: x.desde, p_hasta: x.hasta, p_activa: !x.activa }); await recargar(); } catch (e) { setError((e as Error).message); }
  }
  const textoFrecuencia = (x: Programacion) => (x.modo === "cada_n_min" ? `Cada ${x.cada_min! % 60 === 0 ? `${x.cada_min! / 60} h` : `${x.cada_min} min`} de ${x.hora_inicio?.slice(0, 5)} a ${x.hora_fin?.slice(0, 5)}` : `A las ${x.horas.map((h) => h.slice(0, 5)).join(", ")}`)
    + (x.dias.length === 7 ? ", todos los días" : `, ${x.dias.map((d) => DIAS_SEMANA[d - 1]).join(" ")}`);
  const textoAsignacion = (x: Programacion) => (x.asignacion === "persona" ? nombreTrab(x.worker_ref) : x.asignacion === "puesto" ? `Puesto ${p.puestos.find((q) => q.id === x.puesto_id)?.nombre ?? ""}` : x.asignacion === "turno" ? "Quien tenga turno" : "Abierta");

  return (
    <MarcoRondas activa="/consola/rondas/calendario" titulo="Calendario de rondas" testid="consola-calendario" acciones={p.operador && p.sedeId ? <>
      <button className="btn" onClick={() => void generar()} data-testid="generar-rondas">Generar próximas rondas</button>
      <button className="btn" onClick={() => setDlg("puntual")} data-testid="ronda-puntual">Ronda puntual</button>
      {p.puedeEditar ? <button className="btn btn-primario" onClick={() => setDlg("programacion")} data-testid="nueva-programacion"><IcoMas width={16} height={16} /> Programación</button> : null}
    </> : null}>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {!p.sedeId ? <div className="vacio">Elige una sede en la barra superior.</div> : (
        <>
          <section className="pila-s" aria-label="Programaciones">
            <h2 style={{ margin: 0, fontSize: 17 }}>Programaciones</h2>
            {progs.length === 0 ? <div className="vacio">No hay rondas programadas. Crea una programación con una ruta, su frecuencia y a quién se asigna.</div> : (
              <table className="tabla" data-testid="tabla-programaciones"><thead><tr><th>Nombre</th><th>Ruta</th><th>Frecuencia</th><th>Asignada a</th><th>Estado</th>{p.puedeEditar ? <th /> : null}</tr></thead>
                <tbody>{progs.map((x) => (
                  <tr key={x.id}><td>{x.nombre}</td><td>{nombreRuta(x.ruta_id)}</td><td>{textoFrecuencia(x)}</td><td>{textoAsignacion(x)}</td>
                    <td>{x.activa ? <span className="insignia">Activa</span> : <span className="insignia neutra">Pausada</span>}</td>
                    {p.puedeEditar ? <td><button className="btn btn-s" onClick={() => void alternar(x)}>{x.activa ? "Pausar" : "Reanudar"}</button></td> : null}</tr>))}
                </tbody></table>
            )}
          </section>
          <section className="pila-s" aria-label="Rondas generadas">
            <div className="fila-envuelta" style={{ alignItems: "flex-end" }}>
              <h2 style={{ margin: 0, fontSize: 17 }}>Rondas</h2><div className="espacio" />
              <div className="campo"><label htmlFor="ca-desde">Desde</label><input id="ca-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
              <div className="campo"><label htmlFor="ca-hasta">Hasta</label><input id="ca-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
            </div>
            {rondas === null ? <p role="status" className="suave">Cargando…</p> : porDia.length === 0 ? <div className="vacio">No hay rondas en este periodo.</div> : porDia.map(([dia, lista]) => (
              <div key={dia} className="tarjeta pila-s" data-testid="dia-rondas">
                <strong>{fechaCorta(`${dia}T12:00:00Z`)}</strong>
                <table className="tabla"><thead><tr><th>Hora</th><th>Ronda</th><th>Persona</th><th>Estado</th><th>Puntos</th><th /></tr></thead>
                  <tbody>{lista.map((r) => (
                    <tr key={r.id} data-testid="fila-ronda-calendario">
                      <td>{hora(r.inicio_previsto)}–{hora(r.fin_previsto)}</td><td>{r.nombre}</td>
                      <td>{nombreTrab(r.worker_ref) || <span className="insignia aviso">Sin asignar</span>}</td>
                      <td><span className={`insignia ${CLASE_ESTADO(r.estado)}`}>{ROTULO_ESTADO[r.estado]}</span></td><td>{r.puntos_leidos}/{r.puntos_total}</td>
                      <td>{p.operador && (r.estado === "programada" || r.estado === "en_curso") ? <button className="btn btn-s" onClick={() => setDlg({ gestionar: r })}>Gestionar</button> : null}</td>
                    </tr>))}
                  </tbody></table>
              </div>))}
          </section>
        </>
      )}
      {dlg === "programacion" ? <FormProgramacion rutas={rutas.filter((r) => r.activa)} onCerrar={() => setDlg(null)} onHecho={async (n) => { setDlg(null); setAviso(`Programación guardada: ${n} rondas generadas.`); await recargar(); }} /> : null}
      {dlg === "puntual" ? <FormPuntual rutas={rutas.filter((r) => r.activa)} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await recargar(); }} /> : null}
      {dlg && typeof dlg === "object" ? <Gestionar ronda={dlg.gestionar} onCerrar={() => setDlg(null)} onHecho={async () => { setDlg(null); await recargar(); }} /> : null}
    </MarcoRondas>
  );
}

function FormProgramacion({ rutas, onCerrar, onHecho }: { rutas: Ruta[]; onCerrar: () => void; onHecho: (n: number) => Promise<void> }) {
  const { cliente } = useSesionLista();
  const p = usePermisosRondas();
  const [f, setF] = useState({ ruta: rutas[0]?.id ?? "", nombre: "", modo: "cada_n_min", cada: "120", ini: "20:00", fin: "06:00", horas: "22:00, 02:00", dias: [1, 2, 3, 4, 5, 6, 7], dur: "60",
    tolIni: "", tolFin: "", asignacion: "turno", worker: "", puesto: "", desde: hoy(), hasta: "" });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    const horas = f.horas.split(/[,\s]+/).map((h) => h.trim()).filter(Boolean);
    try {
      const r = await llamar<{ generadas: number }>(cliente, "ron_guardar_programacion", { p_id: uuidV4(), p_ruta: f.ruta, p_nombre: f.nombre, p_modo: f.modo, p_cada_min: f.modo === "cada_n_min" ? Number(f.cada) : null,
        p_hora_inicio: f.modo === "cada_n_min" ? f.ini : null, p_hora_fin: f.modo === "cada_n_min" ? f.fin : null, p_horas: f.modo === "horas_fijas" ? horas : [], p_dias: f.dias, p_duracion_min: Number(f.dur),
        p_tol_inicio: f.tolIni === "" ? null : Number(f.tolIni), p_tol_fin: f.tolFin === "" ? null : Number(f.tolFin), p_asignacion: f.asignacion, p_worker: f.asignacion === "persona" ? f.worker || null : null,
        p_puesto: f.asignacion === "puesto" ? f.puesto || null : null, p_desde: f.desde, p_hasta: f.hasta || null, p_activa: true });
      await onHecho(r.generadas);
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Programación de rondas" onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={guardar} data-testid="form-programacion">
        {rutas.length === 0 ? <Aviso tipo="aviso">Necesitas una ruta activa en esta sede.</Aviso> : null}
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pg-ruta">Ruta</label><select id="pg-ruta" value={f.ruta} onChange={(e) => setF({ ...f, ruta: e.target.value })}>{rutas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></div>
          <div className="campo"><label htmlFor="pg-nombre">Nombre</label><input id="pg-nombre" required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pg-modo">Frecuencia</label><select id="pg-modo" value={f.modo} onChange={(e) => setF({ ...f, modo: e.target.value })}><option value="cada_n_min">Cada cierto tiempo, dentro de una franja</option><option value="horas_fijas">A horas fijas</option></select></div>
          <div className="campo"><label htmlFor="pg-dur">Duración de cada ronda (min)</label><input id="pg-dur" type="number" min={5} max={1440} value={f.dur} onChange={(e) => setF({ ...f, dur: e.target.value })} /></div>
        </div>
        {f.modo === "cada_n_min" ? (
          <div className="cuadricula-2">
            <div className="campo"><label htmlFor="pg-cada">Cada cuántos minutos</label><input id="pg-cada" type="number" min={5} max={1440} value={f.cada} onChange={(e) => setF({ ...f, cada: e.target.value })} /></div>
            <div />
            <div className="campo"><label htmlFor="pg-ini">Franja: desde</label><input id="pg-ini" type="time" value={f.ini} onChange={(e) => setF({ ...f, ini: e.target.value })} /></div>
            <div className="campo"><label htmlFor="pg-fin">Franja: hasta</label><input id="pg-fin" type="time" value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} /></div>
          </div>
        ) : <div className="campo"><label htmlFor="pg-horas">Horas (separadas por comas, formato 22:00)</label><input id="pg-horas" value={f.horas} onChange={(e) => setF({ ...f, horas: e.target.value })} /></div>}
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="etiqueta">Días de la semana</legend>
          <div className="fila-envuelta">{DIAS_SEMANA.map((d, i) => <label key={d} className="fila"><input type="checkbox" checked={f.dias.includes(i + 1)} onChange={(e) => setF({ ...f, dias: e.target.checked ? [...f.dias, i + 1].sort() : f.dias.filter((x) => x !== i + 1) })} /> {d}</label>)}</div></fieldset>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pg-asig">Se asigna a</label><select id="pg-asig" value={f.asignacion} onChange={(e) => setF({ ...f, asignacion: e.target.value })}><option value="turno">Quien tenga turno en la sede</option><option value="puesto">Quien tenga turno en un puesto</option><option value="persona">Una persona</option><option value="abierta">Abierta (quien la coja)</option></select></div>
          {f.asignacion === "persona" ? <div className="campo"><label htmlFor="pg-trab">Persona</label><select id="pg-trab" value={f.worker} onChange={(e) => setF({ ...f, worker: e.target.value })}><option value="">Elige…</option>{p.trabajadores.filter((t) => t.estado !== "baja" && t.sede_id === p.sedeId).map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? "Trabajador"}</option>)}</select></div> : null}
          {f.asignacion === "puesto" ? <div className="campo"><label htmlFor="pg-puesto">Puesto</label><select id="pg-puesto" value={f.puesto} onChange={(e) => setF({ ...f, puesto: e.target.value })}><option value="">Elige…</option>{p.puestos.filter((x) => x.activo).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></div> : null}
          <div className="campo"><label htmlFor="pg-ti">Tolerancia para empezar (min, vacío = la de la empresa)</label><input id="pg-ti" type="number" min={0} max={240} value={f.tolIni} onChange={(e) => setF({ ...f, tolIni: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pg-tf">Tolerancia al terminar (min)</label><input id="pg-tf" type="number" min={0} max={240} value={f.tolFin} onChange={(e) => setF({ ...f, tolFin: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pg-desde">Desde</label><input id="pg-desde" type="date" required value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pg-hasta">Hasta (opcional)</label><input id="pg-hasta" type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></div>
        </div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="guardar-programacion">Guardar y generar</button></div>
      </form>
    </Dialogo>
  );
}

function FormPuntual({ rutas, onCerrar, onHecho }: { rutas: Ruta[]; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const p = usePermisosRondas();
  const ahora = new Date();
  const [f, setF] = useState({ ruta: rutas[0]?.id ?? "", fecha: hoy(), hora: `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`, dur: "60", worker: "" });
  const [error, setError] = useState("");
  async function guardar(e: FormEvent) {
    e.preventDefault(); setError("");
    try {
      await llamar(cliente, "ron_ronda_puntual", { p_id: uuidV4(), p_ruta: f.ruta, p_inicio: new Date(`${f.fecha}T${f.hora}:00`).toISOString(), p_duracion_min: Number(f.dur), p_worker: f.worker || null });
      await onHecho();
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo="Ronda puntual" onCerrar={onCerrar}>
      <form className="pila" onSubmit={guardar} data-testid="form-puntual">
        <div className="campo"><label htmlFor="pu-ruta">Ruta</label><select id="pu-ruta" value={f.ruta} onChange={(e) => setF({ ...f, ruta: e.target.value })}>{rutas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></div>
        <div className="cuadricula-2">
          <div className="campo"><label htmlFor="pu-fecha">Fecha</label><input id="pu-fecha" type="date" required value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pu-hora">Hora de inicio</label><input id="pu-hora" type="time" required value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pu-dur">Duración (min)</label><input id="pu-dur" type="number" min={5} max={1440} value={f.dur} onChange={(e) => setF({ ...f, dur: e.target.value })} /></div>
          <div className="campo"><label htmlFor="pu-trab">Persona</label><select id="pu-trab" value={f.worker} onChange={(e) => setF({ ...f, worker: e.target.value })}><option value="">Sin asignar</option>{p.trabajadores.filter((t) => t.estado !== "baja" && t.sede_id === p.sedeId).map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? "Trabajador"}</option>)}</select></div>
        </div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="crear-puntual">Crear ronda</button></div>
      </form>
    </Dialogo>
  );
}

function Gestionar({ ronda, onCerrar, onHecho }: { ronda: RondaFila; onCerrar: () => void; onHecho: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const p = usePermisosRondas();
  const [worker, setWorker] = useState(ronda.worker_ref ?? "");
  const [min, setMin] = useState("15");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  async function hacer(fn: string, args: Record<string, unknown>) { setError(""); try { await llamar(cliente, fn, args); await onHecho(); } catch (e) { setError((e as Error).message); } }
  return (
    <Dialogo titulo={`${ronda.nombre} · ${hora(ronda.inicio_previsto)}`} onCerrar={onCerrar}>
      <div className="pila" data-testid="gestionar-ronda">
        {ronda.estado === "programada" ? (
          <div className="fila-envuelta" style={{ alignItems: "flex-end" }}>
            <div className="campo"><label htmlFor="ge-trab">Reasignar a</label><select id="ge-trab" value={worker} onChange={(e) => setWorker(e.target.value)}><option value="">Sin asignar</option>{p.trabajadores.filter((t) => t.estado !== "baja" && t.sede_id === ronda.sede_id).map((t) => <option key={t.worker_ref} value={t.worker_ref}>{t.nombre ?? "Trabajador"}</option>)}</select></div>
            <button className="btn" onClick={() => void hacer("ron_asignar", { p_ronda: ronda.id, p_worker: worker || null })}>Reasignar</button>
          </div>
        ) : null}
        <div className="fila-envuelta" style={{ alignItems: "flex-end" }}>
          <div className="campo"><label htmlFor="ge-min">Dar prórroga (minutos)</label><input id="ge-min" type="number" min={1} max={240} value={min} onChange={(e) => setMin(e.target.value)} /></div>
          <button className="btn" onClick={() => void hacer("ron_prorroga", { p_ronda: ronda.id, p_minutos: Number(min), p_motivo: motivo || "Prórroga del supervisor" })}>Dar prórroga</button>
        </div>
        <div className="campo"><label htmlFor="ge-motivo">Motivo (obligatorio para cancelar)</label><input id="ge-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} data-testid="motivo-cancelar" /></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button><button className="btn btn-peligro" disabled={!motivo.trim()} onClick={() => void hacer("ron_cancelar", { p_ronda: ronda.id, p_motivo: motivo })} data-testid="cancelar-ronda">Cancelar la ronda</button></div>
      </div>
    </Dialogo>
  );
}
