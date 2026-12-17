"use client";

// Formularios simples por empresa: constructor de campos, respuestas consultables y exportación a Excel.
import { useState } from "react";
import Aviso from "@/componentes/ui/Aviso";
import Dialogo from "@/componentes/ui/Dialogo";
import ModuloNoContratado from "@/componentes/ui/ModuloNoContratado";
import { equipoApi } from "@/equipo/api";
import { columnasDe, nombreArchivoExport, respuestasAXlsx } from "@/equipo/exportar";
import type { Campo, FilaFormulario, TipoCampo } from "@/equipo/tipos";
import { aErrorApi } from "@/lib/api";
import { useDatosConsola } from "@/lib/datos-consola";
import { useSesionLista } from "@/lib/sesion";
import { MIME_XLSX, descargar, fechaHora, useDatos, useNombres } from "./comun";
import { nuevoId } from "./ProveedorEquipo";

const TIPOS: TipoCampo[] = ["texto", "nota", "numero", "si_no", "opcion", "multiple", "fecha", "foto", "firma", "aprobado"];

export default function ConsolaFormularios() {
  const { cliente, perfil } = useSesionLista();
  const { datos, recargar, error } = useDatos(() => equipoApi.formularios(cliente), []);
  const [editar, setEditar] = useState<Partial<FilaFormulario> | null>(null);
  const [ver, setVer] = useState<string | null>(null);
  if (!perfil.modulos.includes("equipo")) return <ModuloNoContratado nombre="Los formularios" rol={perfil.rol} />;
  return (
    <>
      <div className="cabecera-pagina"><h1>Formularios</h1><div className="espacio" />
        <button className="btn btn-primario" data-testid="nuevo-formulario" onClick={() => setEditar({ tipo: "inspeccion", campos: [], roles: [] })}>Nuevo formulario</button></div>
      <p className="suave">Inspecciones, incidencias y listas de comprobación con campos configurables. Cada respuesta guarda la versión del formulario con la que se rellenó.</p>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {datos && datos.length === 0 ? <div className="vacio">No hay formularios.</div> : null}
      <table className="tabla" data-testid="tabla-formularios"><thead><tr><th>Formulario</th><th>Tipo</th><th>Versión</th><th>Respuestas</th><th /></tr></thead><tbody>
        {(datos ?? []).map((f) => (
          <tr key={f.id}><td>{f.nombre}{f.activo ? "" : " (inactivo)"}</td><td>{f.tipo}</td><td>{f.version}</td><td>{f.n_respuestas}</td>
            <td className="fila-envuelta"><button className="btn btn-s" onClick={() => setVer(f.id)}>Respuestas</button><button className="btn btn-s" onClick={() => setEditar(f)}>Editar</button></td></tr>))}</tbody></table>
      {editar ? <Constructor inicial={editar} onCerrar={() => setEditar(null)} onGuardado={async () => { setEditar(null); await recargar(); }} /> : null}
      {ver ? <Respuestas id={ver} onCerrar={() => setVer(null)} /> : null}
    </>
  );
}

