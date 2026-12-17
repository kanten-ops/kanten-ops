"use client";

import { useCallback, useState, type FormEvent } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import { IcoBorrar, IcoMas } from "@/componentes/Iconos";
import css from "@/componentes/planificacion/planificacion.module.css";
import { leer, llamar } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useCargaDiferida } from "@/lib/efectos";
import { useSesionLista } from "@/lib/sesion";
import { diaMes, lunesDe, fechaLocal } from "@/lib/tiempo";
import type { PasoVistaPrevia, PlantillaSemana, PlantillaSemanaTurno, PlantillaTurno, Proyecto, Rotacion, RotacionAsignado, RotacionPaso, ResultadoSembrado } from "@/planificacion/tipos";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
type Pestana = "turnos" | "semanas" | "rotaciones" | "proyectos";

export default function Plantillas() {
  const { perfil, cliente } = useSesionLista();
  const datos = useDatosConsola();
  const [pestana, setPestana] = useState<Pestana>("semanas");
  const [turnos, setTurnos] = useState<PlantillaTurno[]>([]);
  const [semanas, setSemanas] = useState<PlantillaSemana[]>([]);
  const [entradas, setEntradas] = useState<PlantillaSemanaTurno[]>([]);
  const [rotaciones, setRotaciones] = useState<Rotacion[]>([]);
  const [pasos, setPasos] = useState<RotacionPaso[]>([]);
  const [asignados, setAsignados] = useState<RotacionAsignado[]>([]);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [cargado, setCargado] = useState(false);
  const [edit, setEdit] = useState<{ tipo: Pestana | "generar"; id: string | null } | null>(null);

  const moduloActivo = perfil.modulos.includes("cuadrantes");
  const puede = moduloActivo && datos.puedeGestionar;

  const cargar = useCallback(async () => {
    try {
      const [t, s, e, r, p, a, y] = await Promise.all([
        leer<PlantillaTurno>(cliente.from("plantillas_turno").select("*").order("nombre")),
        leer<PlantillaSemana>(cliente.from("plantillas_semana").select("*").order("nombre")),
        leer<PlantillaSemanaTurno>(cliente.from("plantilla_semana_turnos").select("*").order("dia_semana").order("hora_inicio")),
        leer<Rotacion>(cliente.from("rotaciones").select("*").order("nombre")),
        leer<RotacionPaso>(cliente.from("rotacion_pasos").select("*").order("orden")),
        leer<RotacionAsignado>(cliente.from("rotacion_asignados").select("*")),
        leer<Proyecto>(cliente.from("proyectos").select("*").order("nombre")),
      ]);
      setTurnos(t); setSemanas(s); setEntradas(e); setRotaciones(r); setPasos(p); setAsignados(a); setProyectos(y);
      setCargado(true);
      setError("");
    } catch (x) { setError((x as Error).message); setCargado(true); }
  }, [cliente]);
  useCargaDiferida(cargar);

  const nombreTrab = (ref: string) => datos.trabajadores.find((t) => t.worker_ref === ref)?.nombre ?? `Persona ${ref.slice(0, 4)}`;
  const puesto = (id: string | null) => datos.puestos.find((p) => p.id === id)?.nombre ?? "Sin puesto";
  const sede = datos.sedes.find((s) => s.id === datos.sedeId);

  async function hecho(texto: string) { setAviso(texto); setEdit(null); await cargar(); }

  return (
    <>
      <div className="cabecera-pagina"><h1>Plantillas y rotaciones</h1><div className="espacio" /></div>
      {!moduloActivo ? <Aviso tipo="info">El módulo de cuadrantes no está contratado: se pueden consultar las plantillas, no cambiarlas.</Aviso> : null}
      {aviso ? <Aviso tipo="ok" rol="status">{aviso}</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div role="tablist" aria-label="Plantillas" className={css.pestanas}>
        {([["semanas", "Plantillas de semana"], ["turnos", "Plantillas de turno"], ["rotaciones", "Rotaciones"], ["proyectos", "Proyectos"]] as const).map(([k, t]) => (
          <button key={k} role="tab" aria-selected={pestana === k} className={`btn${pestana === k ? " btn-primario" : ""}`} onClick={() => setPestana(k)}>{t}</button>
        ))}
      </div>
      {!cargado ? <p role="status" className="suave">Cargando…</p> : null}

      {cargado && pestana === "semanas" ? (
        <section className={css.panel} aria-label="Plantillas de semana">
          <div className="fila"><p className="suave">Una semana tipo: los turnos de cada día con su puesto, descanso, proyecto y tareas. Se aplica a una persona, a varias o a turnos sin asignar.</p><div className="espacio" />
            {puede ? <button className="btn btn-primario" style={{ whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => setEdit({ tipo: "semanas", id: null })}><IcoMas width={16} height={16} /> Nueva plantilla de semana</button> : null}</div>
          {semanas.length === 0 ? <div className="vacio">No hay plantillas de semana.</div> : (
            <table className="tabla" data-testid="tabla-semanas">
              <thead><tr><th>Nombre</th><th>Turnos</th><th>Resumen</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>{semanas.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.nombre}</strong>{!s.activo ? <> <span className="insignia neutra">Archivada</span></> : null}<div className="pequeno suave">{s.descripcion}</div></td>
                  <td>{s.n_turnos}</td>
                  <td className="pequeno">{[...new Set(entradas.filter((e) => e.plantilla_id === s.id).map((e) => DIAS[e.dia_semana]!.slice(0, 3)))].join(", ") || "—"}</td>
                  <td>{puede ? <button className="btn btn-s" onClick={() => setEdit({ tipo: "semanas", id: s.id })}>Editar</button> : null}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>
      ) : null}

      {cargado && pestana === "turnos" ? (
        <section className={css.panel} aria-label="Plantillas de turno">
          <div className="fila"><p className="suave">Un turno reutilizable: se elige al crear un turno en la rejilla y rellena horario, puesto, descanso, proyecto y tareas.</p><div className="espacio" />
            {puede ? <button className="btn btn-primario" style={{ whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => setEdit({ tipo: "turnos", id: null })}><IcoMas width={16} height={16} /> Nueva plantilla de turno</button> : null}</div>
          {turnos.length === 0 ? <div className="vacio">No hay plantillas de turno.</div> : (
            <table className="tabla" data-testid="tabla-turnos">
              <thead><tr><th>Nombre</th><th>Horario</th><th>Puesto</th><th>Tareas</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>{turnos.map((t) => (
                <tr key={t.id}><td><strong>{t.nombre}</strong>{!t.activo ? <> <span className="insignia neutra">Archivada</span></> : null}</td>
                  <td>{t.hora_inicio.slice(0, 5)}–{t.hora_fin.slice(0, 5)} · {t.descanso_min} min de descanso</td><td>{puesto(t.puesto_id)}</td><td>{t.tareas.length}</td>
                  <td>{puede ? <button className="btn btn-s" onClick={() => setEdit({ tipo: "turnos", id: t.id })}>Editar</button> : null}</td></tr>
              ))}</tbody>
            </table>
          )}
        </section>
      ) : null}

      {cargado && pestana === "rotaciones" ? (
        <section className={css.panel} aria-label="Rotaciones">
          <div className="fila"><p className="suave">Un ciclo de varias semanas que se repite por persona o por equipo. Cada persona puede ir desfasada unos pasos para rotar por zonas o turnos sin coincidir.</p><div className="espacio" />
            {puede ? <button className="btn btn-primario" style={{ whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => setEdit({ tipo: "rotaciones", id: null })}><IcoMas width={16} height={16} /> Nueva rotación</button> : null}</div>
          {rotaciones.length === 0 ? <div className="vacio">No hay rotaciones.</div> : (
            <table className="tabla" data-testid="tabla-rotaciones">
              <thead><tr><th>Nombre</th><th>Sede</th><th>Ciclo</th><th>Personas</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>{rotaciones.map((r) => (
                <tr key={r.id}><td><strong>{r.nombre}</strong>{!r.activo ? <> <span className="insignia neutra">Archivada</span></> : null}<div className="pequeno suave">Desde el {diaMes(r.ancla)}</div></td>
                  <td>{datos.sedes.find((s) => s.id === r.sede_id)?.nombre}</td>
                  <td>{pasos.filter((p) => p.rotacion_id === r.id).map((p) => semanas.find((s) => s.id === p.plantilla_id)?.nombre ?? "?").join(" → ")}</td>
                  <td className="pequeno">{asignados.filter((a) => a.rotacion_id === r.id).map((a) => `${nombreTrab(a.worker_ref)} (+${a.desfase})`).join(", ")}</td>
                  <td className="fila-envuelta">{puede ? <><button className="btn btn-s btn-primario" onClick={() => setEdit({ tipo: "generar", id: r.id })}>Generar</button><button className="btn btn-s" onClick={() => setEdit({ tipo: "rotaciones", id: r.id })}>Editar</button></> : null}</td></tr>
              ))}</tbody>
            </table>
          )}
        </section>
      ) : null}

      {cargado && pestana === "proyectos" ? (
        <section className={css.panel} aria-label="Proyectos">
          <div className="fila"><p className="suave">Proyectos o clientes a los que se imputa un turno. La persona los ve en el detalle de su turno.</p><div className="espacio" />
            {puede ? <button className="btn btn-primario" style={{ whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => setEdit({ tipo: "proyectos", id: null })}><IcoMas width={16} height={16} /> Nuevo proyecto</button> : null}</div>
          {proyectos.length === 0 ? <div className="vacio">No hay proyectos.</div> : (
            <table className="tabla" data-testid="tabla-proyectos">
              <thead><tr><th>Proyecto</th><th>Cliente</th><th>Lugar</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
              <tbody>{proyectos.map((p) => (
                <tr key={p.id}><td><span className="muestra-color" style={{ background: p.color }} />{p.nombre}{!p.activo ? <> <span className="insignia neutra">Archivado</span></> : null}</td><td>{p.cliente ?? "—"}</td><td>{p.lugar ?? "—"}</td>
                  <td>{puede ? <button className="btn btn-s" onClick={() => setEdit({ tipo: "proyectos", id: p.id })}>Editar</button> : null}</td></tr>
              ))}</tbody>
            </table>
          )}
        </section>
      ) : null}

      {edit?.tipo === "proyectos" ? <FormProyecto proyecto={proyectos.find((p) => p.id === edit.id) ?? null} onHecho={hecho} onCerrar={() => setEdit(null)} /> : null}
      {edit?.tipo === "turnos" ? <FormPlantillaTurno plantilla={turnos.find((p) => p.id === edit.id) ?? null} proyectos={proyectos} onHecho={hecho} onCerrar={() => setEdit(null)} /> : null}
      {edit?.tipo === "semanas" ? <FormPlantillaSemana plantilla={semanas.find((p) => p.id === edit.id) ?? null} entradas={entradas.filter((e) => e.plantilla_id === edit.id)} proyectos={proyectos} onHecho={hecho} onCerrar={() => setEdit(null)} /> : null}
      {edit?.tipo === "rotaciones" ? <FormRotacion rotacion={rotaciones.find((p) => p.id === edit.id) ?? null} pasos={pasos.filter((p) => p.rotacion_id === edit.id)} asignados={asignados.filter((a) => a.rotacion_id === edit.id)} semanas={semanas} sedeId={datos.sedeId} onHecho={hecho} onCerrar={() => setEdit(null)} /> : null}
      {edit?.tipo === "generar" ? <DialogoGenerar rotacion={rotaciones.find((p) => p.id === edit.id)!} onHecho={hecho} onCerrar={() => setEdit(null)} /> : null}
      {sede ? null : null}
    </>
  );
}

function FormProyecto({ proyecto, onHecho, onCerrar }: { proyecto: Proyecto | null; onHecho: (t: string) => Promise<void>; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const [nombre, setNombre] = useState(proyecto?.nombre ?? "");
  const [clienteTxt, setClienteTxt] = useState(proyecto?.cliente ?? "");
  const [lugar, setLugar] = useState(proyecto?.lugar ?? "");
  const [color, setColor] = useState(proyecto?.color ?? "#2455B8");
  const [activo, setActivo] = useState(proyecto?.activo ?? true);
  const [error, setError] = useState("");
  async function enviar(e: FormEvent) {
    e.preventDefault();
    try { await llamar(cliente, "guardar_proyecto", { p_id: proyecto?.id ?? null, p_nombre: nombre, p_cliente: clienteTxt, p_lugar: lugar, p_color: color, p_activo: activo }); await onHecho(`Proyecto «${nombre}» guardado.`); }
    catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={proyecto ? "Editar proyecto" : "Nuevo proyecto"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <div className="campo"><label htmlFor="py-n">Nombre</label><input id="py-n" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
        <div className="campo"><label htmlFor="py-c">Cliente</label><input id="py-c" maxLength={120} value={clienteTxt} onChange={(e) => setClienteTxt(e.target.value)} /></div>
        <div className="campo"><label htmlFor="py-l">Lugar</label><input id="py-l" maxLength={200} value={lugar} onChange={(e) => setLugar(e.target.value)} /></div>
        <div className="cuadricula-2"><div className="campo"><label htmlFor="py-k">Color</label><input id="py-k" type="color" value={color} onChange={(e) => setColor(e.target.value)} /></div>
          <label className="fila"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activo</label></div>
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function FormPlantillaTurno({ plantilla, proyectos, onHecho, onCerrar }: { plantilla: PlantillaTurno | null; proyectos: Proyecto[]; onHecho: (t: string) => Promise<void>; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const { puestos } = useDatosConsola();
  const [nombre, setNombre] = useState(plantilla?.nombre ?? "");
  const [ini, setIni] = useState(plantilla?.hora_inicio.slice(0, 5) ?? "08:00");
  const [fin, setFin] = useState(plantilla?.hora_fin.slice(0, 5) ?? "16:00");
  const [descanso, setDescanso] = useState(String(plantilla?.descanso_min ?? 30));
  const [pu, setPu] = useState(plantilla?.puesto_id ?? "");
  const [py, setPy] = useState(plantilla?.proyecto_id ?? "");
  const [nota, setNota] = useState(plantilla?.nota ?? "");
  const [tareas, setTareas] = useState((plantilla?.tareas ?? []).join("\n"));
  const [activo, setActivo] = useState(plantilla?.activo ?? true);
  const [error, setError] = useState("");
  async function enviar(e: FormEvent) {
    e.preventDefault();
    try {
      await llamar(cliente, "guardar_plantilla_turno", { p_id: plantilla?.id ?? null, p_nombre: nombre, p_inicio: ini, p_fin: fin, p_descanso_min: Number(descanso), p_puesto: pu || null, p_proyecto: py || null, p_nota: nota || null, p_tareas: tareas.split("\n"), p_activo: activo });
      await onHecho(`Plantilla de turno «${nombre}» guardada.`);
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={plantilla ? "Editar plantilla de turno" : "Nueva plantilla de turno"} onCerrar={onCerrar}>
      <form className="pila" onSubmit={enviar}>
        <div className="campo"><label htmlFor="pt-n">Nombre</label><input id="pt-n" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
        <div className="cuadricula-2"><div className="campo"><label htmlFor="pt-i">Empieza</label><input id="pt-i" type="time" required value={ini} onChange={(e) => setIni(e.target.value)} /></div>
          <div className="campo"><label htmlFor="pt-f">Termina</label><input id="pt-f" type="time" required value={fin} onChange={(e) => setFin(e.target.value)} /></div></div>
        <div className="cuadricula-2"><div className="campo"><label htmlFor="pt-d">Descanso (min)</label><input id="pt-d" type="number" min={0} max={480} value={descanso} onChange={(e) => setDescanso(e.target.value)} /></div>
          <div className="campo"><label htmlFor="pt-p">Puesto</label><select id="pt-p" value={pu} onChange={(e) => setPu(e.target.value)}><option value="">Sin puesto</option>{puestos.filter((p) => p.activo).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div></div>
        <div className="campo"><label htmlFor="pt-y">Proyecto</label><select id="pt-y" value={py} onChange={(e) => setPy(e.target.value)}><option value="">Sin proyecto</option>{proyectos.filter((p) => p.activo).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
        <div className="campo"><label htmlFor="pt-no">Nota</label><textarea id="pt-no" maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} /></div>
        <div className="campo"><label htmlFor="pt-t">Tareas (una por línea)</label><textarea id="pt-t" className={css.tareas} value={tareas} onChange={(e) => setTareas(e.target.value)} /></div>
        {plantilla ? <label className="fila"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activa (si no, queda archivada)</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-primario">Guardar</button></div>
      </form>
    </Dialogo>
  );
}

interface Entrada { dia: number; ini: string; fin: string; descanso: string; puesto: string; proyecto: string; nota: string; tareas: string; plazas: string }

function FormPlantillaSemana({ plantilla, entradas, proyectos, onHecho, onCerrar }: { plantilla: PlantillaSemana | null; entradas: PlantillaSemanaTurno[]; proyectos: Proyecto[]; onHecho: (t: string) => Promise<void>; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const { puestos } = useDatosConsola();
  const [nombre, setNombre] = useState(plantilla?.nombre ?? "");
  const [desc, setDesc] = useState(plantilla?.descripcion ?? "");
  const [activo, setActivo] = useState(plantilla?.activo ?? true);
  const [filas, setFilas] = useState<Entrada[]>(entradas.map((e) => ({ dia: e.dia_semana, ini: e.hora_inicio.slice(0, 5), fin: e.hora_fin.slice(0, 5), descanso: String(e.descanso_min), puesto: e.puesto_id ?? "", proyecto: e.proyecto_id ?? "", nota: e.nota ?? "", tareas: e.tareas.join("\n"), plazas: String(e.plazas) })));
  const [error, setError] = useState("");
  const cambiar = (i: number, c: Partial<Entrada>) => setFilas((f) => f.map((x, k) => (k === i ? { ...x, ...c } : x)));
  async function enviar(e: FormEvent) {
    e.preventDefault();
    try {
      await llamar(cliente, "guardar_plantilla_semana", {
        p_id: plantilla?.id ?? null, p_nombre: nombre, p_descripcion: desc || null, p_activo: activo,
        p_entradas: filas.map((f) => ({ dia_semana: f.dia, hora_inicio: f.ini, hora_fin: f.fin, descanso_min: Number(f.descanso) || 0, puesto_id: f.puesto || null, proyecto_id: f.proyecto || null, nota: f.nota || null, tareas: f.tareas.split("\n"), plazas: Number(f.plazas) || 1 })),
      });
      await onHecho(`Plantilla de semana «${nombre}» guardada con ${filas.length} turnos.`);
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={plantilla ? "Editar plantilla de semana" : "Nueva plantilla de semana"} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={enviar}>
        <div className="cuadricula-2"><div className="campo"><label htmlFor="ps-n">Nombre</label><input id="ps-n" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
          <div className="campo"><label htmlFor="ps-d">Descripción</label><input id="ps-d" maxLength={400} value={desc} onChange={(e) => setDesc(e.target.value)} /></div></div>
        <h3>Turnos de la semana</h3>
        {filas.length === 0 ? <div className="vacio">Añade los turnos de cada día.</div> : null}
        <ul className={css.lista}>
          {filas.map((f, i) => (
            <li key={i} className={css.item} style={{ alignItems: "flex-start" }}>
              <div className="pila-s" style={{ flex: 1, minWidth: 260 }}>
                <div className="fila-envuelta">
                  <select aria-label={`Día del turno ${i + 1}`} style={{ width: "auto" }} value={f.dia} onChange={(e) => cambiar(i, { dia: Number(e.target.value) })}>{DIAS.map((d, k) => <option key={d} value={k}>{d}</option>)}</select>
                  <input aria-label={`Inicio del turno ${i + 1}`} type="time" style={{ width: "auto" }} value={f.ini} onChange={(e) => cambiar(i, { ini: e.target.value })} />
                  <input aria-label={`Fin del turno ${i + 1}`} type="time" style={{ width: "auto" }} value={f.fin} onChange={(e) => cambiar(i, { fin: e.target.value })} />
                  <input aria-label={`Descanso del turno ${i + 1}`} type="number" min={0} max={480} style={{ width: 84 }} value={f.descanso} onChange={(e) => cambiar(i, { descanso: e.target.value })} title="Descanso en minutos" />
                  <select aria-label={`Puesto del turno ${i + 1}`} style={{ width: "auto" }} value={f.puesto} onChange={(e) => cambiar(i, { puesto: e.target.value })}><option value="">Sin puesto</option>{puestos.filter((p) => p.activo).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
                  <select aria-label={`Proyecto del turno ${i + 1}`} style={{ width: "auto" }} value={f.proyecto} onChange={(e) => cambiar(i, { proyecto: e.target.value })}><option value="">Sin proyecto</option>{proyectos.filter((p) => p.activo).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
                  <input aria-label={`Plazas del turno ${i + 1}`} type="number" min={1} max={20} style={{ width: 70 }} value={f.plazas} onChange={(e) => cambiar(i, { plazas: e.target.value })} title="Plazas si se aplica sin nombrar a nadie" />
                </div>
                <textarea aria-label={`Tareas del turno ${i + 1}`} rows={2} placeholder="Tareas, una por línea" value={f.tareas} onChange={(e) => cambiar(i, { tareas: e.target.value })} />
              </div>
              <button type="button" className="btn btn-s btn-peligro" aria-label={`Quitar el turno ${i + 1}`} onClick={() => setFilas((x) => x.filter((_, k) => k !== i))}><IcoBorrar width={16} height={16} /></button>
            </li>
          ))}
        </ul>
        <div className="fila-envuelta">
          <button type="button" className="btn btn-s" onClick={() => setFilas((f) => [...f, { dia: (f[f.length - 1]?.dia ?? -1) + 1 > 6 ? 0 : (f[f.length - 1]?.dia ?? -1) + 1, ini: f[f.length - 1]?.ini ?? "08:00", fin: f[f.length - 1]?.fin ?? "16:00", descanso: f[f.length - 1]?.descanso ?? "30", puesto: f[f.length - 1]?.puesto ?? "", proyecto: f[f.length - 1]?.proyecto ?? "", nota: "", tareas: "", plazas: "1" }])}><IcoMas width={16} height={16} /> Añadir turno</button>
          <button type="button" className="btn btn-s" onClick={() => setFilas((f) => [...f, ...[0, 1, 2, 3, 4].map((d) => ({ dia: d, ini: f[f.length - 1]?.ini ?? "08:00", fin: f[f.length - 1]?.fin ?? "16:00", descanso: f[f.length - 1]?.descanso ?? "30", puesto: f[f.length - 1]?.puesto ?? "", proyecto: "", nota: "", tareas: "", plazas: "1" }))])}>Añadir lunes a viernes</button>
        </div>
        {plantilla ? <label className="fila"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activa (si no, queda archivada)</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-primario" disabled={filas.length === 0}>Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function FormRotacion({ rotacion, pasos, asignados, semanas, sedeId, onHecho, onCerrar }: { rotacion: Rotacion | null; pasos: RotacionPaso[]; asignados: RotacionAsignado[]; semanas: PlantillaSemana[]; sedeId: string | null; onHecho: (t: string) => Promise<void>; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const { trabajadores, equipos, miembros } = useDatosConsola();
  const sede = rotacion?.sede_id ?? sedeId;
  const [nombre, setNombre] = useState(rotacion?.nombre ?? "");
  const [ancla, setAncla] = useState(rotacion?.ancla ?? lunesDe(fechaLocal(new Date().toISOString(), "Europe/Madrid")));
  const [lista, setLista] = useState<string[]>(pasos.map((p) => p.plantilla_id));
  const [asig, setAsig] = useState<Record<string, string>>(Object.fromEntries(asignados.map((a) => [a.worker_ref, String(a.desfase)])));
  const [equipo, setEquipo] = useState(rotacion?.equipo_id ?? "");
  const [activo, setActivo] = useState(rotacion?.activo ?? true);
  const [error, setError] = useState("");
  const gente = trabajadores.filter((t) => t.sede_id === sede && t.estado !== "baja");
  const activas = semanas.filter((s) => s.activo);

  function desdeEquipo(id: string) {
    setEquipo(id);
    if (!id) return;
    const ids = new Set(miembros.filter((m) => m.equipo_id === id).map((m) => m.trabajador_id));
    const sel = gente.filter((t) => ids.has(t.id));
    setAsig(Object.fromEntries(sel.map((t, i) => [t.worker_ref, String(i)])));
  }
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!sede) return;
    try {
      await llamar(cliente, "guardar_rotacion", {
        p_id: rotacion?.id ?? null, p_sede: sede, p_nombre: nombre, p_ancla: ancla, p_pasos: lista,
        p_asignados: Object.entries(asig).map(([worker_ref, d]) => ({ worker_ref, desfase: Number(d) || 0 })), p_equipo: equipo || null, p_activo: activo,
      });
      await onHecho(`Rotación «${nombre}» guardada.`);
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <Dialogo titulo={rotacion ? "Editar rotación" : "Nueva rotación"} onCerrar={onCerrar} ancho>
      <form className="pila" onSubmit={enviar}>
        <div className="cuadricula-2"><div className="campo"><label htmlFor="ro-n">Nombre</label><input id="ro-n" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
          <div className="campo"><label htmlFor="ro-a">Semana de partida (lunes)</label><input id="ro-a" type="date" required value={ancla} onChange={(e) => setAncla(e.target.value)} /></div></div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
          <legend className="etiqueta">Pasos del ciclo (una semana cada uno)</legend>
          {lista.map((id, i) => (
            <div key={i} className="fila">
              <span className="insignia neutra">Semana {i + 1}</span>
              <select aria-label={`Plantilla del paso ${i + 1}`} value={id} onChange={(e) => setLista((l) => l.map((x, k) => (k === i ? e.target.value : x)))}>{activas.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
              <button type="button" className="btn btn-s btn-peligro" aria-label={`Quitar el paso ${i + 1}`} onClick={() => setLista((l) => l.filter((_, k) => k !== i))}><IcoBorrar width={16} height={16} /></button>
            </div>
          ))}
          <div><button type="button" className="btn btn-s" disabled={activas.length === 0} onClick={() => setLista((l) => [...l, activas[0]!.id])}><IcoMas width={16} height={16} /> Añadir paso</button></div>
        </fieldset>
        <div className="campo"><label htmlFor="ro-e">Rellenar con un equipo (entran escalonados)</label>
          <select id="ro-e" value={equipo} onChange={(e) => desdeEquipo(e.target.value)}><option value="">Elegir personas a mano</option>{equipos.filter((x) => x.sede_id === sede).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="pila-s">
          <legend className="etiqueta">Personas y su desfase (pasos de adelanto en el ciclo)</legend>
          <div className={css.seleccion}>
            {gente.map((t) => (
              <div key={t.worker_ref} className="fila">
                <label className="fila" style={{ flex: 1 }}><input type="checkbox" checked={t.worker_ref in asig} onChange={(e) => setAsig((a) => { const n = { ...a }; if (e.target.checked) n[t.worker_ref] = String(Object.keys(a).length); else delete n[t.worker_ref]; return n; })} /> {t.nombre ?? `Persona ${t.worker_ref.slice(0, 4)}`}</label>
                {t.worker_ref in asig ? <input aria-label={`Desfase de ${t.nombre ?? t.worker_ref}`} type="number" min={0} max={25} style={{ width: 64 }} value={asig[t.worker_ref]} onChange={(e) => setAsig((a) => ({ ...a, [t.worker_ref]: e.target.value }))} /> : null}
              </div>
            ))}
          </div>
        </fieldset>
        {rotacion ? <label className="fila"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activa</label> : null}
        {error ? <Aviso tipo="error">{error}</Aviso> : null}
        <div className="modal-pie"><button type="button" className="btn" onClick={onCerrar}>Cancelar</button><button type="submit" className="btn btn-primario" disabled={lista.length === 0 || Object.keys(asig).length === 0}>Guardar</button></div>
      </form>
    </Dialogo>
  );
}

function DialogoGenerar({ rotacion, onHecho, onCerrar }: { rotacion: Rotacion; onHecho: (t: string) => Promise<void>; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const [desde, setDesde] = useState(() => lunesDe(fechaLocal(new Date(Date.now() + 7 * 86_400_000).toISOString(), "Europe/Madrid")));
  const [semanas, setSemanas] = useState("4");
  const [modo, setModo] = useState<"anadir" | "reemplazar">("anadir");
  const [previa, setPrevia] = useState<PasoVistaPrevia[] | null>(null);
  const [res, setRes] = useState<ResultadoSembrado | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function ver() {
    setOcupado(true); setError("");
    try { setPrevia(await llamar<PasoVistaPrevia[]>(cliente, "vista_previa_rotacion", { p_rotacion: rotacion.id, p_desde: desde, p_semanas: Number(semanas) })); } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }
  async function generar() {
    setOcupado(true); setError("");
    try {
      const r = await llamar<ResultadoSembrado>(cliente, "generar_rotacion", { p_rotacion: rotacion.id, p_desde: desde, p_semanas: Number(semanas), p_modo: modo });
      setRes(r);
      await onHecho(`Rotación generada: ${r.creados} turnos en el borrador${r.omitidos.length ? `, ${r.omitidos.length} omitidos` : ""}. Revísalos en Planificación y publica cuando quieras.`);
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  }
  const semanasVista = previa ? [...new Set(previa.map((p) => p.lunes))] : [];
  return (
    <Dialogo titulo={`Generar «${rotacion.nombre}»`} onCerrar={onCerrar} ancho>
      <p className="suave">Escribe en el borrador de cada semana los turnos que tocan según el ciclo. No publica nada.</p>
      <div className="cuadricula-2">
        <div className="campo"><label htmlFor="ge-d">Primera semana (lunes)</label><input id="ge-d" type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setPrevia(null); }} /></div>
        <div className="campo"><label htmlFor="ge-s">Semanas</label><input id="ge-s" type="number" min={1} max={26} value={semanas} onChange={(e) => { setSemanas(e.target.value); setPrevia(null); }} /></div>
      </div>
      <div className="campo"><label htmlFor="ge-m">Si ya hay turnos</label><select id="ge-m" value={modo} onChange={(e) => setModo(e.target.value as typeof modo)}><option value="anadir">Añadir sin repetir</option><option value="reemplazar">Reemplazar los turnos de esas personas</option></select></div>
      <div><button className="btn" onClick={() => void ver()} disabled={ocupado}>Ver vista previa</button></div>
      {previa ? (
        <table className="tabla" data-testid="vista-previa-rotacion">
          <thead><tr><th>Persona</th>{semanasVista.map((l) => <th key={l}>{diaMes(l)}</th>)}</tr></thead>
          <tbody>{[...new Set(previa.map((p) => p.worker_ref))].map((ref) => (
            <tr key={ref}><td>{previa.find((p) => p.worker_ref === ref)?.nombre ?? ref.slice(0, 4)}</td>{semanasVista.map((l) => { const p = previa.find((x) => x.worker_ref === ref && x.lunes === l); return <td key={l}>{p ? `${p.plantilla} (${p.turnos})` : "—"}</td>; })}</tr>
          ))}</tbody>
        </table>
      ) : null}
      {res ? <Aviso tipo="ok" rol="status">{res.creados} turnos creados{res.omitidos.length ? `; ${res.omitidos.length} omitidos` : ""}.</Aviso> : null}
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>{res ? "Cerrar" : "Cancelar"}</button>{!res ? <button className="btn btn-primario" onClick={() => void generar()} disabled={ocupado}>Generar turnos</button> : null}</div>
    </Dialogo>
  );
}
