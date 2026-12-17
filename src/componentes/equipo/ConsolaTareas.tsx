"use client";

// Tareas de la consola: se crean (sueltas, listas de comprobación o desde una plantilla), se asignan a personas, puestos, equipos o sedes,
// se siguen por estado y se verifican, reabren o reasignan. La foto, la nota y la firma obligatorias se eligen aquí y las exige el servidor.
import { useMemo, useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { equipoApi } from "@/equipo/api";
import type { DetalleTarea, Destino, FilaPlantilla } from "@/equipo/tipos";
import { aErrorApi } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { Adjunto, Estado, Prioridad, SelectorDestinos, aIso, fechaHora, useDatos, useNombres } from "./comun";
import { nuevoId } from "./ProveedorEquipo";

export default function ConsolaTareas({ misionFija }: { misionFija?: string }) {
  const { cliente, perfil } = useSesionLista();
  const { sedes } = useDatosConsola();
  const nombres = useNombres();
  const [filtro, setFiltro] = useState("abiertas");
  const [nueva, setNueva] = useState(false);
  const [detalle, setDetalle] = useState<string | null>(null);
  const { datos, recargar, error } = useDatos(() => equipoApi.tareas(cliente), []);
  const { datos: misiones } = useDatos(() => equipoApi.misiones(cliente), []);
  if (!perfil.modulos.includes("equipo")) return <ModuloNoContratado nombre="Las tareas y misiones" rol={perfil.rol} />;
  const filas = (datos ?? []).filter((t) => !t.archivada_en && (!misionFija || t.mision_id === misionFija)
    && (filtro === "todas" || (filtro === "abiertas" ? t.estado === "pendiente" || t.estado === "en_curso" : filtro === "vencidas" ? t.vencida : t.estado === filtro)));
  return (
    <>
      <div className="cabecera-pagina"><h1>Tareas</h1><div className="espacio" />
        <button className="btn btn-primario" data-testid="nueva-tarea" onClick={() => setNueva(true)}>Nueva tarea</button></div>
      <p className="suave">Tareas sueltas y listas de comprobación para personas, puestos, equipos o sedes, con hora límite, foto, nota y firma si hacen falta.</p>
      <div className="fila-envuelta">
        {[["abiertas", "Abiertas"], ["vencidas", "Vencidas"], ["hecha", "Hechas"], ["rechazada", "Rechazadas"], ["todas", "Todas"]].map(([k, t]) => (
          <button key={k} className={`btn btn-s${filtro === k ? " btn-primario" : ""}`} aria-pressed={filtro === k} onClick={() => setFiltro(k!)}>{t}</button>))}
      </div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {datos && filas.length === 0 ? <div className="vacio">No hay tareas con este filtro.</div> : null}
      {filas.length > 0 ? (
        <table className="tabla" data-testid="tabla-tareas">
          <thead><tr><th>Tarea</th><th>Sede</th><th>Hora límite</th><th>Avance</th><th>Estado</th></tr></thead>
          <tbody>
            {filas.map((t) => (
              <tr key={t.id} data-testid={`fila-${t.titulo}`}>
                <td><button className="btn btn-s" onClick={() => setDetalle(t.id)}>{t.titulo}</button> <Prioridad p={t.prioridad} />{t.n_items ? <span className="pequeno suave"> · {t.n_items} puntos</span> : null}</td>
                <td>{nombres.sede(t.sede_id)}</td>
                <td>{fechaHora(t.vence_en)}{t.vencida ? <strong style={{ color: "var(--peligro)" }}> · vencida</strong> : null}</td>
                <td>{t.n_hechas}/{t.n_asignados}{t.n_rechazadas ? ` (${t.n_rechazadas} rechazadas)` : ""}</td>
                <td><Estado e={t.estado} />{t.verificada_en ? " ✔ verificada" : ""}</td>
              </tr>))}
          </tbody>
        </table>
      ) : null}
      {nueva ? <NuevaTarea misionFija={misionFija} sedes={sedes.map((s) => ({ id: s.id, nombre: s.nombre }))} misiones={(misiones ?? []).filter((m) => m.estado === "activa" || m.estado === "pausada")} onCerrar={() => setNueva(false)} onCreada={async () => { setNueva(false); await recargar(); }} /> : null}
      {detalle ? <DetalleTareaDialogo id={detalle} onCerrar={() => { setDetalle(null); void recargar(); }} /> : null}
    </>
  );
}

function NuevaTarea({ misionFija, sedes, misiones, onCerrar, onCreada }: { misionFija?: string; sedes: { id: string; nombre: string }[]; misiones: { id: string; nombre: string }[]; onCerrar: () => void; onCreada: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { sedeId } = useDatosConsola();
  const { datos: plantillas } = useDatos(() => equipoApi.plantillas(cliente), []);
  const [p, setP] = useState({ titulo: "", descripcion: "", prioridad: "normal", sede: sedeId ?? "", vence: "", foto: false, nota: false, firma: "no", modo: "cada_uno", mision: misionFija ?? "", puntos: "" });
  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [rep, setRep] = useState({ modo: "ninguna", cada: "1", unidad: "dias", base: "vencimiento" });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const set = <K extends keyof typeof p>(k: K, v: (typeof p)[K]) => setP((x) => ({ ...x, [k]: v }));
  function aplicar(pl: FilaPlantilla) {
    setP((x) => ({ ...x, titulo: pl.nombre, descripcion: pl.descripcion ?? "", prioridad: pl.prioridad, foto: pl.foto_obligatoria, nota: pl.nota_obligatoria, firma: pl.firma, puntos: pl.items.map((i) => i.texto).join("\n") }));
  }
  async function crear() {
    setGuardando(true); setError("");
    try {
      const items = p.puntos.split("\n").map((x) => x.trim()).filter(Boolean);
      await equipoApi.crearTarea(cliente, {
        id: nuevoId(), titulo: p.titulo, descripcion: p.descripcion, tipo: items.length ? "lista" : "tarea", items, prioridad: p.prioridad, sede_id: p.sede || null, vence_en: aIso(p.vence),
        foto_obligatoria: p.foto, nota_obligatoria: p.nota, firma: p.firma, modo: p.modo, mision_id: p.mision || null, destinos,
        repite: rep.modo === "ninguna" ? undefined : { modo: rep.modo, cada: Number(rep.cada), unidad: rep.unidad, base: rep.base },
      });
      await onCreada();
    } catch (e) { setError(aErrorApi(e).message); } finally { setGuardando(false); }
  }
  return (
    <Dialogo titulo="Nueva tarea" onCerrar={onCerrar} ancho>
      {plantillas && plantillas.filter((x) => x.activa).length > 0 ? (
        <div className="campo"><label htmlFor="t-plant">Partir de una plantilla</label>
          <select id="t-plant" data-testid="elegir-plantilla" defaultValue="" onChange={(e) => { const pl = plantillas.find((x) => x.id === e.target.value); if (pl) aplicar(pl); }}>
            <option value="">— Sin plantilla —</option>{plantillas.filter((x) => x.activa).map((x) => <option key={x.id} value={x.id}>{x.nombre} ({x.sector})</option>)}</select></div>) : null}
      <div className="campo"><label htmlFor="t-tit">Título</label><input id="t-tit" value={p.titulo} onChange={(e) => set("titulo", e.target.value)} /></div>
      <div className="campo"><label htmlFor="t-desc">Descripción</label><textarea id="t-desc" value={p.descripcion} onChange={(e) => set("descripcion", e.target.value)} /></div>
      <div className="campo"><label htmlFor="t-pts">Lista de comprobación (un punto por línea; vacío = tarea simple)</label><textarea id="t-pts" value={p.puntos} onChange={(e) => set("puntos", e.target.value)} /></div>
      <div className="rejilla2">
        <div className="campo"><label htmlFor="t-pri">Prioridad</label><select id="t-pri" value={p.prioridad} onChange={(e) => set("prioridad", e.target.value)}>{["baja", "normal", "alta", "urgente"].map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="campo"><label htmlFor="t-sede">Sede</label><select id="t-sede" value={p.sede} onChange={(e) => set("sede", e.target.value)}><option value="">Toda la empresa</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
        <div className="campo"><label htmlFor="t-vence">Fecha y hora límite</label><input id="t-vence" type="datetime-local" value={p.vence} onChange={(e) => set("vence", e.target.value)} /></div>
        <div className="campo"><label htmlFor="t-mis">Misión</label><select id="t-mis" value={p.mision} onChange={(e) => set("mision", e.target.value)} disabled={!!misionFija}><option value="">Sin misión</option>{misiones.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></div>
        <div className="campo"><label htmlFor="t-firma">Firma</label><select id="t-firma" value={p.firma} onChange={(e) => set("firma", e.target.value)}><option value="no">No pide firma</option><option value="opcional">Opcional</option><option value="obligatoria">Obligatoria</option></select></div>
        <div className="campo"><label htmlFor="t-modo">Si son varias personas</label><select id="t-modo" value={p.modo} onChange={(e) => set("modo", e.target.value)}><option value="cada_uno">Cada una la hace</option><option value="cualquiera">Basta con una</option></select></div>
      </div>
      <div className="fila-envuelta"><label className="fila"><input type="checkbox" checked={p.foto} onChange={(e) => set("foto", e.target.checked)} /> Foto obligatoria</label><label className="fila"><input type="checkbox" checked={p.nota} onChange={(e) => set("nota", e.target.checked)} /> Nota obligatoria</label></div>
      <fieldset className="pila-s" style={{ border: "1.5px solid var(--linea)", borderRadius: 8, padding: 8 }}><legend className="etiqueta">Repetición</legend>
        <div className="fila-envuelta"><select aria-label="Repetir" value={rep.modo} onChange={(e) => setRep({ ...rep, modo: e.target.value })}><option value="ninguna">No se repite</option><option value="al_completar">Al completarla, crear la siguiente</option></select>
          {rep.modo !== "ninguna" ? <><span>cada</span><input aria-label="Cada" type="number" min={1} style={{ width: 70 }} value={rep.cada} onChange={(e) => setRep({ ...rep, cada: e.target.value })} />
            <select aria-label="Unidad" value={rep.unidad} onChange={(e) => setRep({ ...rep, unidad: e.target.value })}><option value="dias">días</option><option value="semanas">semanas</option><option value="meses">meses</option><option value="anios">años</option></select>
            <select aria-label="Contando desde" value={rep.base} onChange={(e) => setRep({ ...rep, base: e.target.value })}><option value="vencimiento">desde la fecha límite</option><option value="accion">desde que se completa</option></select></> : null}</div>
        <span className="pequeno suave">Para repetir por calendario (cada lunes, cada día) usa una serie en «Plantillas de tareas».</span>
      </fieldset>
      <div className="etiqueta">Asignar a</div>
      <SelectorDestinos valor={destinos} onCambio={setDestinos} />
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="crear-tarea" disabled={guardando || !p.titulo.trim() || destinos.length === 0} onClick={() => void crear()}>Crear tarea</button></div>
    </Dialogo>
  );
}

function DetalleTareaDialogo({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const nombres = useNombres();
  const { datos: d, recargar, error } = useDatos<DetalleTarea>(() => equipoApi.detalleTarea(cliente, id), [id]);
  const [msg, setMsg] = useState("");
  const [motivo, setMotivo] = useState("");
  const [reasignar, setReasignar] = useState<Destino[] | null>(null);
  const accion = async (f: () => Promise<unknown>) => { try { await f(); setMsg(""); await recargar(); } catch (e) { setMsg(aErrorApi(e).message); } };
  const itemsPorId = useMemo(() => new Map((d?.items ?? []).map((i) => [i.id, i.texto])), [d]);
  return (
    <Dialogo titulo={d?.tarea.titulo ?? "Tarea"} onCerrar={onCerrar} ancho>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {d ? (
        <div className="pila" data-testid="detalle-tarea">
          <div className="fila-envuelta"><Estado e={d.tarea.estado} /><Prioridad p={d.tarea.prioridad} /><span className="suave">Límite: {fechaHora(d.tarea.vence_en)}</span>{d.tarea.mision ? <span className="chip">Misión: {d.tarea.mision}</span> : null}</div>
          {d.tarea.descripcion ? <p style={{ whiteSpace: "pre-wrap" }}>{d.tarea.descripcion}</p> : null}
          <div className="pequeno suave">{d.tarea.foto_obligatoria ? "Foto obligatoria · " : ""}{d.tarea.nota_obligatoria ? "Nota obligatoria · " : ""}{d.tarea.firma !== "no" ? `Firma ${d.tarea.firma} · ` : ""}{d.tarea.rep_modo === "al_completar" ? "Se repite al completarla" : ""}</div>
          <h3>Personas</h3>
          <table className="tabla"><thead><tr><th>Persona</th><th>Estado</th><th>Nota</th><th /></tr></thead><tbody>
            {d.asignados.map((a) => (
              <tr key={a.worker_ref}><td>{nombres.persona(a.worker_ref)}</td><td><Estado e={a.estado} />{a.verificada_en ? " ✔" : ""}{a.rechazo_motivo ? <div className="pequeno">«{a.rechazo_motivo}»</div> : null}</td><td>{a.nota ?? "—"}</td>
                <td className="fila-envuelta">
                  {a.estado === "hecha" && !a.verificada_en ? <button className="btn btn-s" data-testid="verificar" onClick={() => void accion(() => equipoApi.verificarTarea(cliente, id, a.worker_ref))}>Dar por buena</button> : null}
                  {a.estado === "hecha" || a.estado === "rechazada" ? <button className="btn btn-s" disabled={motivo.trim().length < 3} title="Escribe el motivo debajo" onClick={() => void accion(() => equipoApi.reabrirTarea(cliente, id, a.worker_ref, motivo.trim()))}>Reabrir</button> : null}
                </td></tr>))}
          </tbody></table>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo para reabrir" aria-label="Motivo para reabrir" />
          {d.items.length > 0 ? <><h3>Lista</h3><ul>{d.items.map((i) => <li key={i.id}>{i.texto}: {i.estados.filter((x) => x.hecho).length}/{d.asignados.length} hechos</li>)}</ul></> : null}
          <h3>Actividad</h3>
          <div className="pila-s">{d.eventos.map((e) => (
            <div key={e.id} className="pequeno"><strong>{e.tipo}</strong> · {e.autor} · {fechaHora(e.creado_en)}{e.item_id ? ` · «${itemsPorId.get(e.item_id) ?? ""}»` : ""}{e.nota ? ` · ${e.nota}` : ""}
              <div className="fila-envuelta">{e.archivos.map((f) => <Adjunto key={f.id} id={f.id} nombre={f.nombre} mime={f.mime} />)}{e.firma_id ? <Adjunto id={e.firma_id} nombre="Firma" mime="image/png" /> : null}</div></div>))}</div>
          {msg ? <Aviso tipo="error">{msg}</Aviso> : null}
          {reasignar ? <><SelectorDestinos valor={reasignar} onCambio={setReasignar} /><button className="btn btn-primario" onClick={() => void accion(async () => { await equipoApi.reasignarTarea(cliente, id, reasignar); setReasignar(null); })}>Guardar asignación</button></> : null}
          <div className="modal-pie"><button className="btn" onClick={() => setReasignar(d.destinos)}>Reasignar</button>
            <button className="btn btn-peligro" onClick={() => void accion(async () => { await equipoApi.archivarTarea(cliente, id); onCerrar(); })}>Archivar</button><button className="btn" onClick={onCerrar}>Cerrar</button></div>
        </div>) : <p className="suave" role="status">Cargando…</p>}
    </Dialogo>
  );
}
