"use client";

// Misiones: agrupan tareas bajo un proyecto o cliente, con avance y seguimiento del supervisor.
import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { equipoApi } from "@/equipo/api";
import { aErrorApi } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import ConsolaTareas from "./ConsolaTareas";
import { Estado, fechaHora, useDatos } from "./comun";
import { nuevoId } from "./ProveedorEquipo";

export default function ConsolaMisiones() {
  const { cliente, perfil } = useSesionLista();
  const { sedes } = useDatosConsola();
  const [nueva, setNueva] = useState(false);
  const [abierta, setAbierta] = useState<string | null>(null);
  const { datos, recargar, error } = useDatos(() => equipoApi.misiones(cliente), []);
  if (!perfil.modulos.includes("equipo")) return <ModuloNoContratado nombre="Las misiones" rol={perfil.rol} />;
  return (
    <>
      <div className="cabecera-pagina"><h1>Misiones</h1><div className="espacio" />
        <button className="btn btn-primario" data-testid="nueva-mision" onClick={() => setNueva(true)}>Nueva misión</button></div>
      <p className="suave">Una misión reúne las tareas de un proyecto o cliente y muestra su avance.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {datos && datos.length === 0 ? <div className="vacio">Todavía no hay misiones.</div> : null}
      <div className="pila" data-testid="lista-misiones">
        {(datos ?? []).map((m) => (
          <div key={m.id} className="tarjeta" style={{ borderLeft: `6px solid ${m.color}` }} data-testid={`mision-${m.nombre}`}>
            <div className="fila-envuelta"><button className="btn btn-s" onClick={() => setAbierta(m.id)}>{m.nombre}</button><Estado e={m.estado} />
              <span className="suave">{m.proyecto ?? "Sin proyecto"} · fin previsto {fechaHora(m.fin_prevista)}</span></div>
            <progress max={100} value={m.avance.porcentaje} aria-label={`Avance de ${m.nombre}`} style={{ width: "100%" }} />
            <div className="pequeno suave">{m.avance.hechas}/{m.avance.total} tareas hechas · {m.avance.vencidas} vencidas · {m.avance.rechazadas} rechazadas · {m.avance.porcentaje}%</div>
          </div>))}
      </div>
      {nueva ? <NuevaMision sedes={sedes} onCerrar={() => setNueva(false)} onGuardada={async () => { setNueva(false); await recargar(); }} /> : null}
      {abierta ? <DetalleMision id={abierta} onCerrar={() => { setAbierta(null); void recargar(); }} /> : null}
    </>
  );
}

function NuevaMision({ sedes, onCerrar, onGuardada }: { sedes: { id: string; nombre: string }[]; onCerrar: () => void; onGuardada: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [p, setP] = useState({ nombre: "", descripcion: "", sede: "", fin: "", prioridad: "normal" });
  const [error, setError] = useState("");
  async function guardar() {
    try {
      await equipoApi.guardarMision(cliente, { id: nuevoId(), nombre: p.nombre, descripcion: p.descripcion, sede_id: p.sede || null, fin_prevista: p.fin || null, prioridad: p.prioridad });
      await onGuardada();
    } catch (e) { setError(aErrorApi(e).message); }
  }
  return (
    <Dialogo titulo="Nueva misión" onCerrar={onCerrar}>
      <div className="campo"><label htmlFor="m-nom">Nombre</label><input id="m-nom" value={p.nombre} onChange={(e) => setP({ ...p, nombre: e.target.value })} /></div>
      <div className="campo"><label htmlFor="m-desc">Descripción</label><textarea id="m-desc" value={p.descripcion} onChange={(e) => setP({ ...p, descripcion: e.target.value })} /></div>
      <div className="campo"><label htmlFor="m-sede">Sede</label><select id="m-sede" value={p.sede} onChange={(e) => setP({ ...p, sede: e.target.value })}><option value="">Toda la empresa</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
      <div className="campo"><label htmlFor="m-fin">Fin previsto</label><input id="m-fin" type="date" value={p.fin} onChange={(e) => setP({ ...p, fin: e.target.value })} /></div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="guardar-mision" disabled={!p.nombre.trim()} onClick={() => void guardar()}>Crear misión</button></div>
    </Dialogo>
  );
}

function DetalleMision({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const { datos: d, recargar, error } = useDatos(() => equipoApi.detalleMision(cliente, id), [id]);
  const [nota, setNota] = useState("");
  const [msg, setMsg] = useState("");
  const accion = async (f: () => Promise<unknown>) => { try { await f(); setMsg(""); await recargar(); } catch (e) { setMsg(aErrorApi(e).message); } };
  return (
    <Dialogo titulo={d?.mision.nombre ?? "Misión"} onCerrar={onCerrar} ancho>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {d ? (
        <div className="pila" data-testid="detalle-mision">
          <div className="fila-envuelta"><Estado e={d.mision.estado} />
            <select aria-label="Estado de la misión" value={d.mision.estado} onChange={(e) => void accion(() => equipoApi.estadoMision(cliente, id, e.target.value))}>
              {["activa", "pausada", "completada", "cancelada"].map((x) => <option key={x}>{x}</option>)}</select></div>
          <progress max={100} value={d.avance.porcentaje} style={{ width: "100%" }} aria-label="Avance" />
          <div data-testid="avance-mision">{d.avance.hechas} de {d.avance.total} tareas hechas ({d.avance.porcentaje}%)</div>
          <table className="tabla"><thead><tr><th>Tarea</th><th>Estado</th><th>Hechas</th></tr></thead><tbody>
            {d.tareas.map((t) => <tr key={t.id}><td>{t.titulo}</td><td><Estado e={t.estado} /></td><td>{t.hechas}/{t.asignados}</td></tr>)}</tbody></table>
          <h3>Notas de seguimiento</h3>
          {d.notas.map((n) => <div key={n.id} className="pequeno"><strong>{n.autor}</strong> · {fechaHora(n.creada_en)}<div>{n.texto}</div></div>)}
          <div className="fila"><input aria-label="Nueva nota" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota de seguimiento" style={{ flex: 1 }} />
            <button className="btn" disabled={!nota.trim()} onClick={() => void accion(async () => { await equipoApi.notaMision(cliente, nuevoId(), id, nota.trim()); setNota(""); })}>Añadir</button></div>
          {msg ? <Aviso tipo="error">{msg}</Aviso> : null}
          <h3>Tareas de la misión</h3>
          <ConsolaTareas misionFija={id} />
          <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button></div>
        </div>) : <p className="suave" role="status">Cargando…</p>}
    </Dialogo>
  );
}
