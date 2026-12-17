"use client";

// Plantillas de tareas por sector (biblioteca estándar editable y propias) y series de tareas por calendario.
import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { equipoApi } from "@/equipo/api";
import type { FilaPlantilla, ModoFirma, Prioridad } from "@/equipo/tipos";
import { aErrorApi } from "@/lib/api";
import { useSesionLista } from "@/lib/sesion";
import { useDatos } from "./comun";
import { nuevoId } from "./ProveedorEquipo";

export default function ConsolaPlantillas() {
  const { cliente, perfil } = useSesionLista();
  const propias = useDatos(() => equipoApi.plantillas(cliente), []);
  const estandar = useDatos(() => equipoApi.plantillasEstandar(cliente), []);
  const series = useDatos(() => equipoApi.series(cliente), []);
  const [editar, setEditar] = useState<Partial<FilaPlantilla> | null>(null);
  const [msg, setMsg] = useState("");
  if (!perfil.modulos.includes("equipo")) return <ModuloNoContratado nombre="Las plantillas de tareas" rol={perfil.rol} />;
  const importar = async (codigo: string) => { try { await equipoApi.importarEstandar(cliente, codigo); setMsg(""); await propias.recargar(); } catch (e) { setMsg(aErrorApi(e).message); } };
  return (
    <>
      <div className="cabecera-pagina"><h1>Plantillas de tareas</h1><div className="espacio" />
        <button className="btn btn-primario" data-testid="nueva-plantilla" onClick={() => setEditar({ tipo: "lista", prioridad: "normal", firma: "no", sector: "general", items: [] })}>Nueva plantilla</button></div>
      <p className="suave">Las plantillas estándar son ejemplos editables, no una evaluación de riesgos. Impórtalas y adáptalas a tu empresa.</p>
      {msg ? <Aviso tipo="error">{msg}</Aviso> : null}
      <h2>Mis plantillas</h2>
      {propias.datos && propias.datos.length === 0 ? <div className="vacio">Aún no tienes plantillas propias.</div> : null}
      <table className="tabla" data-testid="tabla-plantillas"><thead><tr><th>Nombre</th><th>Sector</th><th>Puntos</th><th>Foto</th><th /></tr></thead><tbody>
        {(propias.datos ?? []).map((p) => (
          <tr key={p.id}><td>{p.nombre}</td><td>{p.sector}</td><td>{p.items.length}</td><td>{p.foto_obligatoria ? "Obligatoria" : "—"}</td>
            <td><button className="btn btn-s" onClick={() => setEditar(p)}>Editar</button></td></tr>))}</tbody></table>
      <h2>Biblioteca estándar por sector</h2>
      <table className="tabla"><thead><tr><th>Plantilla</th><th>Sector</th><th>Puntos</th><th /></tr></thead><tbody>
        {(estandar.datos ?? []).map((p) => (
          <tr key={p.codigo}><td>{p.nombre}</td><td>{p.sector}</td><td>{p.items.length}</td>
            <td><button className="btn btn-s" onClick={() => void importar(p.codigo)}>Importar</button></td></tr>))}</tbody></table>
      <h2>Series por calendario</h2>
      {series.datos && series.datos.length === 0 ? <div className="vacio">Sin series. Una serie genera tareas cada día, semana o mes.</div> : null}
      <ul>{(series.datos ?? []).map((s) => <li key={s.id}>{s.titulo}: {s.recurrencia} cada {s.cada}, hora límite {s.hora_limite}{s.activa ? "" : " (inactiva)"}</li>)}</ul>
      {editar ? <EditarPlantilla inicial={editar} onCerrar={() => setEditar(null)} onGuardada={async () => { setEditar(null); await propias.recargar(); }} /> : null}
    </>
  );
}

function EditarPlantilla({ inicial, onCerrar, onGuardada }: { inicial: Partial<FilaPlantilla>; onCerrar: () => void; onGuardada: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const [p, setP] = useState({
    nombre: inicial.nombre ?? "", sector: inicial.sector ?? "general", descripcion: inicial.descripcion ?? "", prioridad: (inicial.prioridad ?? "normal") as Prioridad,
    foto: inicial.foto_obligatoria ?? false, nota: inicial.nota_obligatoria ?? false, firma: (inicial.firma ?? "no") as ModoFirma, puntos: (inicial.items ?? []).map((i) => i.texto).join("\n"),
  });
  const [error, setError] = useState("");
  async function guardar() {
    try {
      const items = p.puntos.split("\n").map((x) => x.trim()).filter(Boolean).map((texto) => ({ texto }));
      await equipoApi.guardarPlantilla(cliente, { id: inicial.id ?? nuevoId(), nombre: p.nombre, sector: p.sector, descripcion: p.descripcion, tipo: items.length ? "lista" : "tarea", prioridad: p.prioridad, foto_obligatoria: p.foto, nota_obligatoria: p.nota, firma: p.firma, items, activa: true });
      await onGuardada();
    } catch (e) { setError(aErrorApi(e).message); }
  }
  return (
    <Dialogo titulo={inicial.id ? "Editar plantilla" : "Nueva plantilla"} onCerrar={onCerrar} ancho>
      <div className="campo"><label htmlFor="pl-nom">Nombre</label><input id="pl-nom" value={p.nombre} onChange={(e) => setP({ ...p, nombre: e.target.value })} /></div>
      <div className="campo"><label htmlFor="pl-sec">Sector</label><input id="pl-sec" value={p.sector} onChange={(e) => setP({ ...p, sector: e.target.value })} /></div>
      <div className="campo"><label htmlFor="pl-pts">Puntos de la lista (uno por línea)</label><textarea id="pl-pts" value={p.puntos} onChange={(e) => setP({ ...p, puntos: e.target.value })} /></div>
      <div className="fila-envuelta"><label className="fila"><input type="checkbox" checked={p.foto} onChange={(e) => setP({ ...p, foto: e.target.checked })} /> Foto obligatoria</label>
        <label className="fila"><input type="checkbox" checked={p.nota} onChange={(e) => setP({ ...p, nota: e.target.checked })} /> Nota obligatoria</label>
        <select aria-label="Firma" value={p.firma} onChange={(e) => setP({ ...p, firma: e.target.value as ModoFirma })}><option value="no">Sin firma</option><option value="opcional">Firma opcional</option><option value="obligatoria">Firma obligatoria</option></select></div>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="guardar-plantilla" disabled={!p.nombre.trim()} onClick={() => void guardar()}>Guardar plantilla</button></div>
    </Dialogo>
  );
}