function Constructor({ inicial, onCerrar, onGuardado }: { inicial: Partial<FilaFormulario>; onCerrar: () => void; onGuardado: () => Promise<void> }) {
  const { cliente } = useSesionLista();
  const { sedes } = useDatosConsola();
  const [nombre, setNombre] = useState(inicial.nombre ?? "");
  const [tipo, setTipo] = useState(inicial.tipo ?? "inspeccion");
  const [sede, setSede] = useState(inicial.sede_id ?? "");
  const [campos, setCampos] = useState<Campo[]>(inicial.campos ?? []);
  const [error, setError] = useState("");
  const cambiar = (i: number, c: Partial<Campo>) => setCampos((x) => x.map((y, j) => (j === i ? { ...y, ...c } : y)));
  async function guardar() {
    try {
      await equipoApi.guardarFormulario(cliente, { id: inicial.id ?? nuevoId(), nombre, tipo, sede_id: sede || null, campos, roles: inicial.roles ?? [], activo: true });
      await onGuardado();
    } catch (e) { setError(aErrorApi(e).message); }
  }
  return (
    <Dialogo titulo={inicial.id ? "Editar formulario" : "Nuevo formulario"} onCerrar={onCerrar} ancho>
      <div className="campo"><label htmlFor="f-nom">Nombre</label><input id="f-nom" value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
      <div className="rejilla2">
        <div className="campo"><label htmlFor="f-tipo">Tipo</label><select id="f-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="inspeccion">Inspección</option><option value="incidencia">Incidencia</option><option value="checklist">Lista de comprobación</option></select></div>
        <div className="campo"><label htmlFor="f-sede">Sede</label><select id="f-sede" value={sede} onChange={(e) => setSede(e.target.value)}><option value="">Todas</option>{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
      </div>
      <h3>Campos</h3>
      {campos.map((c, i) => (
        <div key={c.id} className="fila-envuelta" data-testid="campo-def">
          <input aria-label={`Etiqueta ${i + 1}`} value={c.etiqueta} onChange={(e) => cambiar(i, { etiqueta: e.target.value })} placeholder="Etiqueta" />
          <select aria-label={`Tipo ${i + 1}`} value={c.tipo} onChange={(e) => cambiar(i, { tipo: e.target.value as TipoCampo })}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select>
          {c.tipo === "opcion" || c.tipo === "multiple" ? <input aria-label={`Opciones ${i + 1}`} value={(c.opciones ?? []).join(", ")} onChange={(e) => cambiar(i, { opciones: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} placeholder="Opciones separadas por comas" /> : null}
          <label className="fila"><input type="checkbox" checked={!!c.obligatorio} onChange={(e) => cambiar(i, { obligatorio: e.target.checked })} /> Obligatorio</label>
          <button className="btn btn-s" onClick={() => setCampos((x) => x.filter((_, j) => j !== i))}>Quitar</button>
        </div>))}
      <button className="btn" data-testid="anadir-campo" onClick={() => setCampos((x) => [...x, { id: `c${x.length + 1}-${nuevoId().slice(0, 4)}`, tipo: "texto", etiqueta: "" }])}>Añadir campo</button>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cancelar</button><button className="btn btn-primario" data-testid="guardar-formulario" disabled={!nombre.trim() || campos.length === 0 || campos.some((c) => !c.etiqueta.trim())} onClick={() => void guardar()}>Guardar</button></div>
    </Dialogo>
  );
}

function Respuestas({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const { cliente } = useSesionLista();
  const nombres = useNombres();
  const { datos, error } = useDatos(() => equipoApi.respuestas(cliente, id), [id]);
  const cols = datos ? columnasDe(datos) : [];
  return (
    <Dialogo titulo={datos ? `Respuestas: ${datos.formulario.nombre}` : "Respuestas"} onCerrar={onCerrar} ancho>
      {error ? <Aviso tipo="error">{error}</Aviso> : null}
      {datos ? (
        <>
          <div className="tabla-scroll"><table className="tabla" data-testid="tabla-respuestas"><thead><tr><th>Fecha</th><th>Autor</th>{cols.map((c) => <th key={c.id}>{c.etiqueta}</th>)}</tr></thead><tbody>
            {datos.filas.map((f) => <tr key={f.id}><td>{fechaHora(f.creada_en)}</td><td>{f.autor}</td>{cols.map((c) => <td key={c.id}>{c.tipo === "foto" || c.tipo === "firma" ? `${f.archivos.filter((a) => a.campo === c.id).length} archivo(s)` : String(f.valores[c.id] ?? "—")}</td>)}</tr>)}</tbody></table></div>
          <div className="modal-pie"><button className="btn" onClick={onCerrar}>Cerrar</button>
            <button className="btn btn-primario" data-testid="exportar-respuestas" onClick={() => descargar(respuestasAXlsx(datos, nombres.sede), nombreArchivoExport(datos.formulario.nombre), MIME_XLSX)}>Exportar a Excel</button></div>
        </>) : <p className="suave" role="status">Cargando…</p>}
    </Dialogo>
  );
}
